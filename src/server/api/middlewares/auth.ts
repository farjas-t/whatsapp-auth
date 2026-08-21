import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { apiKeyRepo } from '../../db/repos/apiKeyRepo.js';
import { config } from '../../config.js';
import { Project, ApiKey } from '../../../shared/types.js';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      project?: Project;
      apiKey?: ApiKey;
    }
  }
}

/**
 * Middleware to authenticate requests via Project API Key (Bearer sk_live_...)
 */
export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid Authorization header. Expected "Bearer sk_live_..."',
    });
    return;
  }

  const token = authHeader.substring(7).trim();
  const validation = apiKeyRepo.validateKey(token);

  if (!validation) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or revoked API Key.',
    });
    return;
  }

  req.project = validation.project;
  req.apiKey = validation.apiKey;
  next();
}

/**
 * Timing-safe string comparison
 */
function safeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Middleware to authenticate Admin requests via ADMIN_PASSWORD
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const customHeader = req.headers['x-admin-password'] as string | undefined;

  let providedPassword = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    providedPassword = authHeader.substring(7).trim();
  } else if (customHeader) {
    providedPassword = customHeader.trim();
  }

  if (!providedPassword || !safeCompare(providedPassword, config.adminPassword)) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid admin credentials.',
    });
    return;
  }

  next();
}
