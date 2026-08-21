import React from 'react';
import {
  CheckCircle2,
  Clock,
  Zap,
  TrendingUp,
  Layers,
  Key,
} from 'lucide-react';
import { SystemStats } from '../../shared/types.js';

interface StatsOverviewProps {
  stats: SystemStats | null;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Verified */}
      <div className="glass-panel p-5 rounded-2xl relative overflow-hidden group hover:border-emerald-500/30 transition">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Verified Sessions
          </span>
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-3xl font-extrabold text-white tracking-tight">
            {stats?.verifiedSessions.toLocaleString() || 0}
          </div>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-1">
            <span>Out of {stats?.totalSessions.toLocaleString() || 0} total sessions</span>
          </div>
        </div>
      </div>

      {/* Success Rate */}
      <div className="glass-panel p-5 rounded-2xl relative overflow-hidden group hover:border-brand-500/30 transition">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Success Rate
          </span>
          <div className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-3xl font-extrabold text-brand-400 tracking-tight">
            {stats ? `${stats.successRate}%` : '0%'}
          </div>
          <div className="text-xs text-gray-400 mt-1">
            <span>Inbound match conversion</span>
          </div>
        </div>
      </div>

      {/* Active Pending */}
      <div className="glass-panel p-5 rounded-2xl relative overflow-hidden group hover:border-amber-500/30 transition">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Active Pending
          </span>
          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-3xl font-extrabold text-amber-400 tracking-tight">
            {stats?.pendingSessions.toLocaleString() || 0}
          </div>
          <div className="text-xs text-gray-400 mt-1">
            <span>Awaiting user WhatsApp message</span>
          </div>
        </div>
      </div>

      {/* Turnaround Time */}
      <div className="glass-panel p-5 rounded-2xl relative overflow-hidden group hover:border-purple-500/30 transition">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Avg Turnaround
          </span>
          <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Zap className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-3xl font-extrabold text-white tracking-tight">
            {stats?.averageTurnaroundSeconds ? `${stats.averageTurnaroundSeconds}s` : '0.0s'}
          </div>
          <div className="text-xs text-gray-400 mt-1">
            <span>Token generation to verification</span>
          </div>
        </div>
      </div>
    </div>
  );
};
