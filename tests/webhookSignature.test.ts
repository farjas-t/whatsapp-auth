import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { computeHmacSignature } from '../src/server/webhook/webhookDispatcher.js';

describe('Webhook HMAC-SHA256 Signatures', () => {
  const secret = 'whsec_test_secret_123456';
  const payload = JSON.stringify({
    event: 'session.verified',
    sessionId: 'sess_12345',
    phoneNumber: '15551234567',
    timestamp: '2026-08-21T12:00:00.000Z',
  });

  it('should compute valid HMAC-SHA256 hex signature', () => {
    const signature = computeHmacSignature(payload, secret);
    expect(signature).toBeDefined();
    expect(signature.length).toBe(64); // 256 bits = 64 hex chars
  });

  it('should verify signature matches crypto.createHmac calculation', () => {
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const signature = computeHmacSignature(payload, secret);
    expect(signature).toBe(expected);
  });

  it('should produce different signature for altered payload or secret', () => {
    const signature1 = computeHmacSignature(payload, secret);
    const signature2 = computeHmacSignature(payload, 'wrong_secret');
    const signature3 = computeHmacSignature(JSON.stringify({ ...JSON.parse(payload), altered: true }), secret);

    expect(signature1).not.toBe(signature2);
    expect(signature1).not.toBe(signature3);
  });
});
