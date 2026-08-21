import crypto from 'crypto';
import { pino } from 'pino';
import { config } from '../config.js';
import { WebhookPayload } from '../../shared/types.js';
import { logRepo } from '../db/repos/logRepo.js';

const logger = pino({ level: config.logLevel, name: 'webhookDispatcher' });

export function computeHmacSignature(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export async function dispatchWebhook(
  webhookUrl: string,
  secret: string | null,
  payload: WebhookPayload,
  maxRetries = 3
): Promise<boolean> {
  const payloadString = JSON.stringify(payload);
  const timestamp = new Date().toISOString();
  const signature = secret ? computeHmacSignature(payloadString, secret) : '';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Event': payload.event,
    'X-Webhook-Timestamp': timestamp,
    'User-Agent': 'WhatsApp-Auth-Microservice/1.0',
  };

  if (secret) {
    headers['X-Webhook-Signature'] = signature;
    headers['X-Signature-SHA256'] = `sha256=${signature}`;
  }

  let attempt = 0;
  let success = false;
  let lastError = '';

  while (attempt < maxRetries && !success) {
    attempt++;
    try {
      logger.info(
        { url: webhookUrl, attempt, sessionId: payload.sessionId },
        'Dispatching webhook notification'
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: payloadString,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        success = true;
        logRepo.create(
          'webhook_dispatched',
          {
            url: webhookUrl,
            sessionId: payload.sessionId,
            statusCode: response.status,
            attempt,
          },
          payload.projectId
        );
        logger.info(
          { url: webhookUrl, status: response.status, sessionId: payload.sessionId },
          'Webhook delivered successfully'
        );
        return true;
      } else {
        lastError = `HTTP status ${response.status} ${response.statusText}`;
        logger.warn(
          { url: webhookUrl, status: response.status, attempt },
          'Webhook endpoint returned non-2xx status'
        );
      }
    } catch (err: any) {
      lastError = err.message || 'Unknown network error';
      logger.warn({ url: webhookUrl, error: lastError, attempt }, 'Webhook delivery attempt failed');
    }

    if (attempt < maxRetries && !success) {
      // Exponential backoff: 500ms, 1500ms, 4500ms
      await new Promise(r => setTimeout(r, Math.pow(3, attempt - 1) * 500));
    }
  }

  logRepo.create(
    'webhook_failed',
    {
      url: webhookUrl,
      sessionId: payload.sessionId,
      error: lastError,
      attempts: attempt,
    },
    payload.projectId
  );

  return false;
}
