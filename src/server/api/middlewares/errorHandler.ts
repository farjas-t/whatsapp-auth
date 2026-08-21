import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { pino } from 'pino';
import { config } from '../../config.js';

const logger = pino({ level: config.logLevel, name: 'errorHandler' });

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation Error',
      message: 'Invalid request parameters',
      details: err.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  logger.error({ err, path: req.path, method: req.method }, 'Unhandled server error');

  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: err.name || 'Internal Server Error',
    message: config.isProduction && statusCode === 500 ? 'An unexpected error occurred' : err.message,
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
  });
}
