import { ProxyConfig } from '../../../shared/types.js';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { v4 as uuidv4 } from 'uuid';

export class ProxyManager {
  private proxies: Map<string, ProxyConfig> = new Map();

  constructor() {
    this.initDefaultProxies();
  }

  private initDefaultProxies() {
    const defaultProxies: ProxyConfig[] = [];

    defaultProxies.forEach(proxy => {
      this.proxies.set(proxy.id, proxy);
    });
  }

  addProxy(proxyConfig: Omit<ProxyConfig, 'id' | 'userId'>): ProxyConfig {
    const proxy: ProxyConfig = {
      ...proxyConfig,
      id: uuidv4(),
      userId: 'system',
    };
    this.proxies.set(proxy.id, proxy);
    return proxy;
  }

  getProxy(id: string): ProxyConfig | null {
    return this.proxies.get(id) || null;
  }

  getAllProxies(): ProxyConfig[] {
    return Array.from(this.proxies.values());
  }

  updateProxy(id: string, updates: Partial<ProxyConfig>): ProxyConfig | null {
    const proxy = this.proxies.get(id);
    if (!proxy) return null;
    
    const updated = { ...proxy, ...updates };
    this.proxies.set(id, updated);
    return updated;
  }

  deleteProxy(id: string): boolean {
    return this.proxies.delete(id);
  }

  createProxyAgent(proxyConfig: ProxyConfig): any {
    const url = `${proxyConfig.type}://${proxyConfig.host}:${proxyConfig.port}`;
    
    if (proxyConfig.type === 'socks5') {
      return new SocksProxyAgent(url);
    } else {
      return new HttpsProxyAgent(url);
    }
  }
}