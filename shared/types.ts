// Browser Fingerprint Configuration
export interface BrowserFingerprint {
  userAgent: string;
  platform: string;
  screenResolution: string;
  colorDepth: number;
  timezone: string;
  language: string;
  languages: string[];
  hardwareConcurrency: number;
  deviceMemory: number;
  canvasFingerprint: string;
  webglVendor: string;
  webglRenderer: string;
  audioFingerprint: string;
  fonts: string[];
  cpuArchitecture: string;
  osVersion: string;
  deviceName: string;
}

export interface BrowserSession {
  id: string;
  userId: string;
  status: 'stopped' | 'starting' | 'running' | 'error' | 'restarting';
  profilePath: string;
  proxyId?: string;
  fingerprintId: string;
  lastHeartbeat: Date;
  createdAt: Date;
  port?: number;
  wsUrl?: string;
  browserType: 'chromium' | 'firefox' | 'webkit';
  sessionName: string;
}

export interface ProxyConfig {
  id: string;
  userId: string;
  name: string;
  type: 'http' | 'socks5' | 'https';
  host: string;
  port: number;
  username?: string;
  password?: string;
  location: string;
  country: string;
  city: string;
  isActive: boolean;
  rotationStrategy: 'fixed' | 'round-robin' | 'random';
  lastUsed: Date;
  usageCount: number;
  successRate: number;
}

export interface BrowserFingerprintConfig {
  id: string;
  userId: string;
  name: string;
  fingerprint: BrowserFingerprint;
  isActive: boolean;
  createdAt: Date;
  lastUsed: Date;
}

export interface HealthCheck {
  sessionId: string;
  isAlive: boolean;
  cpuUsage: number;
  memoryUsage: number;
  uptime: number;
  timestamp: Date;
  proxyStatus: 'connected' | 'disconnected' | 'error';
  proxyLatency: number;
}

export interface BrowserCommand {
  type: 'navigate' | 'click' | 'type' | 'scroll' | 'screenshot' | 'evaluate' | 'setProxy' | 'changeFingerprint';
  payload: any;
}