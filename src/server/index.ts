import { pino } from 'pino';
import { config } from './config.js';
import { getDatabase, closeDatabase } from './db/database.js';
import { sessionRepo } from './db/repos/sessionRepo.js';
import { socketManager } from './whatsapp/socketManager.js';
import { createApp } from './api/app.js';

const logger = pino({ level: config.logLevel, name: 'server' });

async function bootstrap() {
  logger.info('🚀 Starting WhatsApp Inbound Verification Microservice...');

  // 1. Initialize SQLite Database
  try {
    getDatabase();
    logger.info({ path: config.dbPath }, 'SQLite Database initialized with WAL mode');
  } catch (err: any) {
    logger.error({ err: err.message }, 'Failed to initialize database');
    process.exit(1);
  }

  // 2. Periodic Session Expiration Background Worker (runs every 60s)
  const expiryInterval = setInterval(() => {
    try {
      const expiredCount = sessionRepo.expireAllStale();
      if (expiredCount > 0) {
        logger.debug({ expiredCount }, 'Marked expired sessions');
      }
    } catch (err: any) {
      logger.error({ err: err.message }, 'Error in session expiration worker');
    }
  }, 60000);

  // 3. Initialize WhatsApp Socket
  try {
    logger.info('Initializing WhatsApp Web socket connection...');
    await socketManager.start();
  } catch (err: any) {
    logger.warn({ err: err.message }, 'WhatsApp socket initial startup error (will auto-retry)');
  }

  // 4. Start Express HTTP Server
  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(`✨ Server listening on http://localhost:${config.port}`);
    logger.info(`📚 Swagger API Docs available at http://localhost:${config.port}/api-docs`);
    logger.info(`🛡️ Admin Dashboard available at http://localhost:${config.port}`);
  });

  // Graceful Shutdown
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal. Closing gracefully...');
    clearInterval(expiryInterval);

    server.close(async () => {
      logger.info('HTTP server closed');

      try {
        await socketManager.stop();
        logger.info('WhatsApp socket stopped');
      } catch (err: any) {
        logger.error({ err: err.message }, 'Error stopping WhatsApp socket');
      }

      try {
        closeDatabase();
        logger.info('Database connection closed');
      } catch (err: any) {
        logger.error({ err: err.message }, 'Error closing database');
      }

      logger.info('Process terminated gracefully');
      process.exit(0);
    });

    // Force exit after 10s timeout
    setTimeout(() => {
      logger.error('Graceful shutdown timeout exceeded. Forcing termination.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch(err => {
  logger.error({ err: err.message }, 'Fatal error during bootstrap');
  process.exit(1);
});
