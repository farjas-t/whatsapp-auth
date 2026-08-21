import { nanoid } from 'nanoid';
import { getDatabase } from '../database.js';
import { ActivityLog, EventType, SystemStats, DailyVolumeData } from '../../../shared/types.js';

function mapRow(row: any): ActivityLog {
  return {
    id: row.id,
    projectId: row.project_id,
    eventType: row.event_type as EventType,
    payload: row.payload ? JSON.parse(row.payload) : {},
    ipAddress: row.ip_address,
    createdAt: row.created_at,
  };
}

export const logRepo = {
  create(
    eventType: EventType,
    payload: Record<string, unknown> = {},
    projectId?: string | null,
    ipAddress?: string | null
  ): ActivityLog {
    const db = getDatabase();
    const id = `log_${nanoid(14)}`;
    const now = new Date().toISOString();
    const payloadStr = JSON.stringify(payload);

    const stmt = db.prepare(`
      INSERT INTO activity_logs (id, project_id, event_type, payload, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(id, projectId || null, eventType, payloadStr, ipAddress || null, now);
    return {
      id,
      projectId: projectId || null,
      eventType,
      payload,
      ipAddress: ipAddress || null,
      createdAt: now,
    };
  },

  list(options: {
    limit?: number;
    offset?: number;
    eventType?: string;
    projectId?: string;
    search?: string;
  } = {}): { logs: (ActivityLog & { projectName?: string })[]; total: number } {
    const db = getDatabase();
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    let countQuery = 'SELECT COUNT(*) as total FROM activity_logs l LEFT JOIN projects p ON l.project_id = p.id WHERE 1=1';
    let query = `
      SELECT l.*, p.name as project_name
      FROM activity_logs l
      LEFT JOIN projects p ON l.project_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (options.projectId) {
      countQuery += ' AND l.project_id = ?';
      query += ' AND l.project_id = ?';
      params.push(options.projectId);
    }

    if (options.eventType) {
      countQuery += ' AND l.event_type = ?';
      query += ' AND l.event_type = ?';
      params.push(options.eventType);
    }

    if (options.search) {
      countQuery += ' AND (l.payload LIKE ? OR p.name LIKE ?)';
      query += ' AND (l.payload LIKE ? OR p.name LIKE ?)';
      params.push(`%${options.search}%`, `%${options.search}%`);
    }

    const totalRow = db.prepare(countQuery).get(...params) as { total: number };

    query += ' ORDER BY l.created_at DESC LIMIT ? OFFSET ?';
    const rows = db.prepare(query).all(...params, limit, offset) as any[];

    const logs = rows.map(row => ({
      ...mapRow(row),
      projectName: row.project_name || undefined,
    }));

    return {
      logs,
      total: totalRow ? totalRow.total : 0,
    };
  },

  getStats(projectId?: string): SystemStats {
    const db = getDatabase();
    let sessionWhere = '';
    const sessionParams: any[] = [];

    if (projectId) {
      sessionWhere = 'WHERE project_id = ?';
      sessionParams.push(projectId);
    }

    const sessionCounts = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'VERIFIED' THEN 1 ELSE 0 END) as verified,
        SUM(CASE WHEN status = 'PENDING' AND expires_at > datetime('now') THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'EXPIRED' OR (status = 'PENDING' AND expires_at <= datetime('now')) THEN 1 ELSE 0 END) as expired
      FROM sessions
      ${sessionWhere}
    `).get(...sessionParams) as any;

    const totalSessions = sessionCounts?.total || 0;
    const verifiedSessions = sessionCounts?.verified || 0;
    const pendingSessions = sessionCounts?.pending || 0;
    const expiredSessions = sessionCounts?.expired || 0;
    const successRate = totalSessions > 0 ? Math.round((verifiedSessions / totalSessions) * 1000) / 10 : 0;

    // Turnaround time for verified sessions (seconds between created_at and verified_at)
    const turnaroundRow = db.prepare(`
      SELECT AVG((strftime('%s', verified_at) - strftime('%s', created_at))) as avg_seconds
      FROM sessions
      WHERE status = 'VERIFIED' AND verified_at IS NOT NULL
      ${projectId ? 'AND project_id = ?' : ''}
    `).get(...(projectId ? [projectId] : [])) as any;

    const averageTurnaroundSeconds = turnaroundRow?.avg_seconds
      ? Math.round(turnaroundRow.avg_seconds * 10) / 10
      : 0;

    const totalProjectsRow = db.prepare('SELECT COUNT(*) as count FROM projects').get() as any;
    const totalProjects = totalProjectsRow?.count || 0;

    const activeApiKeysRow = db.prepare('SELECT COUNT(*) as count FROM api_keys WHERE revoked_at IS NULL').get() as any;
    const activeApiKeys = activeApiKeysRow?.count || 0;

    return {
      totalSessions,
      verifiedSessions,
      pendingSessions,
      expiredSessions,
      successRate,
      averageTurnaroundSeconds,
      totalProjects,
      activeApiKeys,
    };
  },

  getDailyVolume(days = 7, projectId?: string): DailyVolumeData[] {
    const db = getDatabase();
    const result: DailyVolumeData[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];

      let query = `
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'VERIFIED' THEN 1 ELSE 0 END) as verified,
          SUM(CASE WHEN status = 'EXPIRED' THEN 1 ELSE 0 END) as expired
        FROM sessions
        WHERE strftime('%Y-%m-%d', created_at) = ?
      `;
      const params: any[] = [dateStr];

      if (projectId) {
        query += ' AND project_id = ?';
        params.push(projectId);
      }

      const row = db.prepare(query).get(...params) as any;

      result.push({
        date: dateStr,
        total: row?.total || 0,
        verified: row?.verified || 0,
        expired: row?.expired || 0,
      });
    }

    return result;
  }
};
