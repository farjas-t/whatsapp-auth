import crypto from 'crypto';
import { nanoid } from 'nanoid';
import { getDatabase } from '../database.js';
import { VerificationSession, SessionStatus } from '../../../shared/types.js';

export interface CreateSessionInput {
  projectId: string;
  codePrefix: string;
  codeLength?: number;
  ttlSeconds: number;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

function generateRandomCode(length: number): string {
  // Use crypto random bytes with unambiguous characters (excluding 0, O, 1, I)
  const charset = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset[bytes[i] % charset.length];
  }
  return result;
}

function mapRow(row: any): VerificationSession {
  return {
    id: row.id,
    projectId: row.project_id,
    code: row.code,
    status: row.status as SessionStatus,
    phoneNumber: row.phone_number,
    metadata: row.metadata ? JSON.parse(row.metadata) : null,
    expiresAt: row.expires_at,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
  };
}

export const sessionRepo = {
  create(input: CreateSessionInput): VerificationSession {
    const db = getDatabase();
    const id = `sess_${nanoid(16)}`;
    const randomPart = generateRandomCode(input.codeLength || 6);
    const prefix = input.codePrefix.endsWith('-') ? input.codePrefix : `${input.codePrefix}-`;
    const code = `${prefix}${randomPart}`.toUpperCase();

    const now = new Date();
    const expiresAtDate = new Date(now.getTime() + input.ttlSeconds * 1000);
    const createdAt = now.toISOString();
    const expiresAt = expiresAtDate.toISOString();
    const metadataStr = input.metadata ? JSON.stringify(input.metadata) : null;

    const stmt = db.prepare(`
      INSERT INTO sessions (
        id, project_id, code, status, metadata, expires_at, created_at, ip_address, user_agent
      ) VALUES (?, ?, ?, 'PENDING', ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      input.projectId,
      code,
      metadataStr,
      expiresAt,
      createdAt,
      input.ipAddress || null,
      input.userAgent || null
    );

    return this.getById(id)!;
  },

  getById(id: string): VerificationSession | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
    if (!row) return null;

    const session = mapRow(row);
    // Lazily evaluate expiration if still pending
    if (session.status === 'PENDING' && new Date(session.expiresAt) < new Date()) {
      this.markExpired(session.id);
      session.status = 'EXPIRED';
    }
    return session;
  },

  getByIdAndProject(id: string, projectId: string): VerificationSession | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM sessions WHERE id = ? AND project_id = ?').get(id, projectId);
    if (!row) return null;

    const session = mapRow(row);
    if (session.status === 'PENDING' && new Date(session.expiresAt) < new Date()) {
      this.markExpired(session.id);
      session.status = 'EXPIRED';
    }
    return session;
  },

  findActiveByCode(code: string): VerificationSession | null {
    const db = getDatabase();
    const normalizedCode = code.trim().toUpperCase();
    const nowIso = new Date().toISOString();

    const row = db.prepare(`
      SELECT * FROM sessions
      WHERE code = ? AND status = 'PENDING' AND expires_at > ?
      ORDER BY created_at DESC
      LIMIT 1
    `).get(normalizedCode, nowIso);

    return row ? mapRow(row) : null;
  },

  verify(id: string, phoneNumber: string): VerificationSession | null {
    const db = getDatabase();
    const now = new Date().toISOString();

    // Atomic update: only if currently PENDING and not expired
    const stmt = db.prepare(`
      UPDATE sessions SET
        status = 'VERIFIED',
        phone_number = ?,
        verified_at = ?
      WHERE id = ? AND status = 'PENDING' AND expires_at > ?
    `);

    const result = stmt.run(phoneNumber, now, id, now);
    if (result.changes === 0) {
      return null;
    }

    return this.getById(id);
  },

  cancel(id: string, projectId?: string): boolean {
    const db = getDatabase();
    let query = `UPDATE sessions SET status = 'CANCELLED' WHERE id = ? AND status = 'PENDING'`;
    const params: any[] = [id];

    if (projectId) {
      query += ` AND project_id = ?`;
      params.push(projectId);
    }

    const result = db.prepare(query).run(...params);
    return result.changes > 0;
  },

  markExpired(id: string): void {
    const db = getDatabase();
    db.prepare(`UPDATE sessions SET status = 'EXPIRED' WHERE id = ? AND status = 'PENDING'`).run(id);
  },

  expireAllStale(): number {
    const db = getDatabase();
    const now = new Date().toISOString();
    const result = db.prepare(`
      UPDATE sessions SET status = 'EXPIRED'
      WHERE status = 'PENDING' AND expires_at <= ?
    `).run(now);
    return result.changes;
  },

  listRecent(limit = 50, projectId?: string): VerificationSession[] {
    const db = getDatabase();
    let query = 'SELECT * FROM sessions';
    const params: any[] = [];

    if (projectId) {
      query += ' WHERE project_id = ?';
      params.push(projectId);
    }

    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    const rows = db.prepare(query).all(...params);
    return rows.map(mapRow);
  }
};
