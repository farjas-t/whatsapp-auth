import React, { useState } from 'react';
import {
  FileText,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Globe,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ActivityLog } from '../../shared/types.js';

interface LiveActivityLogsProps {
  logs: (ActivityLog & { projectName?: string })[];
  totalLogs: number;
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedEventType: string;
  setSelectedEventType: (type: string) => void;
  onRefresh: () => void;
}

export const LiveActivityLogs: React.FC<LiveActivityLogsProps> = ({
  logs,
  totalLogs,
  loading,
  searchQuery,
  setSearchQuery,
  selectedEventType,
  setSelectedEventType,
  onRefresh,
}) => {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const getEventBadge = (type: string) => {
    switch (type) {
      case 'code_matched':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Code Matched
          </span>
        );
      case 'session_created':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <Clock className="w-3 h-3" /> Session Created
          </span>
        );
      case 'message_received':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-500/10 text-brand-400 border border-brand-500/30">
            <MessageSquare className="w-3 h-3" /> Inbound Msg
          </span>
        );
      case 'webhook_dispatched':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/30">
            <Globe className="w-3 h-3" /> Webhook Sent
          </span>
        );
      case 'webhook_failed':
      case 'code_invalid':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <AlertCircle className="w-3 h-3" /> {type.replace('_', ' ')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-800 text-gray-300 border border-gray-700">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Controls */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search logs by phone, code, IP, or payload..."
            className="w-full bg-gray-950 border border-gray-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-500 transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={selectedEventType}
              onChange={e => setSelectedEventType(e.target.value)}
              className="bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-brand-500 transition"
            >
              <option value="">All Event Types</option>
              <option value="code_matched">Code Matched</option>
              <option value="session_created">Session Created</option>
              <option value="message_received">Message Received</option>
              <option value="webhook_dispatched">Webhook Dispatched</option>
              <option value="webhook_failed">Webhook Failed</option>
              <option value="code_invalid">Code Invalid</option>
              <option value="socket_status_change">Socket Status</option>
            </select>
          </div>

          <span className="text-xs text-gray-500 whitespace-nowrap">
            {totalLogs} total events
          </span>
        </div>
      </div>

      {/* Logs Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-gray-500">Loading activity logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold">No activity logs found</p>
            <p className="text-xs text-gray-500 mt-0.5">Events and verification attempts will appear here in real time.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800/60 text-xs">
            {logs.map(log => {
              const isExpanded = expandedLogId === log.id;
              const timestamp = new Date(log.createdAt).toLocaleTimeString();
              const date = new Date(log.createdAt).toLocaleDateString();

              return (
                <div key={log.id} className="p-4 hover:bg-gray-800/30 transition">
                  <div
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer select-none"
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                  >
                    <div className="flex items-center gap-3">
                      {getEventBadge(log.eventType)}

                      {log.projectName && (
                        <span className="font-semibold text-white bg-gray-900 px-2 py-0.5 rounded border border-gray-800">
                          {log.projectName}
                        </span>
                      )}

                      <div className="text-gray-300 font-mono text-[11px] truncate max-w-md">
                        {log.eventType === 'code_matched' && (
                          <span>
                            Verified: <strong className="text-emerald-400">+{log.payload.phone as string}</strong> with code <strong className="text-brand-400">{log.payload.code as string}</strong>
                          </span>
                        )}
                        {log.eventType === 'session_created' && (
                          <span>
                            Created code <strong className="text-brand-400">{log.payload.code as string}</strong> (TTL: {log.payload.ttlSeconds as number}s)
                          </span>
                        )}
                        {log.eventType === 'message_received' && (
                          <span>
                            Inbound: "{log.payload.bodySnippet as string || 'Message'}"
                          </span>
                        )}
                        {log.eventType === 'webhook_dispatched' && (
                          <span className="text-purple-300">
                            Sent to {log.payload.url as string}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-gray-500 text-[11px] shrink-0 self-end sm:self-auto">
                      <span>{date} {timestamp}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  {/* Expanded JSON Details */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-gray-800/80">
                      <div className="bg-gray-950 rounded-xl p-3 border border-gray-800 text-[11px] font-mono text-gray-300 overflow-x-auto">
                        <pre>{JSON.stringify(log.payload, null, 2)}</pre>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1.5 px-1">
                        <span>Event ID: {log.id}</span>
                        {log.ipAddress && <span>IP: {log.ipAddress}</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
