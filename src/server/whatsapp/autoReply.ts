import { pino } from 'pino';
import { config } from '../config.js';
import { logRepo } from '../db/repos/logRepo.js';

const logger = pino({ level: config.logLevel, name: 'autoReply' });

export async function sendAutoReply(
  sock: any,
  remoteJid: string,
  template: string,
  variables: {
    phone: string;
    code: string;
    projectName?: string;
  },
  projectId?: string
): Promise<boolean> {
  if (!sock) {
    logger.warn('Cannot send auto-reply: WhatsApp socket not available');
    return false;
  }

  try {
    let message = template || config.autoReplyMessageDefault;
    message = message
      .replace(/{phone}/g, variables.phone)
      .replace(/{code}/g, variables.code)
      .replace(/{project}/g, variables.projectName || 'Service');

    await sock.sendMessage(remoteJid, { text: message });

    logRepo.create(
      'message_received',
      {
        action: 'auto_reply_sent',
        to: variables.phone,
        message,
      },
      projectId
    );

    logger.info({ to: variables.phone }, 'Auto-reply sent successfully');
    return true;
  } catch (error: any) {
    logger.error({ error: error.message, to: variables.phone }, 'Failed to send auto-reply');
    return false;
  }
}
