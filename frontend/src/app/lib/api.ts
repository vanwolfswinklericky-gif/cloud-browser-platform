import axios from 'axios';

const BROWSER_SERVER = process.env.NEXT_PUBLIC_BROWSER_SERVER || 'http://localhost:3001';

export const api = axios.create({
  baseURL: BROWSER_SERVER,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface BrowserSession {
  id: string;
  userId: string;
  status: 'stopped' | 'starting' | 'running' | 'error' | 'restarting';
  profilePath: string;
  proxyId?: string;
  lastHeartbeat: Date;
  createdAt: Date;
  port?: number;
  wsUrl?: string;
}

export interface ProxyConfig {
  id: string;
  userId: string;
  name: string;
  type: 'http' | 'socks5';
  host: string;
  port: number;
  username?: string;
  password?: string;
  location: string;
  isActive: boolean;
}

export const browserApi = {
  createBrowser: async (userId: string, profileName: string, proxyId?: string) => {
    const response = await api.post('/api/browser/create', {
      userId,
      profileName,
      proxyId,
    });
    return response.data.session as BrowserSession;
  },

  getAllSessions: async () => {
    const response = await api.get('/api/browser/all');
    return response.data.sessions as BrowserSession[];
  },

  getSession: async (sessionId: string) => {
    const response = await api.get(`/api/browser/${sessionId}`);
    return response.data.session as BrowserSession;
  },

  stopBrowser: async (sessionId: string) => {
    const response = await api.post(`/api/browser/stop/${sessionId}`);
    return response.data;
  },

  restartBrowser: async (sessionId: string) => {
    const response = await api.post(`/api/browser/restart/${sessionId}`);
    return response.data;
  },

  getHealth: async (sessionId: string) => {
    const response = await api.get(`/api/health/${sessionId}`);
    return response.data.health;
  },
};

export const proxyApi = {
  getAllProxies: async () => {
    const response = await api.get('/api/proxies');
    return response.data.proxies as ProxyConfig[];
  },

  addProxy: async (proxy: Omit<ProxyConfig, 'id'>) => {
    const response = await api.post('/api/proxies', proxy);
    return response.data.proxy as ProxyConfig;
  },
};