import React from 'react';
import {
  MessageSquare,
  Shield,
  Activity,
  LogOut,
  RefreshCw,
  Cpu,
  BookOpen,
  Sliders,
  FileText,
  FlaskConical,
} from 'lucide-react';
import { WhatsAppDeviceInfo } from '../../shared/types.js';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  deviceInfo: WhatsAppDeviceInfo | null;
  sseConnected: boolean;
  onLogout: () => void;
  onRefresh: () => void;
  onOpenSimulator: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  deviceInfo,
  sseConnected,
  onLogout,
  onRefresh,
  onOpenSimulator,
}) => {
  const getStatusBadge = () => {
    if (!deviceInfo) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-800 text-gray-400 border border-gray-700">
          <span className="w-2 h-2 rounded-full bg-gray-500 animate-pulse"></span>
          Initializing...
        </span>
      );
    }

    switch (deviceInfo.status) {
      case 'CONNECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            WhatsApp Connected ({deviceInfo.phone || 'Ready'})
          </span>
        );
      case 'SCAN_QR':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            Scan QR Code
          </span>
        );
      case 'CONNECTING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
            Connecting...
          </span>
        );
      case 'LOGGED_OUT':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <span className="w-2 h-2 rounded-full bg-rose-400"></span>
            Logged Out
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-800 text-gray-400 border border-gray-700">
            <span className="w-2 h-2 rounded-full bg-gray-500"></span>
            Disconnected
          </span>
        );
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0B0F19]/90 backdrop-blur-md border-b border-gray-800 px-4 lg:px-8 py-3.5">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Brand & Status */}
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-brand-500/20 text-white">
            <MessageSquare className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base tracking-tight text-white">WhatsApp Auth Microservice</h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/30">
                v1.0
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              {getStatusBadge()}
              {sseConnected && (
                <span className="text-[11px] text-gray-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> SSE Live
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center bg-gray-900/90 p-1 rounded-xl border border-gray-800 self-start md:self-auto overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'overview'
                ? 'bg-brand-500/20 text-brand-400 shadow-sm border border-brand-500/30'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Overview
          </button>
          <button
            onClick={() => setActiveTab('projects')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'projects'
                ? 'bg-brand-500/20 text-brand-400 shadow-sm border border-brand-500/30'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Projects & Keys
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'logs'
                ? 'bg-brand-500/20 text-brand-400 shadow-sm border border-brand-500/30'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Activity Logs
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'docs'
                ? 'bg-brand-500/20 text-brand-400 shadow-sm border border-brand-500/30'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            API & Docs
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSimulator}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 transition"
            title="Open Simulator to test token verification without real phone"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Simulator
          </button>

          <button
            onClick={onRefresh}
            className="p-2 rounded-lg text-gray-400 hover:text-white bg-gray-900 border border-gray-800 hover:border-gray-700 transition"
            title="Refresh data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-400 hover:text-rose-400 bg-gray-900 border border-gray-800 hover:border-rose-500/30 transition"
            title="Log out of Admin Dashboard"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
};
