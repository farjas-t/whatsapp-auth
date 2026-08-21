import React, { useState } from 'react';
import { X, Key, Copy, Check, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Project } from '../../shared/types.js';

interface ApiKeyModalProps {
  isOpen: boolean;
  project: Project | null;
  createdKey: { plaintextKey: string; name: string } | null;
  onClose: () => void;
  onCreate: (projectId: string, name: string) => Promise<void>;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  isOpen,
  project,
  createdKey,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !project) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Key name is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onCreate(project.id, name.trim());
      setName('');
    } catch (err: any) {
      setError(err.message || 'Failed to create API key');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (createdKey?.plaintextKey) {
      navigator.clipboard.writeText(createdKey.plaintextKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                {createdKey ? 'API Key Created' : `New API Key for ${project.name}`}
              </h3>
              <p className="text-xs text-gray-400">
                {createdKey ? 'Save this key securely' : 'Scoped access key for this project'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Key Reveal Screen */}
        {createdKey ? (
          <div className="mt-5 space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-amber-200 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Copy this secret key now.</strong> For security reasons, we do not store the plaintext key and you will not be able to view it again!
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                API Key ({createdKey.name})
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-gray-950 border border-brand-500/50 rounded-xl px-3 py-2.5 text-xs text-brand-300 font-mono select-all overflow-x-auto">
                  {createdKey.plaintextKey}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition shrink-0 ${
                    copied
                      ? 'bg-emerald-500 text-gray-950'
                      : 'bg-brand-500 hover:bg-brand-600 text-gray-950'
                  }`}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied!' : 'Copy Key'}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-800 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-white transition"
              >
                I have saved my key
              </button>
            </div>
          </div>
        ) : (
          /* Key Creation Form */
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Key Label / Description *
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Production Backend Service"
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 transition"
                required
                autoFocus
              />
              <span className="text-[10px] text-gray-500 mt-1 block">
                A descriptive name to identify which service or environment is using this key.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white bg-gray-800 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-gray-950 font-bold transition disabled:opacity-50"
              >
                {loading ? 'Generating...' : 'Generate API Key'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
