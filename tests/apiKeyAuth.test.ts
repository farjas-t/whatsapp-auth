import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { projectRepo } from '../src/server/db/repos/projectRepo.js';
import { apiKeyRepo } from '../src/server/db/repos/apiKeyRepo.js';
import { closeDatabase } from '../src/server/db/database.js';

describe('API Key Authentication & Hashing', () => {
  let projectId: string;

  beforeAll(() => {
    // Ensure project exists
    const project = projectRepo.create({
      name: 'Auth Test Tenant',
      codePrefix: 'TEST',
      sessionTtlSeconds: 300,
    });
    projectId = project.id;
  });

  afterAll(() => {
    closeDatabase();
  });

  it('should generate valid API key with sk_live_ prefix', () => {
    const { apiKey, plaintextKey } = apiKeyRepo.create(projectId, 'Test Backend Key');
    expect(apiKey.id).toBeDefined();
    expect(plaintextKey.startsWith('sk_live_')).toBe(true);
    expect(apiKey.keyPrefix.startsWith('sk_live_')).toBe(true);
    expect(apiKey.keyHash).toBeDefined();
    expect(apiKey.keyHash).not.toBe(plaintextKey); // Hash should not match plaintext
  });

  it('should validate valid plaintext key and return associated project', () => {
    const { plaintextKey } = apiKeyRepo.create(projectId, 'Valid Key');
    const result = apiKeyRepo.validateKey(plaintextKey);

    expect(result).not.toBeNull();
    expect(result?.project.id).toBe(projectId);
    expect(result?.project.name).toBe('Auth Test Tenant');
    expect(result?.apiKey.name).toBe('Valid Key');
  });

  it('should reject invalid or malformed API keys', () => {
    expect(apiKeyRepo.validateKey('invalid_key_format')).toBeNull();
    expect(apiKeyRepo.validateKey('sk_live_nonexistentkey1234567890')).toBeNull();
    expect(apiKeyRepo.validateKey('')).toBeNull();
  });

  it('should reject revoked API keys', () => {
    const { apiKey, plaintextKey } = apiKeyRepo.create(projectId, 'To Revoke');
    expect(apiKeyRepo.validateKey(plaintextKey)).not.toBeNull();

    // Revoke
    apiKeyRepo.revoke(apiKey.id);
    expect(apiKeyRepo.validateKey(plaintextKey)).toBeNull();
  });
});
