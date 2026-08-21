import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { config } from '../config.js';
import publicSessionRoutes from './routes/publicSessionRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import sseRoutes from './routes/sseRoutes.js';
import { swaggerRouter } from './openapi/swagger.js';
import { publicRateLimiter } from './middlewares/rateLimit.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(): express.Application {
  const app = express();

  // Basic security and parsing
  app.use(
    helmet({
      contentSecurityPolicy: false, // Allows inline SVG/QR and Swagger UI
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Apply public rate limiter
  app.use('/api/', publicRateLimiter);

  // API Documentation
  app.use('/api-docs', swaggerRouter);

  // API Endpoints
  app.use('/api/v1/sessions', publicSessionRoutes);
  app.use('/api/v1/health', healthRoutes);
  app.use('/api/admin', sseRoutes);
  app.use('/api/admin', adminRoutes);

  // Static Assets & Single Page Application Frontend
  const clientDistPaths = [
    path.resolve(process.cwd(), 'dist/public'),
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../dist/public'),
  ];

  let staticPath: string | null = null;
  for (const p of clientDistPaths) {
    if (fs.existsSync(p)) {
      staticPath = p;
      break;
    }
  }

  if (staticPath) {
    app.use(express.static(staticPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/api-docs')) {
        return next();
      }
      res.sendFile(path.join(staticPath!, 'index.html'));
    });
  } else {
    // If client build not present (e.g. initial dev), show helpful message on root
    app.get('/', (_req, res) => {
      res.send(`
        <!DOCTYPE html>
        <html>
          <head><title>WhatsApp Auth Microservice</title></head>
          <body style="font-family: sans-serif; background: #0B0F19; color: #fff; text-align: center; padding-top: 100px;">
            <h1>WhatsApp Inbound Verification Microservice</h1>
            <p>API Server is running.</p>
            <p><a href="/api-docs" style="color: #22c55e;">Explore API Documentation (/api-docs)</a> | <a href="/api/v1/health" style="color: #22c55e;">Health Check (/api/v1/health)</a></p>
            <p style="color: #888; font-size: 14px;">Build client with <code>npm run build:client</code> to enable Admin UI.</p>
          </body>
        </html>
      `);
    });
  }

  // Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
