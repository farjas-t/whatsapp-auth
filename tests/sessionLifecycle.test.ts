import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { projectRepo } from '../src/server/db/repos/projectRepo.js';
import { sessionRepo } from '../src/server/db/repos/sessionRepo.js';
import { closeDatabase } from '../src/server/db/database.js';

describe('Verification Session Lifecycle', () => {
  let projectId: string;

  beforeAll(() => {
    const project = projectRepo.create({
      name: 'Lifecycle Tenant',
      codePrefix: 'VERIFY',
      codeLength: 6,
      sessionTtlSeconds: 300,
    });
    projectId = project.id;
  });

  afterAll(() => {
    closeDatabase();
  });

  it('should create session with custom prefix and pending status', () => {
    const session = sessionRepo.create({
      projectId,
      codePrefix: 'VERIFY',
      codeLength: 6,
      ttlSeconds: 300,
      metadata: { role: 'admin', userId: 101 },
    });

    expect(session.id.startsWith('sess_')).toBe(true);
    expect(session.code.startsWith('VERIFY-')).toBe(true);
    expect(session.status).toBe('PENDING');
    expect(session.metadata).toEqual({ role: 'admin', userId: 101 });
    expect(session.phoneNumber).toBeNull();
    expect(session.verifiedAt).toBeNull();
  });

  it('should find active pending session by code', () => {
    const session = sessionRepo.create({
      projectId,
      codePrefix: 'VERIFY',
      ttlSeconds: 300,
    });

    const found = sessionRepo.findActiveByCode(session.code);
    expect(found).not.toBeNull();
    expect(found?.id).toBe(session.id);
  });

  it('should atomically verify session and record phone number', () => {
    const session = sessionRepo.create({
      projectId,
      codePrefix: 'VERIFY',
      ttlSeconds: 300,
    });

    const verified = sessionRepo.verify(session.id, '15559876543');
    expect(verified).not.toBeNull();
    expect(verified?.status).toBe('VERIFIED');
    expect(verified?.phoneNumber).toBe('15559876543');
    expect(verified?.verifiedAt).toBeDefined();

    // Single-use token: cannot verify again
    const secondVerify = sessionRepo.verify(session.id, '15559876543');
    expect(secondVerify).toBeNull();

    // Cannot find verified session via findActiveByCode
    const activeSearch = sessionRepo.findActiveByCode(session.code);
    expect(activeSearch).toBeNull();
  });

  it('should handle session cancellation', () => {
    const session = sessionRepo.create({
      projectId,
      codePrefix: 'VERIFY',
      ttlSeconds: 300,
    });

    const cancelled = sessionRepo.cancel(session.id, projectId);
    expect(cancelled).toBe(true);

    const updated = sessionRepo.getById(session.id);
    expect(updated?.status).toBe('CANCELLED');
  });

  it('should handle TTL expiration', async () => {
    const session = sessionRepo.create({
      projectId,
      codePrefix: 'VERIFY',
      ttlSeconds: -1, // Expired immediately
    });

    const activeSearch = sessionRepo.findActiveByCode(session.code);
    expect(activeSearch).toBeNull();

    const fetched = sessionRepo.getById(session.id);
    expect(fetched?.status).toBe('EXPIRED');
  });
});
