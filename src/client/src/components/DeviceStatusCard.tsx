import React, { useState } from 'react';
import {
  QrCode,
  Smartphone,
  CheckCircle2,
  RefreshCw,
  LogOut,
  AlertTriangle,
  Wifi,
  WifiOff,
  Copy,
  Check,
} from 'lucide-react';
import { WhatsAppDeviceInfo } from '../../shared/types.js';
import { api } from '../api/client.js';

interface DeviceStatusCardProps {
  deviceInfo: WhatsAppDeviceInfo | null;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const DeviceStatusCard: React.FC<DeviceStatusCardProps> = ({
  deviceInfo,
  onRefresh,
  onToast,
}) => {
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleReconnect = async () => {
    try {
      setLoadingAction('reconnect');
      await api.reconnectSocket();
      onToast('info', 'Reconnection Triggered', 'Attempting to establish WhatsApp socket session...');
      onRefresh();
    } catch (err: any) {
      onToast('error', 'Reconnection Failed', err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to disconnect and clear the WhatsApp session? You will need to scan the QR code again.')) {
      return;
    }

    try {
      setLoadingAction('logout');
      await api.logoutSocket();
      onToast('success', 'Logged Out', 'WhatsApp session disconnected and credentials cleared.');
      onRefresh();
    } catch (err: any) {
      onToast('error', 'Logout Failed', err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCopyPhone = () => {
    if (deviceInfo?.phone) {
      navigator.clipboard.writeText(deviceInfo.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isConnected = deviceInfo?.status === 'CONNECTED';
  const isScanQr = deviceInfo?.status === 'SCAN_QR';
  const isConnecting = deviceInfo?.status === 'CONNECTING';

  return (
    <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
      {/* Decorative gradient glow */}
      <div
        className={`absolute -right-20 -top-20 w-60 h-60 rounded-full blur-3xl pointer-events-none opacity-20 ${
          isConnected ? 'bg-emerald-500' : isScanQr ? 'bg-amber-500' : 'bg-blue-500'
        }`}
      />

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 relative z-10">
        {/* Left Info */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs uppercase tracking-wider font-bold text-gray-400">
              WhatsApp Engine Status
            </span>
            {isConnected ? (
              <span className="flex items-center gap-1 text-xs text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <Wifi className="w-3 h-3" /> Online & Listening
              </span>
            ) : isScanQr ? (
              <span className="flex items-center gap-1 text-xs text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 animate-pulse">
                <QrCode className="w-3 h-3" /> Ready to Pair
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-gray-400 font-semibold bg-gray-800 px-2 py-0.5 rounded-full border border-gray-700">
                <WifiOff className="w-3 h-3" /> {deviceInfo?.status || 'Offline'}
              </span>
            )}
          </div>

          <h2 className="text-2xl font-bold text-white tracking-tight">
            {isConnected
              ? `Paired Device: +${deviceInfo?.phone || 'Connected'}`
              : isScanQr
              ? 'Pair WhatsApp with QR Code'
              : 'WhatsApp Socket Disconnected'}
          </h2>

          <p className="text-sm text-gray-400 mt-1 max-w-xl">
            {isConnected
              ? 'Inbound verification engine is actively listening for incoming codes. All incoming WhatsApp verification messages are processed instantly.'
              : isScanQr
              ? 'Open WhatsApp on your phone > Settings > Linked Devices > Link a Device, and scan the QR code below.'
              : 'The WhatsApp socket is currently disconnected. Click Reconnect to initialize the socket and pair your device.'}
          </p>

          {/* Details Bar */}
          {isConnected && (
            <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-gray-800 text-xs text-gray-300">
              <div className="flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-brand-400" />
                <span>Phone: <strong className="text-white">+{deviceInfo?.phone}</strong></span>
                <button
                  onClick={handleCopyPhone}
                  className="p-1 text-gray-400 hover:text-white transition"
                  title="Copy Phone Number"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {deviceInfo?.pushName && (
                <div className="flex items-center gap-1.5">
                  <span className="text-gray-500">•</span>
                  <span>Name: <strong className="text-white">{deviceInfo.pushName}</strong></span>
                </div>
              )}

              {deviceInfo?.lastConnectedAt && (
                <div className="flex items-center gap-1.5">
                  <span className="text-gray-500">•</span>
                  <span>Connected: <span className="text-gray-400">{new Date(deviceInfo.lastConnectedAt).toLocaleTimeString()}</span></span>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3 mt-5">
            <button
              onClick={handleReconnect}
              disabled={loadingAction === 'reconnect'}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAction === 'reconnect' ? 'animate-spin' : ''}`} />
              {loadingAction === 'reconnect' ? 'Reconnecting...' : 'Reconnect Socket'}
            </button>

            {isConnected && (
              <button
                onClick={handleLogout}
                disabled={loadingAction === 'logout'}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                {loadingAction === 'logout' ? 'Logging out...' : 'Disconnect Device'}
              </button>
            )}
          </div>
        </div>

        {/* Right QR Display */}
        {isScanQr && deviceInfo?.qrCodeDataUrl && (
          <div className="flex flex-col items-center bg-white p-4 rounded-2xl shadow-2xl border-4 border-amber-500/40 shrink-0 self-center">
            <img
              src={deviceInfo.qrCodeDataUrl}
              alt="Scan WhatsApp QR Code"
              className="w-48 h-48 rounded-lg"
            />
            <span className="text-[11px] font-semibold text-gray-800 mt-2 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Live QR (Auto-refreshes)
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
