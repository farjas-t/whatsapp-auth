import React, { useState } from 'react';
import {
  X,
  FlaskConical,
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Smartphone,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { Project, CreateSessionResponse } from '../../shared/types.js';
import { api } from '../api/client.js';

interface SimulatorModalProps {
  isOpen: boolean;
  projects: Project[];
  onClose: () => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const SimulatorModal: React.FC<SimulatorModalProps> = ({
  isOpen,
  projects,
  onClose,
  onToast,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [createdSession, setCreatedSession] = useState<CreateSessionResponse | null>(null);
  const [simPhoneNumber, setSimPhoneNumber] = useState('15552345678');
  const [simMessage, setSimMessage] = useState('');
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingSim, setLoadingSim] = useState(false);
  const [simResult, setSimResult] = useState<any | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCreateTestSession = async () => {
    const project = projects.find(p => p.id === (selectedProjectId || projects[0]?.id));
    if (!project) {
      onToast('error', 'Please select a project first');
      return;
    }

    try {
      setLoadingCreate(true);
      setSimResult(null);

      // Get or create temporary test key for project
      const keysRes = await api.getProjectKeys(project.id);
      let key = keysRes.keys[0];
      let plaintextKey = '';

      if (!key) {
        const newKeyRes = await api.createApiKey(project.id, 'Simulator Temp Key');
        plaintextKey = newKeyRes.plaintextKey;
      } else {
        // Create an active key if none exists
        const newKeyRes = await api.createApiKey(project.id, 'Simulator Active Key');
        plaintextKey = newKeyRes.plaintextKey;
      }

      // Call public endpoint
      const res = await fetch('/api/v1/sessions/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${plaintextKey}`,
        },
        body: JSON.stringify({
          ttl: 300,
          metadata: { testMode: true, createdVia: 'Admin Simulator' },
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to create session');
      }

      const session: CreateSessionResponse = await res.json();
      setCreatedSession(session);
      setSimMessage(`Hello! Here is my verification code: ${session.code}. Thanks!`);
      onToast('success', 'Test Session Created', `Generated verification code ${session.code}`);
    } catch (err: any) {
      onToast('error', 'Session Creation Failed', err.message);
    } finally {
      setLoadingCreate(false);
    }
  };

  const handleSimulateInbound = async () => {
    if (!simMessage.trim()) {
      onToast('error', 'Please enter a message text');
      return;
    }

    try {
      setLoadingSim(true);
      const res = await api.simulateInbound(simPhoneNumber, simMessage);
      setSimResult(res);

      if (res.matched) {
        onToast('success', 'Verification Succeeded!', `Matched code for phone +${res.senderPhone}`);
      } else {
        onToast('error', 'No Match', res.reason || 'Verification code not found or expired');
      }
    } catch (err: any) {
      onToast('error', 'Simulation Failed', err.message);
    } finally {
      setLoadingSim(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Inbound Verification Simulator</h3>
              <p className="text-xs text-gray-400">
                Test the end-to-end verification and regex matching engine in your browser
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Step 1: Create Session */}
          <div className="p-4 bg-gray-950 rounded-2xl border border-gray-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-[10px] font-bold">1</span>
                Create Verification Session
              </span>
              {projects.length > 1 && (
                <select
                  value={selectedProjectId}
                  onChange={e => setSelectedProjectId(e.target.value)}
                  className="bg-gray-900 border border-gray-800 rounded-xl px-2.5 py-1 text-xs text-white"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.codePrefix}-)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-gray-400">
                {createdSession ? (
                  <div className="flex items-center gap-2">
                    <span>Generated Code:</span>
                    <strong className="font-mono text-brand-400 text-sm px-2 py-0.5 bg-brand-500/10 rounded border border-brand-500/20">
                      {createdSession.code}
                    </strong>
                  </div>
                ) : (
                  <span>Click "Generate Token" to create a pending session token.</span>
                )}
              </div>

              <button
                type="button"
                onClick={handleCreateTestSession}
                disabled={loadingCreate || projects.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white transition disabled:opacity-50 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loadingCreate ? 'Creating...' : createdSession ? 'Generate Another' : 'Generate Token'}
              </button>
            </div>
          </div>

          {/* Step 2: Simulate Inbound Message */}
          <div className="p-4 bg-gray-950 rounded-2xl border border-gray-800 space-y-3">
            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-[10px] font-bold">2</span>
              Simulate Inbound WhatsApp Message
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                  Sender Phone Number
                </label>
                <input
                  type="text"
                  value={simPhoneNumber}
                  onChange={e => setSimPhoneNumber(e.target.value)}
                  placeholder="15551234567"
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                  Message Body (Fuzzy / Conversational Text)
                </label>
                <input
                  type="text"
                  value={simMessage}
                  onChange={e => setSimMessage(e.target.value)}
                  placeholder="Hey, my auth code is AUTH-ABC123"
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSimulateInbound}
                disabled={loadingSim || !simMessage.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-gray-950 transition disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {loadingSim ? 'Processing Match...' : 'Simulate Send & Verify'}
              </button>
            </div>
          </div>

          {/* Simulation Output Result */}
          {simResult && (
            <div className={`p-4 rounded-2xl border ${
              simResult.matched
                ? 'bg-emerald-950/40 border-emerald-500/30'
                : 'bg-rose-950/40 border-rose-500/30'
            }`}>
              <div className="flex items-center gap-2 font-bold text-sm text-white mb-2">
                {simResult.matched ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>Inbound Verification Successful!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5 text-rose-400" />
                    <span>No Matching Active Session Found</span>
                  </>
                )}
              </div>

              <div className="bg-gray-950/80 rounded-xl p-3 text-xs font-mono text-gray-300 overflow-x-auto">
                <pre>{JSON.stringify(simResult, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
