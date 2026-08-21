import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { createApp } from '../src/server/api/app.js';
import { config } from '../src/server/config.js';
import { projectRepo } from '../src/server/db/repos/projectRepo.js';
import { apiKeyRepo } from '../src/server/db/repos/apiKeyRepo.js';
import { sessionRepo } from '../src/server/db/repos/sessionRepo.js';
import { closeDatabase } from '../src/server/db/database.js';
import http from 'http';

describe('End-to-End API Integration', () => {
  let app: express.Application;
  let server: http.Server;
  let baseUrl: string;
  let adminPassword = config.adminPassword;
  let projectId: string;
  let projectApiKey: string;
  let activeSessionId: string;
  let activeCode: string;

  beforeAll(async () => {
    app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const port = (server.address() as any).port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // Create test project and API key
    const project = projectRepo.create({
      name: 'E2E Test Tenant',
      codePrefix: 'E2E',
      codeLength: 6,
      sessionTtlSeconds: 300,
      autoReplyEnabled: true,
      autoReplyTemplate: '✅ E2E Verified {code}',
    });
    projectId = project.id;

    const keyResult = apiKeyRepo.create(projectId, 'E2E Backend Key');
    projectApiKey = keyResult.plaintextKey;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
  });

  it('GET /api/v1/health should return ok status and memory metrics', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.memory.rssMB).toBeGreaterThan(0);
    expect(data.database.status).toBe('ok');
    expect(data.whatsapp.status).toBeDefined();
  });

  it('GET /api-docs/json should return valid OpenAPI 3.0 specification', async () => {
    const res = await fetch(`${baseUrl}/api-docs/json`);
    expect(res.status).toBe(200);
    const spec = await res.json();
    expect(spec.openapi).toBe('3.0.3');
    expect(spec.paths['/api/v1/sessions/create']).toBeDefined();
    expect(spec.paths['/api/v1/sessions/{sessionId}/status']).toBeDefined();
  });

  it('POST /api/v1/sessions/create should reject unauthorized request without Bearer token', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sessions/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 300 }),
    });
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/sessions/create should create verification session with valid API key', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sessions/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${projectApiKey}`,
      },
      body: JSON.stringify({
        ttl: 300,
        metadata: { userId: 'user_456', env: 'testing' },
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.sessionId).toBeDefined();
    expect(data.code.startsWith('E2E-')).toBe(true);
    expect(data.deepLink).toBeDefined();
    expect(data.deepLink.includes(encodeURIComponent(data.code))).toBe(true);
    expect(data.qrDataUrl).toBeDefined();
    expect(data.expiresAt).toBeDefined();

    activeSessionId = data.sessionId;
    activeCode = data.code;
  });

  it('GET /api/v1/sessions/:sessionId/status should return PENDING session status', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sessions/${activeSessionId}/status`, {
      headers: { Authorization: `Bearer ${projectApiKey}` },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.sessionId).toBe(activeSessionId);
    expect(data.status).toBe('PENDING');
    expect(data.phoneNumber).toBeNull();
    expect(data.metadata).toEqual({ userId: 'user_456', env: 'testing' });
  });

  it('POST /api/admin/simulate-inbound should process and verify active session', async () => {
    const simRes = await fetch(`${baseUrl}/api/admin/simulate-inbound`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-password': adminPassword,
      },
      body: JSON.stringify({
        phoneNumber: '15559876543',
        message: `Hello please verify my account with code: ${activeCode}. Thanks!`,
      }),
    });

    expect(simRes.status).toBe(200);
    const simData = await simRes.json();
    expect(simData.matched).toBe(true);
    expect(simData.senderPhone).toBe('15559876543');
    expect(simData.session.id).toBe(activeSessionId);
    expect(simData.session.status).toBe('VERIFIED');
  });

  it('GET /api/v1/sessions/:sessionId/status should now return VERIFIED status with phone number', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sessions/${activeSessionId}/status`, {
      headers: { Authorization: `Bearer ${projectApiKey}` },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.sessionId).toBe(activeSessionId);
    expect(data.status).toBe('VERIFIED');
    expect(data.phoneNumber).toBe('15559876543');
    expect(data.verifiedAt).toBeDefined();
  });

  it('Admin API should require authentication and allow project & key management', async () => {
    // 1. Check auth rejection
    const unauthRes = await fetch(`${baseUrl}/api/admin/projects`, {
      headers: { 'x-admin-password': 'wrong_password' },
    });
    expect(unauthRes.status).toBe(401);

    // 2. Query stats
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { 'x-admin-password': adminPassword },
    });
    expect(statsRes.status).toBe(200);
    const statsData = await statsRes.json();
    expect(statsData.stats.totalSessions).toBeGreaterThan(0);
    expect(statsData.stats.verifiedSessions).toBeGreaterThan(0);

    // 3. Query logs
    const logsRes = await fetch(`${baseUrl}/api/admin/logs`, {
      headers: { 'x-admin-password': adminPassword },
    });
    expect(logsRes.status).toBe(200);
    const logsData = await logsRes.json();
    expect(logsData.logs.length).toBeGreaterThan(0);
  });
});
