import { Router, Request, Response } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { requireApiKey } from '../middlewares/auth.js';
import { sessionCreateRateLimiter } from '../middlewares/rateLimit.js';
import { sessionRepo } from '../../db/repos/sessionRepo.js';
import { logRepo } from '../../db/repos/logRepo.js';
import { socketManager } from '../../whatsapp/socketManager.js';
import { CreateSessionResponse, SessionStatusResponse } from '../../../shared/types.js';

const router = Router();

const createSessionSchema = z.object({
  ttl: z.number().int().min(30).max(86400).optional(),
  metadata: z.record(z.unknown()).optional(),
});

/**
 * @route POST /api/v1/sessions/create
 * @desc Create a new inbound verification session
 * @access Protected by Project API Key
 */
router.post(
  '/create',
  requireApiKey,
  sessionCreateRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const body = createSessionSchema.parse(req.body);
    const project = req.project!;

    const ttlSeconds = body.ttl || project.sessionTtlSeconds || 300;
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null;
    const userAgent = req.headers['user-agent'] || null;

    const session = sessionRepo.create({
      projectId: project.id,
      codePrefix: project.codePrefix,
      codeLength: project.codeLength,
      ttlSeconds,
      metadata: body.metadata || null,
      ipAddress,
      userAgent,
    });

    const deviceInfo = socketManager.getDeviceInfo();
    const botPhone = deviceInfo.phone || '';

    // Generate wa.me deep link
    // E.g. https://wa.me/1234567890?text=AUTH-XYZ123
    const encodedCode = encodeURIComponent(session.code);
    const deepLink = botPhone
      ? `https://wa.me/${botPhone}?text=${encodedCode}`
      : `https://wa.me/?text=${encodedCode}`;

    // Generate QR code data URL for deep link (instant pairing/scanning)
    let qrDataUrl: string | undefined;
    try {
      qrDataUrl = await QRCode.toDataURL(deepLink, {
        margin: 2,
        width: 256,
        color: { dark: '#000000', light: '#ffffff' },
      });
    } catch {
      // Non-fatal if QR generation fails
    }

    logRepo.create(
      'session_created',
      {
        sessionId: session.id,
        code: session.code,
        ttlSeconds,
        hasMetadata: Boolean(body.metadata),
      },
      project.id,
      ipAddress
    );

    const response: CreateSessionResponse = {
      sessionId: session.id,
      code: session.code,
      deepLink,
      qrDataUrl,
      expiresAt: session.expiresAt,
      ttlSeconds,
    };

    res.status(201).json(response);
  }
);

/**
 * @route GET /api/v1/sessions/:sessionId/status
 * @desc Get current status of a verification session
 * @access Protected by Project API Key
 */
router.get(
  '/:sessionId/status',
  requireApiKey,
  (req: Request, res: Response): void => {
    const sessionId = Array.isArray(req.params.sessionId) ? req.params.sessionId[0] : req.params.sessionId;
    const project = req.project!;

    const session = sessionRepo.getByIdAndProject(sessionId, project.id);
    if (!session) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Verification session not found for this project.',
      });
      return;
    }

    const response: SessionStatusResponse = {
      sessionId: session.id,
      status: session.status,
      phoneNumber: session.phoneNumber,
      verifiedAt: session.verifiedAt,
      metadata: session.metadata,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
    };

    res.json(response);
  }
);

/**
 * @route POST /api/v1/sessions/:sessionId/cancel
 * @desc Cancel a pending verification session
 * @access Protected by Project API Key
 */
router.post(
  '/:sessionId/cancel',
  requireApiKey,
  (req: Request, res: Response): void => {
    const sessionId = Array.isArray(req.params.sessionId) ? req.params.sessionId[0] : req.params.sessionId;
    const project = req.project!;

    const success = sessionRepo.cancel(sessionId, project.id);
    if (!success) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Session cannot be cancelled. It may not exist, or is already verified/expired.',
      });
      return;
    }

    logRepo.create('session_cancelled', { sessionId }, project.id);

    res.json({
      success: true,
      message: 'Verification session cancelled successfully.',
    });
  }
);

export default router;
