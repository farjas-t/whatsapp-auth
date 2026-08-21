import { pino } from 'pino';
import { config } from '../config.js';
import { projectRepo } from '../db/repos/projectRepo.js';
import { sessionRepo } from '../db/repos/sessionRepo.js';
import { logRepo } from '../db/repos/logRepo.js';
import { sendAutoReply } from './autoReply.js';
import { dispatchWebhook } from '../webhook/webhookDispatcher.js';
import { VerificationSession, Project } from '../../shared/types.js';

const logger = pino({ level: config.logLevel, name: 'messageMatcher' });

export interface MatchResult {
  matched: boolean;
  session?: VerificationSession;
  project?: Project;
  extractedCode?: string;
  senderPhone?: string;
  reason?: string;
}

/**
 * Normalizes a WhatsApp JID or phone string to standard international format (E.164 digits)
 */
export function normalizePhoneNumber(jidOrPhone: string): string {
  if (!jidOrPhone) return '';
  // Strip device index e.g. 1234567890:12@s.whatsapp.net -> 1234567890@s.whatsapp.net
  const cleanedJid = jidOrPhone.split(':')[0];
  // Strip WhatsApp domain suffix e.g. @s.whatsapp.net
  const rawNumber = cleanedJid.split('@')[0];
  // Remove all non-digit characters except optional leading plus
  const digitsOnly = rawNumber.replace(/[^\d]/g, '');
  return digitsOnly;
}

/**
 * Checks if a JID is a 1-on-1 private chat (not a group, newsletter, or broadcast)
 */
export function isDirectMessage(jid: string): boolean {
  if (!jid) return false;
  return jid.endsWith('@s.whatsapp.net') && !jid.includes('@g.us') && !jid.includes('@broadcast') && !jid.includes('@newsletter');
}

/**
 * Extracts potential verification tokens from incoming text message
 */
export function extractVerificationCodes(text: string, knownPrefixes: string[] = []): string[] {
  if (!text || typeof text !== 'string') return [];

  const trimmed = text.trim();
  const extracted = new Set<string>();

  // If known prefixes provided, build dynamic regexes for them
  for (const prefix of knownPrefixes) {
    const cleanPrefix = prefix.replace(/-$/, '');
    // Match variations like:
    // AUTH-123456, AUTH123456, AUTH 123456, AUTH - 123456, auth-abc123
    const prefixRegex = new RegExp(
      `(?:^|[^A-Za-z0-9])(${cleanPrefix})\\s*[-:_ ]*\\s*([A-Za-z0-9]{4,12})(?:$|[^A-Za-z0-9])`,
      'gi'
    );

    let match: RegExpExecArray | null;
    while ((match = prefixRegex.exec(trimmed)) !== null) {
      const p = match[1].toUpperCase();
      const code = match[2].toUpperCase();
      extracted.add(`${p}-${code}`);
    }
  }

  // Generic fallback pattern for PREFIX-CODE formats (e.g. ABC-123456, TOKEN-XYZ89)
  const genericPattern = /(?:^|[^A-Za-z0-9])([A-Za-z0-9]{2,10})[-:_]([A-Za-z0-9]{4,12})(?:$|[^A-Za-z0-9])/gi;
  let genericMatch: RegExpExecArray | null;
  while ((genericMatch = genericPattern.exec(trimmed)) !== null) {
    const p = genericMatch[1].toUpperCase();
    const c = genericMatch[2].toUpperCase();
    extracted.add(`${p}-${c}`);
  }

  // Also test if the entire trimmed body itself is an alphanumeric token (e.g. 6-12 chars)
  const cleanSingle = trimmed.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanSingle.length >= 4 && cleanSingle.length <= 20) {
    extracted.add(cleanSingle);
  }

  return Array.from(extracted);
}

/**
 * Handles incoming WhatsApp message, extracts verification codes, verifies session, and triggers webhook/auto-reply
 */
export async function processInboundMessage(
  sock: any,
  remoteJid: string,
  messageText: string,
  messageId: string
): Promise<MatchResult> {
  if (!isDirectMessage(remoteJid)) {
    logger.debug({ remoteJid }, 'Ignoring non-direct WhatsApp message');
    return { matched: false, reason: 'not_direct_message' };
  }

  const senderPhone = normalizePhoneNumber(remoteJid);
  if (!senderPhone) {
    logger.warn({ remoteJid }, 'Could not extract valid phone number from JID');
    return { matched: false, reason: 'invalid_phone_number' };
  }

  const allPrefixes = projectRepo.getAllPrefixes();
  const potentialCodes = extractVerificationCodes(messageText, allPrefixes);

  logger.info(
    { senderPhone, rawText: messageText, extractedCodes: potentialCodes },
    'Processing inbound message for verification codes'
  );

  for (const code of potentialCodes) {
    const session = sessionRepo.findActiveByCode(code);
    if (session) {
      const project = projectRepo.getById(session.projectId);
      if (!project) continue;

      // Atomically verify session
      const verifiedSession = sessionRepo.verify(session.id, senderPhone);
      if (!verifiedSession) {
        logger.warn({ sessionId: session.id, code }, 'Session was already verified or expired concurrently');
        continue;
      }

      logger.info(
        { sessionId: verifiedSession.id, phone: senderPhone, project: project.name },
        '✅ WhatsApp verification matched and verified successfully'
      );

      // Log success event
      logRepo.create(
        'code_matched',
        {
          sessionId: verifiedSession.id,
          code: verifiedSession.code,
          phone: senderPhone,
          projectName: project.name,
          rawMessage: messageText,
        },
        project.id
      );

      // Trigger auto-reply if enabled
      if (project.autoReplyEnabled) {
        sendAutoReply(
          sock,
          remoteJid,
          project.autoReplyTemplate,
          {
            phone: senderPhone,
            code: verifiedSession.code,
            projectName: project.name,
          },
          project.id
        ).catch(err => logger.error({ err }, 'Auto-reply background error'));
      }

      // Trigger outbound webhook if configured
      if (project.webhookUrl) {
        const webhookPayload = {
          event: 'session.verified' as const,
          sessionId: verifiedSession.id,
          projectId: project.id,
          code: verifiedSession.code,
          phoneNumber: senderPhone,
          metadata: verifiedSession.metadata,
          verifiedAt: verifiedSession.verifiedAt!,
          timestamp: new Date().toISOString(),
        };

        dispatchWebhook(project.webhookUrl, project.webhookSecret, webhookPayload).catch(err =>
          logger.error({ err }, 'Webhook dispatch error')
        );
      }

      return {
        matched: true,
        session: verifiedSession,
        project,
        extractedCode: code,
        senderPhone,
      };
    }
  }

  // No active matching session found
  logRepo.create('code_invalid', {
    phone: senderPhone,
    rawMessage: messageText,
    extractedCodes: potentialCodes,
  });

  return {
    matched: false,
    extractedCode: potentialCodes[0],
    senderPhone,
    reason: 'no_matching_session',
  };
}
