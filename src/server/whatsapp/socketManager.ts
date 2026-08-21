import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { pino } from 'pino';
import fs from 'fs';
import { Boom } from '@hapi/boom';
import { config } from '../config.js';
import { WhatsAppDeviceInfo, SocketStatus } from '../../shared/types.js';
import { processInboundMessage, normalizePhoneNumber } from './messageMatcher.js';
import { logRepo } from '../db/repos/logRepo.js';

const logger = pino({ level: config.logLevel, name: 'socketManager' });

class WhatsAppSocketManager {
  private sock: any = null;
  private status: SocketStatus = 'DISCONNECTED';
  private phone: string | null = null;
  private pushName: string | null = null;
  private jid: string | null = null;
  private lastConnectedAt: string | null = null;
  private qrCodeDataUrl: string | null = null;
  private qrExpiresAt: string | null = null;

  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isExplicitlyStopped = false;
  private listeners: Set<(info: WhatsAppDeviceInfo) => void> = new Set();

  public getDeviceInfo(): WhatsAppDeviceInfo {
    return {
      status: this.status,
      phone: this.phone,
      pushName: this.pushName,
      jid: this.jid,
      lastConnectedAt: this.lastConnectedAt,
      qrCodeDataUrl: this.qrCodeDataUrl,
      qrExpiresAt: this.qrExpiresAt,
    };
  }

  public subscribe(listener: (info: WhatsAppDeviceInfo) => void): () => void {
    this.listeners.add(listener);
    // Send immediate snapshot to subscriber
    listener(this.getDeviceInfo());
    return () => this.listeners.delete(listener);
  }

  private notifySubscribers(): void {
    const info = this.getDeviceInfo();
    for (const listener of this.listeners) {
      try {
        listener(info);
      } catch (err) {
        logger.error({ err }, 'Error in socket subscriber callback');
      }
    }
  }

  private updateStatus(newStatus: SocketStatus): void {
    if (this.status !== newStatus) {
      this.status = newStatus;
      logger.info({ status: newStatus }, 'WhatsApp socket status updated');
      logRepo.create('socket_status_change', { status: newStatus, phone: this.phone });
      this.notifySubscribers();
    }
  }

  public async start(): Promise<void> {
    if (this.sock) {
      logger.info('WhatsApp socket already initialized');
      return;
    }

    this.isExplicitlyStopped = false;
    this.updateStatus('CONNECTING');

    try {
      const { state, saveCreds } = await useMultiFileAuthState(config.baileysAuthDir);
      const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307] as [number, number, number] }));

      this.sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }) as any,
        browser: Browsers.macOS('Desktop'),
        syncFullHistory: false,
        generateHighQualityLinkPreview: false,
        markOnlineOnConnect: false,
      });

      // Handle credentials updates
      this.sock.ev.on('creds.update', saveCreds);

      // Handle connection updates (QR code, open, close)
      this.sock.ev.on('connection.update', async (update: any) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            this.qrCodeDataUrl = await QRCode.toDataURL(qr, {
              margin: 2,
              width: 320,
              color: { dark: '#000000', light: '#ffffff' },
            });
            this.qrExpiresAt = new Date(Date.now() + 45000).toISOString();
            this.updateStatus('SCAN_QR');
            logRepo.create('socket_qr_generated', { qrExpiresAt: this.qrExpiresAt });
            this.notifySubscribers();
          } catch (qrErr) {
            logger.error({ qrErr }, 'Failed to generate QR code data URL');
          }
        }

        if (connection === 'open') {
          this.reconnectAttempts = 0;
          this.qrCodeDataUrl = null;
          this.qrExpiresAt = null;

          const user = this.sock.user;
          this.jid = user?.id || null;
          this.phone = user?.id ? normalizePhoneNumber(user.id) : null;
          this.pushName = user?.name || null;
          this.lastConnectedAt = new Date().toISOString();

          this.updateStatus('CONNECTED');
          logger.info({ phone: this.phone, name: this.pushName }, 'WhatsApp socket connection opened');
        }

        if (connection === 'close') {
          const error = lastDisconnect?.error as Boom | undefined;
          const statusCode = error?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut && !this.isExplicitlyStopped;

          logger.warn({ statusCode, error: error?.message, shouldReconnect }, 'WhatsApp socket connection closed');

          this.sock = null;

          if (statusCode === DisconnectReason.loggedOut) {
            this.updateStatus('LOGGED_OUT');
            this.phone = null;
            this.pushName = null;
            this.jid = null;
            this.qrCodeDataUrl = null;
            // Clean auth state files
            try {
              if (fs.existsSync(config.baileysAuthDir)) {
                fs.rmSync(config.baileysAuthDir, { recursive: true, force: true });
                fs.mkdirSync(config.baileysAuthDir, { recursive: true });
              }
            } catch (rmErr) {
              logger.error({ rmErr }, 'Failed to clean auth state directory');
            }
          } else {
            this.updateStatus('DISCONNECTED');
            if (shouldReconnect) {
              this.scheduleReconnect();
            }
          }
        }
      });

      // Handle inbound messages
      this.sock.ev.on('messages.upsert', async (m: any) => {
        if (m.type !== 'notify') return;

        for (const msg of m.messages) {
          // Ignore messages sent by ourselves
          if (msg.key.fromMe) continue;

          const remoteJid = msg.key.remoteJid;
          if (!remoteJid) continue;

          // Extract message text from various Baileys content structures
          const body =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            msg.message?.videoMessage?.caption ||
            msg.message?.templateButtonReplyMessage?.selectedId ||
            msg.message?.buttonsResponseMessage?.selectedButtonId ||
            '';

          if (!body || typeof body !== 'string') continue;

          const messageId = msg.key.id || `msg_${Date.now()}`;

          logRepo.create('message_received', {
            from: remoteJid,
            bodySnippet: body.substring(0, 100),
            messageId,
          });

          // Process and match
          processInboundMessage(this.sock, remoteJid, body, messageId).catch(err => {
            logger.error({ err, remoteJid }, 'Error handling inbound message in background');
          });
        }
      });
    } catch (err: any) {
      logger.error({ err: err.message }, 'Failed to initialize Baileys socket');
      this.updateStatus('DISCONNECTED');
      if (!this.isExplicitlyStopped) {
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.reconnectAttempts++;
    // Exponential backoff capped at 30 seconds: 2s, 4s, 8s, 16s, 30s
    const delay = Math.min(30000, Math.pow(2, Math.min(this.reconnectAttempts, 5)) * 1000);
    logger.info({ attempt: this.reconnectAttempts, delayMs: delay }, 'Scheduling WhatsApp socket reconnection');

    this.reconnectTimer = setTimeout(() => {
      this.start();
    }, delay);
  }

  public async stop(): Promise<void> {
    this.isExplicitlyStopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.sock) {
      try {
        await this.sock.end(undefined);
      } catch (err) {
        logger.warn({ err }, 'Error ending socket');
      }
      this.sock = null;
    }

    this.updateStatus('DISCONNECTED');
  }

  public async reconnect(): Promise<void> {
    await this.stop();
    this.reconnectAttempts = 0;
    await this.start();
  }

  public async logout(): Promise<void> {
    this.isExplicitlyStopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.sock) {
      try {
        await this.sock.logout();
      } catch (err) {
        logger.warn({ err }, 'Error logging out socket');
      }
      this.sock = null;
    }

    this.phone = null;
    this.pushName = null;
    this.jid = null;
    this.qrCodeDataUrl = null;
    this.qrExpiresAt = null;

    try {
      if (fs.existsSync(config.baileysAuthDir)) {
        fs.rmSync(config.baileysAuthDir, { recursive: true, force: true });
        fs.mkdirSync(config.baileysAuthDir, { recursive: true });
      }
    } catch (rmErr) {
      logger.error({ rmErr }, 'Failed to clean auth state directory');
    }

    this.updateStatus('LOGGED_OUT');
  }

  public getSocket(): any {
    return this.sock;
  }
}

export const socketManager = new WhatsAppSocketManager();
