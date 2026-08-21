import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../middlewares/auth.js';
import { projectRepo } from '../../db/repos/projectRepo.js';
import { apiKeyRepo } from '../../db/repos/apiKeyRepo.js';
import { logRepo } from '../../db/repos/logRepo.js';
import { sessionRepo } from '../../db/repos/sessionRepo.js';
import { socketManager } from '../../whatsapp/socketManager.js';
import { dispatchWebhook } from '../../webhook/webhookDispatcher.js';
import { processInboundMessage } from '../../whatsapp/messageMatcher.js';

const router = Router();

// Protect all admin routes
router.use(requireAdmin);

/**
 * Admin Authentication Verification
 */
router.post('/auth/verify', (_req: Request, res: Response) => {
  res.json({ authenticated: true });
});

/**
 * Projects CRUD
 */
const projectSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).optional(),
  codePrefix: z.string().min(2).max(15).regex(/^[A-Za-z0-9_-]+$/, 'Prefix must contain only letters, numbers, hyphens, or underscores'),
  codeLength: z.number().int().min(4).max(12).optional(),
  sessionTtlSeconds: z.number().int().min(30).max(86400).optional(),
  autoReplyEnabled: z.boolean().optional(),
  autoReplyTemplate: z.string().max(1000).optional(),
  webhookUrl: z.string().url().nullable().optional(),
  webhookSecret: z.string().max(255).nullable().optional(),
});

router.get('/projects', (_req: Request, res: Response) => {
  const projects = projectRepo.list();
  res.json({ projects });
});

router.post('/projects', (req: Request, res: Response) => {
  const body = projectSchema.parse(req.body);
  const project = projectRepo.create(body);
  logRepo.create('project_created', { name: project.name, slug: project.slug }, project.id);
  res.status(201).json({ project });
});

router.get('/projects/:id', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const project = projectRepo.getById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  const apiKeys = apiKeyRepo.listByProject(project.id);
  res.json({ project, apiKeys });
});

router.put('/projects/:id', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const body = projectSchema.partial().parse(req.body);
  const project = projectRepo.update(id, body);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  logRepo.create('project_updated', { name: project.name }, project.id);
  res.json({ project });
});

router.delete('/projects/:id', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const success = projectRepo.delete(id);
  if (!success) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  logRepo.create('project_deleted', { projectId: id });
  res.json({ success: true, message: 'Project deleted successfully' });
});

/**
 * API Keys Management
 */
const apiKeySchema = z.object({
  name: z.string().min(1).max(100),
});

router.get('/projects/:id/keys', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const keys = apiKeyRepo.listByProject(id);
  res.json({ keys });
});

router.post('/projects/:id/keys', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const project = projectRepo.getById(id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const body = apiKeySchema.parse(req.body);
  const result = apiKeyRepo.create(project.id, body.name);

  logRepo.create('api_key_created', { name: body.name, keyPrefix: result.apiKey.keyPrefix }, project.id);

  res.status(201).json({
    apiKey: result.apiKey,
    plaintextKey: result.plaintextKey, // ONLY RETURNED ONCE!
  });
});

router.delete('/keys/:id', (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const success = apiKeyRepo.revoke(id);
  if (!success) {
    res.status(404).json({ error: 'API key not found' });
    return;
  }
  logRepo.create('api_key_revoked', { keyId: id });
  res.json({ success: true, message: 'API key revoked successfully' });
});

/**
 * Analytics & Stats
 */
router.get('/stats', (req: Request, res: Response) => {
  const projectId = req.query.projectId as string | undefined;
  const stats = logRepo.getStats(projectId);
  res.json({ stats });
});

router.get('/volume', (req: Request, res: Response) => {
  const days = req.query.days ? parseInt(req.query.days as string, 10) : 7;
  const projectId = req.query.projectId as string | undefined;
  const volume = logRepo.getDailyVolume(days, projectId);
  res.json({ volume });
});

/**
 * Activity Logs
 */
router.get('/logs', (req: Request, res: Response) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
  const eventType = req.query.eventType as string | undefined;
  const projectId = req.query.projectId as string | undefined;
  const search = req.query.search as string | undefined;

  const result = logRepo.list({ limit, offset, eventType, projectId, search });
  res.json(result);
});

/**
 * WhatsApp Socket Controls
 */
router.get('/socket/status', (_req: Request, res: Response) => {
  const deviceInfo = socketManager.getDeviceInfo();
  res.json({ deviceInfo });
});

router.post('/socket/reconnect', async (_req: Request, res: Response) => {
  await socketManager.reconnect();
  res.json({ success: true, message: 'Reconnection triggered' });
});

router.post('/socket/logout', async (_req: Request, res: Response) => {
  await socketManager.logout();
  res.json({ success: true, message: 'WhatsApp logged out and session cleared' });
});

/**
 * Webhook Test Ping
 */
router.post('/projects/:id/test-webhook', async (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const project = projectRepo.getById(id);
  if (!project || !project.webhookUrl) {
    res.status(400).json({ error: 'Project does not have a configured webhook URL' });
    return;
  }

  const testPayload = {
    event: 'session.verified' as const,
    sessionId: 'sess_test_1234567890',
    projectId: project.id,
    code: `${project.codePrefix}-TEST1234`,
    phoneNumber: '15551234567',
    metadata: { test: true, triggeredBy: 'AdminDashboard' },
    verifiedAt: new Date().toISOString(),
    timestamp: new Date().toISOString(),
  };

  const success = await dispatchWebhook(project.webhookUrl, project.webhookSecret, testPayload);
  res.json({ success, message: success ? 'Webhook delivered successfully' : 'Webhook delivery failed' });
});

/**
 * Inbound Verification Simulator
 * Allows testing token matching directly without sending an actual WhatsApp message
 */
const simulateSchema = z.object({
  phoneNumber: z.string().min(6).max(20),
  message: z.string().min(1).max(500),
});

router.post('/simulate-inbound', async (req: Request, res: Response) => {
  const body = simulateSchema.parse(req.body);
  const cleanPhone = body.phoneNumber.replace(/[^\d]/g, '');
  const fakeJid = `${cleanPhone}@s.whatsapp.net`;
  const fakeMsgId = `sim_${Date.now()}`;

  const result = await processInboundMessage(socketManager.getSocket(), fakeJid, body.message, fakeMsgId);
  res.json(result);
});

export default router;
