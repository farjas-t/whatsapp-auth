import React, { useState, useEffect } from 'react';
import { X, Layers, Shield, MessageSquare, Globe, Key } from 'lucide-react';
import { Project } from '../../shared/types.js';

interface ProjectModalProps {
  isOpen: boolean;
  project: Project | null; // null for Create mode
  onClose: () => void;
  onSave: (data: Partial<Project>) => Promise<void>;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  project,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [codePrefix, setCodePrefix] = useState('AUTH');
  const [codeLength, setCodeLength] = useState(6);
  const [sessionTtlSeconds, setSessionTtlSeconds] = useState(300);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);
  const [autoReplyTemplate, setAutoReplyTemplate] = useState('✅ *Verification Successful!* You may now return to your app.');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (project) {
      setName(project.name);
      setSlug(project.slug);
      setCodePrefix(project.codePrefix);
      setCodeLength(project.codeLength);
      setSessionTtlSeconds(project.sessionTtlSeconds);
      setAutoReplyEnabled(project.autoReplyEnabled);
      setAutoReplyTemplate(project.autoReplyTemplate);
      setWebhookUrl(project.webhookUrl || '');
      setWebhookSecret(project.webhookSecret || '');
    } else {
      setName('');
      setSlug('');
      setCodePrefix('AUTH');
      setCodeLength(6);
      setSessionTtlSeconds(300);
      setAutoReplyEnabled(true);
      setAutoReplyTemplate('✅ *Verification Successful!* You may now return to your app.');
      setWebhookUrl('');
      setWebhookSecret('');
    }
    setError('');
  }, [project, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }
    if (!codePrefix.trim()) {
      setError('Code prefix is required (e.g. AUTH)');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onSave({
        name: name.trim(),
        slug: slug.trim() || undefined,
        codePrefix: codePrefix.trim().toUpperCase(),
        codeLength,
        sessionTtlSeconds,
        autoReplyEnabled,
        autoReplyTemplate,
        webhookUrl: webhookUrl.trim() || null,
        webhookSecret: webhookSecret.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                {project ? 'Edit Tenant Project' : 'Create New Tenant Project'}
              </h3>
              <p className="text-xs text-gray-400">
                Configure verification prefix, auto-reply, and webhooks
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Name & Slug */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Project Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Mobile App Auth"
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Slug (Optional)
              </label>
              <input
                type="text"
                value={slug}
                onChange={e => setSlug(e.target.value)}
                placeholder="e.g. mobile-app"
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 transition"
              />
            </div>
          </div>

          {/* Prefix & Code Length */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Code Prefix *
              </label>
              <input
                type="text"
                value={codePrefix}
                onChange={e => setCodePrefix(e.target.value.toUpperCase())}
                placeholder="AUTH"
                maxLength={10}
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white uppercase font-mono focus:outline-none focus:border-brand-500 transition"
                required
              />
              <span className="text-[10px] text-gray-500 mt-1 block">
                Generates e.g. <strong className="text-brand-400">{codePrefix || 'AUTH'}-XXXXXX</strong>
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Code Length
              </label>
              <input
                type="number"
                min={4}
                max={12}
                value={codeLength}
                onChange={e => setCodeLength(parseInt(e.target.value, 10))}
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Default TTL (Sec)
              </label>
              <input
                type="number"
                min={30}
                max={86400}
                value={sessionTtlSeconds}
                onChange={e => setSessionTtlSeconds(parseInt(e.target.value, 10))}
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 transition"
              />
              <span className="text-[10px] text-gray-500 mt-1 block">
                {Math.round(sessionTtlSeconds / 60)} minutes
              </span>
            </div>
          </div>

          {/* Auto-Reply Settings */}
          <div className="p-3.5 bg-gray-950/60 rounded-xl border border-gray-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-300 flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-brand-400" />
                Instant WhatsApp Auto-Reply Confirmation
              </label>
              <input
                type="checkbox"
                checked={autoReplyEnabled}
                onChange={e => setAutoReplyEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-brand-500 bg-gray-900 border-gray-700 focus:ring-brand-500 focus:ring-offset-0"
              />
            </div>

            {autoReplyEnabled && (
              <div>
                <textarea
                  value={autoReplyTemplate}
                  onChange={e => setAutoReplyTemplate(e.target.value)}
                  rows={2}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 transition"
                  placeholder="Enter confirmation message template..."
                />
                <span className="text-[10px] text-gray-500 block">
                  Available tags: <code className="text-gray-300">{'{phone}'}</code>, <code className="text-gray-300">{'{code}'}</code>, <code className="text-gray-300">{'{project}'}</code>
                </span>
              </div>
            )}
          </div>

          {/* Webhook Settings */}
          <div className="p-3.5 bg-gray-950/60 rounded-xl border border-gray-800/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              Outbound Webhook (Real-time Push Notifications)
            </div>

            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">
                Webhook URL
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={e => setWebhookUrl(e.target.value)}
                placeholder="https://api.yourdomain.com/webhooks/whatsapp-auth"
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">
                Webhook Secret (for HMAC-SHA256 verification)
              </label>
              <input
                type="text"
                value={webhookSecret}
                onChange={e => setWebhookSecret(e.target.value)}
                placeholder="e.g. whsec_live_abcdef123456"
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-brand-500 transition"
              />
            </div>
          </div>

          {/* Form Actions */}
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
              {loading ? 'Saving...' : project ? 'Update Project' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
