import { Router, Request, Response } from 'express';
import { socketManager } from '../../whatsapp/socketManager.js';
import { getDatabase } from '../../db/database.js';

const router = Router();
const startTime = Date.now();

/**
 * @route GET /api/v1/health
 * @desc System health check and status
 * @access Public
 */
router.get('/', (_req: Request, res: Response): void => {
  let dbStatus = 'ok';
  try {
    const db = getDatabase();
    db.prepare('SELECT 1').get();
  } catch (err) {
    dbStatus = 'error';
  }

  const memUsage = process.memoryUsage();
  const deviceInfo = socketManager.getDeviceInfo();

  res.json({
    status: dbStatus === 'ok' ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    database: {
      status: dbStatus,
    },
    whatsapp: {
      status: deviceInfo.status,
      phone: deviceInfo.phone,
      pushName: deviceInfo.pushName,
      lastConnectedAt: deviceInfo.lastConnectedAt,
    },
    memory: {
      rssMB: Math.round((memUsage.rss / 1024 / 1024) * 10) / 10,
      heapUsedMB: Math.round((memUsage.heapUsed / 1024 / 1024) * 10) / 10,
      heapTotalMB: Math.round((memUsage.heapTotal / 1024 / 1024) * 10) / 10,
    },
  });
});

export default router;
