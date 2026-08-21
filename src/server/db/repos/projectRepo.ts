import { nanoid } from 'nanoid';
import { getDatabase } from '../database.js';
import { Project } from '../../../shared/types.js';

export interface CreateProjectInput {
  name: string;
  slug?: string;
  codePrefix: string;
  codeLength?: number;
  sessionTtlSeconds?: number;
  autoReplyEnabled?: boolean;
  autoReplyTemplate?: string;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
}

export interface UpdateProjectInput {
  name?: string;
  codePrefix?: string;
  codeLength?: number;
  sessionTtlSeconds?: number;
  autoReplyEnabled?: boolean;
  autoReplyTemplate?: string;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
}

function mapRow(row: any): Project {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    codePrefix: row.code_prefix,
    codeLength: row.code_length,
    sessionTtlSeconds: row.session_ttl_seconds,
    autoReplyEnabled: Boolean(row.auto_reply_enabled),
    autoReplyTemplate: row.auto_reply_template,
    webhookUrl: row.webhook_url,
    webhookSecret: row.webhook_secret,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const projectRepo = {
  create(input: CreateProjectInput): Project {
    const db = getDatabase();
    const id = `proj_${nanoid(12)}`;
    const baseSlug = (input.slug || input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '') || 'proj';
    let slug = input.slug || `${baseSlug}-${nanoid(6).toLowerCase()}`;

    // Ensure slug uniqueness
    const existing = db.prepare('SELECT id FROM projects WHERE slug = ?').get(slug);
    if (existing) {
      slug = `${baseSlug}-${nanoid(8).toLowerCase()}`;
    }

    const now = new Date().toISOString();
    const codePrefix = input.codePrefix.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, '');

    const stmt = db.prepare(`
      INSERT INTO projects (
        id, name, slug, code_prefix, code_length, session_ttl_seconds,
        auto_reply_enabled, auto_reply_template, webhook_url, webhook_secret,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      input.name.trim(),
      slug,
      codePrefix,
      input.codeLength || 6,
      input.sessionTtlSeconds || 300,
      input.autoReplyEnabled !== false ? 1 : 0,
      input.autoReplyTemplate || '✅ *Verification Successful!* You may now return to your app.',
      input.webhookUrl || null,
      input.webhookSecret || null,
      now,
      now
    );

    return this.getById(id)!;
  },

  getById(id: string): Project | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    return row ? mapRow(row) : null;
  },

  getBySlug(slug: string): Project | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM projects WHERE slug = ?').get(slug);
    return row ? mapRow(row) : null;
  },

  list(): Project[] {
    const db = getDatabase();
    const rows = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
    return rows.map(mapRow);
  },

  getAllPrefixes(): string[] {
    const db = getDatabase();
    const rows = db.prepare('SELECT DISTINCT code_prefix FROM projects').all() as { code_prefix: string }[];
    return rows.map(r => r.code_prefix);
  },

  update(id: string, input: UpdateProjectInput): Project | null {
    const db = getDatabase();
    const existing = this.getById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const name = input.name !== undefined ? input.name.trim() : existing.name;
    const codePrefix = input.codePrefix !== undefined ? input.codePrefix.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, '') : existing.codePrefix;
    const codeLength = input.codeLength !== undefined ? input.codeLength : existing.codeLength;
    const sessionTtlSeconds = input.sessionTtlSeconds !== undefined ? input.sessionTtlSeconds : existing.sessionTtlSeconds;
    const autoReplyEnabled = input.autoReplyEnabled !== undefined ? (input.autoReplyEnabled ? 1 : 0) : (existing.autoReplyEnabled ? 1 : 0);
    const autoReplyTemplate = input.autoReplyTemplate !== undefined ? input.autoReplyTemplate : existing.autoReplyTemplate;
    const webhookUrl = input.webhookUrl !== undefined ? input.webhookUrl : existing.webhookUrl;
    const webhookSecret = input.webhookSecret !== undefined ? input.webhookSecret : existing.webhookSecret;

    const stmt = db.prepare(`
      UPDATE projects SET
        name = ?,
        code_prefix = ?,
        code_length = ?,
        session_ttl_seconds = ?,
        auto_reply_enabled = ?,
        auto_reply_template = ?,
        webhook_url = ?,
        webhook_secret = ?,
        updated_at = ?
      WHERE id = ?
    `);

    stmt.run(
      name,
      codePrefix,
      codeLength,
      sessionTtlSeconds,
      autoReplyEnabled,
      autoReplyTemplate,
      webhookUrl,
      webhookSecret,
      now,
      id
    );

    return this.getById(id);
  },

  delete(id: string): boolean {
    const db = getDatabase();
    const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return info.changes > 0;
  }
};
