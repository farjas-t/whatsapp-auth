export type SessionStatus = 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'CANCELLED';

export interface Project {
  id: string;
  name: string;
  slug: string;
  codePrefix: string;
  codeLength: number;
  sessionTtlSeconds: number;
  autoReplyEnabled: boolean;
  autoReplyTemplate: string;
  webhookUrl: string | null;
  webhookSecret: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKey {
  id: string;
  projectId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface VerificationSession {
  id: string;
  projectId: string;
  code: string;
  status: SessionStatus;
  phoneNumber: string | null;
  metadata: Record<string, unknown> | null;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export type EventType =
  | 'session_created'
  | 'session_cancelled'
  | 'session_expired'
  | 'message_received'
  | 'code_matched'
  | 'code_invalid'
  | 'webhook_dispatched'
  | 'webhook_failed'
  | 'socket_status_change'
  | 'socket_qr_generated'
  | 'project_created'
  | 'project_updated'
  | 'project_deleted'
  | 'api_key_created'
  | 'api_key_revoked';

export interface ActivityLog {
  id: string;
  projectId: string | null;
  eventType: EventType;
  payload: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export type SocketStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'SCAN_QR'
  | 'CONNECTED'
  | 'LOGGED_OUT';

export interface WhatsAppDeviceInfo {
  status: SocketStatus;
  phone: string | null;
  pushName: string | null;
  jid: string | null;
  lastConnectedAt: string | null;
  qrCodeDataUrl: string | null;
  qrExpiresAt: string | null;
}

export interface CreateSessionRequest {
  ttl?: number; // Optional TTL in seconds (overrides project default)
  metadata?: Record<string, unknown>;
}

export interface CreateSessionResponse {
  sessionId: string;
  code: string;
  deepLink: string;
  qrDataUrl?: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface SessionStatusResponse {
  sessionId: string;
  status: SessionStatus;
  phoneNumber: string | null;
  verifiedAt: string | null;
  metadata: Record<string, unknown> | null;
  expiresAt: string;
  createdAt: string;
}

export interface SystemStats {
  totalSessions: number;
  verifiedSessions: number;
  pendingSessions: number;
  expiredSessions: number;
  successRate: number;
  averageTurnaroundSeconds: number;
  totalProjects: number;
  activeApiKeys: number;
}

export interface DailyVolumeData {
  date: string;
  total: number;
  verified: number;
  expired: number;
}

export interface WebhookPayload {
  event: 'session.verified';
  sessionId: string;
  projectId: string;
  code: string;
  phoneNumber: string;
  metadata: Record<string, unknown> | null;
  verifiedAt: string;
  timestamp: string;
}
