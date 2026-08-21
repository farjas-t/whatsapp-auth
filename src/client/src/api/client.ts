import {
  Project,
  ApiKey,
  SystemStats,
  DailyVolumeData,
  ActivityLog,
  WhatsAppDeviceInfo,
} from '../../shared/types.js';

class ApiClient {
  private getHeaders(extraHeaders: Record<string, string> = {}): HeadersInit {
    const password = localStorage.getItem('admin_password') || '';
    return {
      'Content-Type': 'application/json',
      'x-admin-password': password,
      ...extraHeaders,
    };
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = this.getHeaders(options.headers as Record<string, string>);
    const res = await fetch(path, {
      ...options,
      headers,
    });

    if (res.status === 401) {
      localStorage.removeItem('admin_password');
      window.dispatchEvent(new Event('auth-unauthorized'));
      throw new Error('Unauthorized');
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || data.error || 'API Request failed');
    }
    return data;
  }

  // Auth
  async verifyAuth(password: string): Promise<boolean> {
    const res = await fetch('/api/admin/auth/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-password': password,
      },
    });
    return res.ok;
  }

  // Stats & Health
  async getStats(projectId?: string): Promise<{ stats: SystemStats }> {
    const query = projectId ? `?projectId=${projectId}` : '';
    return this.request<{ stats: SystemStats }>(`/api/admin/stats${query}`);
  }

  async getVolume(days = 7, projectId?: string): Promise<{ volume: DailyVolumeData[] }> {
    const params = new URLSearchParams({ days: days.toString() });
    if (projectId) params.append('projectId', projectId);
    return this.request<{ volume: DailyVolumeData[] }>(`/api/admin/volume?${params.toString()}`);
  }

  async getHealth(): Promise<any> {
    const res = await fetch('/api/v1/health');
    return res.json();
  }

  // Socket
  async getSocketStatus(): Promise<{ deviceInfo: WhatsAppDeviceInfo }> {
    return this.request<{ deviceInfo: WhatsAppDeviceInfo }>('/api/admin/socket/status');
  }

  async reconnectSocket(): Promise<void> {
    await this.request('/api/admin/socket/reconnect', { method: 'POST' });
  }

  async logoutSocket(): Promise<void> {
    await this.request('/api/admin/socket/logout', { method: 'POST' });
  }

  // Projects
  async getProjects(): Promise<{ projects: Project[] }> {
    return this.request<{ projects: Project[] }>('/api/admin/projects');
  }

  async createProject(data: Partial<Project>): Promise<{ project: Project }> {
    return this.request<{ project: Project }>('/api/admin/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: Partial<Project>): Promise<{ project: Project }> {
    return this.request<{ project: Project }>(`/api/admin/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProject(id: string): Promise<void> {
    await this.request(`/api/admin/projects/${id}`, { method: 'DELETE' });
  }

  async testWebhook(id: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/api/admin/projects/${id}/test-webhook`, {
      method: 'POST',
    });
  }

  // API Keys
  async getProjectKeys(projectId: string): Promise<{ keys: ApiKey[] }> {
    return this.request<{ keys: ApiKey[] }>(`/api/admin/projects/${projectId}/keys`);
  }

  async createApiKey(projectId: string, name: string): Promise<{ apiKey: ApiKey; plaintextKey: string }> {
    return this.request<{ apiKey: ApiKey; plaintextKey: string }>(`/api/admin/projects/${projectId}/keys`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  }

  async revokeApiKey(keyId: string): Promise<void> {
    await this.request(`/api/admin/keys/${keyId}`, { method: 'DELETE' });
  }

  // Logs
  async getLogs(options: {
    limit?: number;
    offset?: number;
    eventType?: string;
    projectId?: string;
    search?: string;
  } = {}): Promise<{ logs: (ActivityLog & { projectName?: string })[]; total: number }> {
    const params = new URLSearchParams();
    if (options.limit) params.append('limit', options.limit.toString());
    if (options.offset) params.append('offset', options.offset.toString());
    if (options.eventType) params.append('eventType', options.eventType);
    if (options.projectId) params.append('projectId', options.projectId);
    if (options.search) params.append('search', options.search);

    return this.request(`/api/admin/logs?${params.toString()}`);
  }

  // Simulator
  async simulateInbound(phoneNumber: string, message: string): Promise<any> {
    return this.request('/api/admin/simulate-inbound', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber, message }),
    });
  }
}

export const api = new ApiClient();
