import { SocketStatus, WhatsAppDeviceInfo } from '../../shared/types.js';

export interface WhatsAppEventHandler {
  onStatusChange?: (deviceInfo: WhatsAppDeviceInfo) => void;
  onQRCode?: (qrDataUrl: string) => void;
  onMessageReceived?: (from: string, body: string, messageId: string) => void;
}
