import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Key,
  Globe,
  MessageSquare,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronRight,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
} from 'lucide-react';
import { Project, ApiKey } from '../../shared/types.js';
import { api } from '../api/client.js';

interface ProjectsManagerProps {
  projects: Project[];
  onRefresh: () => void;
  onOpenCreateProject: () => void;
  onOpenEditProject: (project: Project) => void;
  onOpenCreateKey: (project: Project) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const ProjectsManager: React.FC<ProjectsManagerProps> = ({
  projects,
  onRefresh,
  onOpenCreateProject,
  onOpenEditProject,
  onOpenCreateKey,
  onToast,
}) => {
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [projectKeys, setProjectKeys] = useState<Record<string, ApiKey[]>>({});
  const [loadingKeys, setLoadingKeys] = useState<Record<string, boolean>>({});
  const [testingWebhook, setTestingWebhook] = useState<string | null>(null);

  const toggleExpand = async (projectId: string) => {
    const isExpanded = !expandedProjects[projectId];
    setExpandedProjects(prev => ({ ...prev, [projectId]: isExpanded }));

    if (isExpanded && !projectKeys[projectId]) {
      try {
        setLoadingKeys(prev => ({ ...prev, [projectId]: true }));
        const res = await api.getProjectKeys(projectId);
        setProjectKeys(prev => ({ ...prev, [projectId]: res.keys }));
      } catch (err: any) {
        onToast('error', 'Failed to load API keys', err.message);
      } finally {
        setLoadingKeys(prev => ({ ...prev, [projectId]: false }));
      }
    }
  };

  const handleRevokeKey = async (keyId: string, projectId: string) => {
    if (!window.confirm('Are you sure you want to revoke this API key? Applications using this key will immediately lose access.')) {
      return;
    }

    try {
      await api.revokeApiKey(keyId);
      onToast('success', 'API Key Revoked', 'The key has been revoked successfully.');
      const res = await api.getProjectKeys(projectId);
      setProjectKeys(prev => ({ ...prev, [projectId]: res.keys }));
    } catch (err: any) {
      onToast('error', 'Failed to revoke key', err.message);
    }
  };

  const handleDeleteProject = async (projectId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete project "${name}"? All associated API keys and sessions will be deleted.`)) {
      return;
    }

    try {
      await api.deleteProject(projectId);
      onToast('success', 'Project Deleted', `Project ${name} was deleted.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', 'Failed to delete project', err.message);
    }
  };

  const handleTestWebhook = async (projectId: string) => {
    try {
      setTestingWebhook(projectId);
      const res = await api.testWebhook(projectId);
      if (res.success) {
        onToast('success', 'Webhook Test Succeeded', 'Target endpoint returned 2xx response.');
      } else {
        onToast('error', 'Webhook Test Failed', res.message);
      }
    } catch (err: any) {
      onToast('error', 'Webhook Test Failed', err.message);
    } finally {
      setTestingWebhook(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-brand-400" />
            Tenant Projects & API Keys
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Configure independent client applications, custom code prefixes, auto-replies, and access keys.
          </p>
        </div>

        <button
          onClick={onOpenCreateProject}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-gray-950 transition self-start sm:self-auto shadow-lg shadow-brand-500/20"
        >
          <Plus className="w-4 h-4" />
          Create Tenant Project
        </button>
      </div>

      {/* Projects List */}
      {projects.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center">
          <Layers className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No Tenant Projects Yet</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto mt-1 mb-5">
            Create your first tenant project to generate API keys and configure custom WhatsApp verification prefixes.
          </p>
          <button
            onClick={onOpenCreateProject}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-gray-950 transition"
          >
            <Plus className="w-4 h-4" />
            Create First Project
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map(project => {
            const isExpanded = Boolean(expandedProjects[project.id]);
            const keys = projectKeys[project.id] || [];
            const isLoading = Boolean(loadingKeys[project.id]);

            return (
              <div
                key={project.id}
                className="glass-panel rounded-2xl overflow-hidden border border-gray-800 hover:border-gray-700 transition"
              >
                {/* Project Main Header Row */}
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => toggleExpand(project.id)}
                      className="p-1 rounded-lg text-gray-400 hover:text-white bg-gray-900 border border-gray-800 mt-0.5 transition"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-white">{project.name}</h3>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-brand-500/10 text-brand-400 border border-brand-500/20">
                          {project.codePrefix}-XXXXXX
                        </span>
                        <span className="text-[11px] text-gray-400 bg-gray-800 px-2 py-0.5 rounded-md">
                          TTL: {Math.round(project.sessionTtlSeconds / 60)}m
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-400">
                        <span className="flex items-center gap-1 font-mono text-[11px] text-gray-500">
                          ID: {project.id}
                        </span>

                        {project.autoReplyEnabled ? (
                          <span className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Auto-Reply ON
                          </span>
                        ) : (
                          <span className="text-gray-500">Auto-Reply OFF</span>
                        )}

                        {project.webhookUrl ? (
                          <span className="flex items-center gap-1 text-blue-400">
                            <Globe className="w-3 h-3" /> Webhook configured
                          </span>
                        ) : (
                          <span className="text-gray-500">No Webhook</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
                    {project.webhookUrl && (
                      <button
                        onClick={() => handleTestWebhook(project.id)}
                        disabled={testingWebhook === project.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 transition disabled:opacity-50"
                        title="Send test webhook ping"
                      >
                        <Send className={`w-3.5 h-3.5 ${testingWebhook === project.id ? 'animate-spin' : ''}`} />
                        {testingWebhook === project.id ? 'Testing...' : 'Test Webhook'}
                      </button>
                    )}

                    <button
                      onClick={() => onOpenCreateKey(project)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 border border-brand-500/30 transition"
                    >
                      <Key className="w-3.5 h-3.5" />
                      New API Key
                    </button>

                    <button
                      onClick={() => onOpenEditProject(project)}
                      className="p-1.5 rounded-xl text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 transition"
                      title="Edit project"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleDeleteProject(project.id, project.name)}
                      className="p-1.5 rounded-xl text-gray-400 hover:text-rose-400 bg-gray-800 hover:bg-rose-500/10 transition"
                      title="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded API Keys Panel */}
                {isExpanded && (
                  <div className="bg-gray-950/80 border-t border-gray-800/80 p-4 sm:p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-brand-400" />
                        Active API Keys
                      </h4>
                      <button
                        onClick={() => onOpenCreateKey(project)}
                        className="text-xs text-brand-400 hover:text-brand-300 font-semibold"
                      >
                        + Add Key
                      </button>
                    </div>

                    {isLoading ? (
                      <div className="text-xs text-gray-500 py-3 text-center">Loading keys...</div>
                    ) : keys.length === 0 ? (
                      <div className="text-xs text-gray-500 py-3 text-center bg-gray-900/50 rounded-xl border border-gray-800/50">
                        No active API keys. Click "+ Add Key" to generate a key for your client application.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {keys.map(key => (
                          <div
                            key={key.id}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border text-xs gap-3 ${
                              key.revokedAt
                                ? 'bg-rose-950/20 border-rose-900/30 text-gray-500'
                                : 'bg-gray-900/60 border-gray-800 text-gray-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Shield className={`w-4 h-4 shrink-0 ${key.revokedAt ? 'text-gray-600' : 'text-brand-400'}`} />
                              <div>
                                <div className="font-semibold text-white flex items-center gap-2">
                                  {key.name}
                                  {key.revokedAt && (
                                    <span className="text-[10px] bg-rose-500/20 text-rose-300 px-1.5 py-0.2 rounded">
                                      Revoked
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-gray-400 text-[11px] mt-0.5">
                                  {key.keyPrefix}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 text-[11px] text-gray-500">
                              <span>
                                Created: {new Date(key.createdAt).toLocaleDateString()}
                              </span>
                              {key.lastUsedAt && (
                                <span>
                                  Last used: {new Date(key.lastUsedAt).toLocaleDateString()}
                                </span>
                              )}

                              {!key.revokedAt && (
                                <button
                                  onClick={() => handleRevokeKey(key.id, project.id)}
                                  className="text-rose-400 hover:text-rose-300 font-semibold px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 transition"
                                >
                                  Revoke
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
