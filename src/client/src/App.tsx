import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  MessageSquare,
  Shield,
  Key,
  Layers,
  Activity,
  LogOut,
  RefreshCw,
  Plus,
  Zap,
} from 'lucide-react';
import { Header } from './components/Header.tsx';
import { DeviceStatusCard } from './components/DeviceStatusCard.tsx';
import { StatsOverview } from './components/StatsOverview.tsx';
import { AnalyticsCharts } from './components/AnalyticsCharts.tsx';
import { ProjectsManager } from './components/ProjectsManager.tsx';
import { ProjectModal } from './components/ProjectModal.tsx';
import { ApiKeyModal } from './components/ApiKeyModal.tsx';
import { LiveActivityLogs } from './components/LiveActivityLogs.tsx';
import { ApiDocsViewer } from './components/ApiDocsViewer.tsx';
import { SimulatorModal } from './components/SimulatorModal.tsx';
import { ToastContainer, ToastMessage } from './components/Toast.tsx';
import { useSSE } from './hooks/useSSE.ts';
import { api } from './api/client.ts';
import {
  Project,
  SystemStats,
  DailyVolumeData,
  ActivityLog,
  WhatsAppDeviceInfo,
} from '../shared/types.ts';

export default function App() {
  const [adminPassword, setAdminPassword] = useState<string | null>(
    localStorage.getItem('admin_password')
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(Boolean(adminPassword));
  const [loginPasswordInput, setLoginPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState('overview');

  // App Data
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [volumeData, setVolumeData] = useState<DailyVolumeData[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [logs, setLogs] = useState<(ActivityLog & { projectName?: string })[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [logsLoading, setLogsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventType, setSelectedEventType] = useState('');

  // Modals & Tools
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [selectedProjectForEdit, setSelectedProjectForEdit] = useState<Project | null>(null);

  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [selectedProjectForKey, setSelectedProjectForKey] = useState<Project | null>(null);
  const [createdKeyResult, setCreatedKeyResult] = useState<{ plaintextKey: string; name: string } | null>(null);

  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: 'success' | 'error' | 'info', title: string, message?: string) => {
      const id = `toast_${Date.now()}_${Math.random()}`;
      setToasts(prev => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 5000);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Real-time SSE Connection for WhatsApp Device Status & QR Codes
  const { deviceInfo, isConnected: sseConnected } = useSSE(isAuthenticated ? adminPassword : null);

  // Data Fetching
  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [statsRes, volumeRes, projectsRes] = await Promise.all([
        api.getStats(),
        api.getVolume(7),
        api.getProjects(),
      ]);

      setStats(statsRes.stats);
      setVolumeData(volumeRes.volume);
      setProjects(projectsRes.projects);
    } catch (err: any) {
      console.error('Error loading dashboard data', err);
    }
  }, [isAuthenticated]);

  const loadLogs = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLogsLoading(true);
      const res = await api.getLogs({
        limit: 50,
        search: searchQuery || undefined,
        eventType: selectedEventType || undefined,
      });
      setLogs(res.logs);
      setTotalLogs(res.total);
    } catch (err: any) {
      console.error('Error loading activity logs', err);
    } finally {
      setLogsLoading(false);
    }
  }, [isAuthenticated, searchQuery, selectedEventType]);

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
      loadLogs();
      const interval = setInterval(loadData, 15000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, loadData, loadLogs]);

  useEffect(() => {
    if (isAuthenticated) {
      loadLogs();
    }
  }, [isAuthenticated, searchQuery, selectedEventType, loadLogs]);

  // Auth Handling
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPasswordInput.trim()) return;

    try {
      setLoginLoading(true);
      setLoginError('');
      const ok = await api.verifyAuth(loginPasswordInput.trim());
      if (ok) {
        localStorage.setItem('admin_password', loginPasswordInput.trim());
        setAdminPassword(loginPasswordInput.trim());
        setIsAuthenticated(true);
        addToast('success', 'Authenticated', 'Welcome to WhatsApp Auth Admin Panel');
      } else {
        setLoginError('Invalid admin password');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_password');
    setAdminPassword(null);
    setIsAuthenticated(false);
    addToast('info', 'Logged Out', 'You have been logged out.');
  };

  // Project Modals
  const handleOpenCreateProject = () => {
    setSelectedProjectForEdit(null);
    setIsProjectModalOpen(true);
  };

  const handleOpenEditProject = (project: Project) => {
    setSelectedProjectForEdit(project);
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = async (data: Partial<Project>) => {
    if (selectedProjectForEdit) {
      await api.updateProject(selectedProjectForEdit.id, data);
      addToast('success', 'Project Updated', `Project ${data.name} was updated successfully.`);
    } else {
      await api.createProject(data);
      addToast('success', 'Project Created', `Project ${data.name} created successfully.`);
    }
    loadData();
  };

  // Key Modals
  const handleOpenCreateKey = (project: Project) => {
    setSelectedProjectForKey(project);
    setCreatedKeyResult(null);
    setIsKeyModalOpen(true);
  };

  const handleCreateKey = async (projectId: string, name: string) => {
    const res = await api.createApiKey(projectId, name);
    setCreatedKeyResult({
      plaintextKey: res.plaintextKey,
      name: res.apiKey.name,
    });
    addToast('success', 'API Key Generated', 'Be sure to copy and save your new key.');
    loadData();
  };

  // Render Login Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0B0F19]">
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
        <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-60 h-60 rounded-full bg-brand-500/10 blur-3xl pointer-events-none" />

          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center text-white shadow-xl shadow-brand-500/20 mb-6 mx-auto">
            <MessageSquare className="w-6 h-6 fill-current" />
          </div>

          <h2 className="text-2xl font-bold text-white text-center tracking-tight">
            WhatsApp Auth Microservice
          </h2>
          <p className="text-xs text-gray-400 text-center mt-1.5 mb-6">
            Enter Admin Password to access dashboard and manage tenant projects
          </p>

          {loginError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium text-center">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={loginPasswordInput}
                  onChange={e => setLoginPasswordInput(e.target.value)}
                  placeholder="Enter ADMIN_PASSWORD from .env"
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-500 transition"
                  autoFocus
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-gray-950 transition shadow-lg shadow-brand-500/20 disabled:opacity-50"
            >
              {loginLoading ? 'Authenticating...' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F19]">
      <ToastContainer toasts={toasts} onDismiss={removeToast} />

      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        deviceInfo={deviceInfo}
        sseConnected={sseConnected}
        onLogout={handleLogout}
        onRefresh={() => {
          loadData();
          loadLogs();
          addToast('info', 'Refreshed', 'Dashboard data updated.');
        }}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            {/* Device & Pairing Card */}
            <DeviceStatusCard
              deviceInfo={deviceInfo}
              onRefresh={loadData}
              onToast={addToast}
            />

            {/* Metric Cards */}
            <StatsOverview stats={stats} />

            {/* 7-Day Chart & Project Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <AnalyticsCharts volumeData={volumeData} />
              </div>

              {/* Quick Tenant Projects Summary */}
              <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand-400" />
                      Active Tenant Projects
                    </h3>
                    <button
                      onClick={() => setActiveTab('projects')}
                      className="text-xs text-brand-400 hover:text-brand-300 font-semibold"
                    >
                      View All ({projects.length})
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mb-4">
                    Tenant apps configured with dedicated verification prefixes.
                  </p>

                  <div className="space-y-2">
                    {projects.slice(0, 3).map(p => (
                      <div
                        key={p.id}
                        className="p-3 bg-gray-950 rounded-xl border border-gray-800 flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-white">{p.name}</span>
                        <span className="font-mono text-[11px] text-brand-400 bg-brand-500/10 px-2 py-0.5 rounded border border-brand-500/20">
                          {p.codePrefix}-
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-gray-800 flex gap-2">
                  <button
                    onClick={handleOpenCreateProject}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 border border-brand-500/30 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Project
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'projects' && (
          <div className="animate-fade-in">
            <ProjectsManager
              projects={projects}
              onRefresh={loadData}
              onOpenCreateProject={handleOpenCreateProject}
              onOpenEditProject={handleOpenEditProject}
              onOpenCreateKey={handleOpenCreateKey}
              onToast={addToast}
            />
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="animate-fade-in">
            <LiveActivityLogs
              logs={logs}
              totalLogs={totalLogs}
              loading={logsLoading}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              selectedEventType={selectedEventType}
              setSelectedEventType={setSelectedEventType}
              onRefresh={loadLogs}
            />
          </div>
        )}

        {activeTab === 'docs' && (
          <div className="animate-fade-in">
            <ApiDocsViewer />
          </div>
        )}
      </main>

      {/* Modals */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        project={selectedProjectForEdit}
        onClose={() => setIsProjectModalOpen(false)}
        onSave={handleSaveProject}
      />

      <ApiKeyModal
        isOpen={isKeyModalOpen}
        project={selectedProjectForKey}
        createdKey={createdKeyResult}
        onClose={() => {
          setIsKeyModalOpen(false);
          setCreatedKeyResult(null);
        }}
        onCreate={handleCreateKey}
      />

      <SimulatorModal
        isOpen={isSimulatorOpen}
        projects={projects}
        onClose={() => setIsSimulatorOpen(false)}
        onToast={addToast}
      />
    </div>
  );
}
