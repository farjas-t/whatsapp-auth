import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { config } from '../../config.js';

// Standard rate limiter based on IP
export const publicRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too Many Requests',
    message: 'Rate limit exceeded. Please retry after some time.',
  },
});

// Stricter limiter for session creation
export const sessionCreateRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 session creates per minute per IP / Key
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    return req.apiKey?.id || req.ip || 'anonymous';
  },
  message: {
    error: 'Too Many Requests',
    message: 'Session creation rate limit exceeded.',
  },
});
