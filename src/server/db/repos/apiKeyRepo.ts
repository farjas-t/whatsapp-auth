import crypto from 'crypto';
import { nanoid } from 'nanoid';
import { getDatabase } from '../database.js';
import { ApiKey, Project } from '../../../shared/types.js';
import { projectRepo } from './projectRepo.js';

function hashKey(plaintextKey: string): string {
  return crypto.createHash('sha256').update(plaintextKey).digest('hex');
}

function mapRow(row: any): ApiKey {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    keyPrefix: row.key_prefix,
    keyHash: row.key_hash,
    lastUsedAt: row.last_used_at,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
  };
}

export interface GeneratedKeyResult {
  apiKey: ApiKey;
  plaintextKey: string;
}

export const apiKeyRepo = {
  create(projectId: string, name: string): GeneratedKeyResult {
    const db = getDatabase();
    const id = `key_${nanoid(12)}`;
    const randomSecret = crypto.randomBytes(24).toString('hex');
    const plaintextKey = `sk_live_${randomSecret}`;
    const keyPrefix = `${plaintextKey.substring(0, 16)}...`;
    const keyHash = hashKey(plaintextKey);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO api_keys (
        id, project_id, name, key_prefix, key_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(id, projectId, name.trim(), keyPrefix, keyHash, now);

    const apiKey = this.getById(id)!;
    return { apiKey, plaintextKey };
  },

  getById(id: string): ApiKey | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM api_keys WHERE id = ?').get(id);
    return row ? mapRow(row) : null;
  },

  listByProject(projectId: string): ApiKey[] {
    const db = getDatabase();
    const rows = db.prepare('SELECT * FROM api_keys WHERE project_id = ? ORDER BY created_at DESC').all(projectId);
    return rows.map(mapRow);
  },

  listAll(): (ApiKey & { projectName: string })[] {
    const db = getDatabase();
    const rows = db.prepare(`
      SELECT k.*, p.name as project_name
      FROM api_keys k
      JOIN projects p ON k.project_id = p.id
      ORDER BY k.created_at DESC
    `).all() as any[];

    return rows.map(row => ({
      ...mapRow(row),
      projectName: row.project_name,
    }));
  },

  revoke(id: string, projectId?: string): boolean {
    const db = getDatabase();
    const now = new Date().toISOString();
    let query = 'UPDATE api_keys SET revoked_at = ? WHERE id = ?';
    const params: any[] = [now, id];

    if (projectId) {
      query += ' AND project_id = ?';
      params.push(projectId);
    }

    const info = db.prepare(query).run(...params);
    return info.changes > 0;
  },

  validateKey(plaintextKey: string): { apiKey: ApiKey; project: Project } | null {
    if (!plaintextKey || !plaintextKey.startsWith('sk_live_')) {
      return null;
    }

    const keyHash = hashKey(plaintextKey);
    const db = getDatabase();

    const row = db.prepare(`
      SELECT k.*, p.id as p_id, p.name as p_name, p.slug as p_slug,
             p.code_prefix as p_code_prefix, p.code_length as p_code_length,
             p.session_ttl_seconds as p_session_ttl_seconds,
             p.auto_reply_enabled as p_auto_reply_enabled,
             p.auto_reply_template as p_auto_reply_template,
             p.webhook_url as p_webhook_url, p.webhook_secret as p_webhook_secret,
             p.created_at as p_created_at, p.updated_at as p_updated_at
      FROM api_keys k
      JOIN projects p ON k.project_id = p.id
      WHERE k.key_hash = ? AND k.revoked_at IS NULL
    `).get(keyHash) as any;

    if (!row) {
      return null;
    }

    // Update last_used_at asynchronously/best effort
    const now = new Date().toISOString();
    db.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(now, row.id);

    const apiKey = mapRow(row);
    const project: Project = {
      id: row.p_id,
      name: row.p_name,
      slug: row.p_slug,
      codePrefix: row.p_code_prefix,
      codeLength: row.p_code_length,
      sessionTtlSeconds: row.p_session_ttl_seconds,
      autoReplyEnabled: Boolean(row.p_auto_reply_enabled),
      autoReplyTemplate: row.p_auto_reply_template,
      webhookUrl: row.p_webhook_url,
      webhookSecret: row.p_webhook_secret,
      createdAt: row.p_created_at,
      updatedAt: row.p_updated_at,
    };

    return { apiKey, project };
  }
};
