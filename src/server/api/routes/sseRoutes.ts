import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { socketManager } from '../../whatsapp/socketManager.js';
import { config } from '../../config.js';
import { WhatsAppDeviceInfo } from '../../../shared/types.js';

const router = Router();

function safeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * @route GET /api/admin/events
 * @desc Real-time Server-Sent Events stream for Admin Dashboard
 */
router.get('/events', (req: Request, res: Response): void => {
  // Support auth via query token (EventSource doesn't support custom headers easily in standard browser API)
  const token = (req.query.token as string) || (req.headers['x-admin-password'] as string);
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : '';

  const password = token || bearerToken;
  if (!password || !safeCompare(password, config.adminPassword)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  // Configure SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // Send initial device status snapshot
  sendEvent('device_status', socketManager.getDeviceInfo());

  // Subscribe to WhatsApp socket updates
  const unsubscribe = socketManager.subscribe((info: WhatsAppDeviceInfo) => {
    sendEvent('device_status', info);
  });

  // Keep-alive heartbeat ping every 15 seconds
  const pingInterval = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 15000);

  req.on('close', () => {
    clearInterval(pingInterval);
    unsubscribe();
    res.end();
  });
});

export default router;
