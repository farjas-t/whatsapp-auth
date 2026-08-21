import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

const dataDir = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const baileysAuthDir = path.join(dataDir, 'baileys_auth');
if (!fs.existsSync(baileysAuthDir)) {
  fs.mkdirSync(baileysAuthDir, { recursive: true });
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  dataDir,
  dbPath: path.join(dataDir, 'db.sqlite'),
  baileysAuthDir,
  baseUrl: process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  adminPassword: process.env.ADMIN_PASSWORD || 'admin_secret_pass_123',
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
  corsOrigin: process.env.CORS_ORIGIN || '*',
  defaultSessionTtlSeconds: parseInt(process.env.DEFAULT_SESSION_TTL_SECONDS || '300', 10),
  autoReplyEnabledDefault: process.env.AUTO_REPLY_ENABLED_DEFAULT !== 'false',
  autoReplyMessageDefault:
    process.env.AUTO_REPLY_MESSAGE_DEFAULT || '✅ *Verification Successful!* You may now return to your app.',
  logLevel: process.env.LOG_LEVEL || 'info',
};
