import { ProxyConfig } from '../../../shared/types.js';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { v4 as uuidv4 } from 'uuid';

export class EnhancedProxyManager {
  private proxies: Map<string, ProxyConfig> = new Map();

  constructor() {
    this.initDefaultProxies();
  }

  private initDefaultProxies() {
    // Add your proxies here
    // Example format:
    // {
    //   id: uuidv4(),
    //   userId: 'system',
    //   name: 'Nigeria Proxy 1',
    //   type: 'socks5',
    //   host: 'your-proxy-host.com',
    //   port: 1080,
    //   username: 'user',
    //   password: 'pass',
    //   location: 'Lagos, Nigeria',
    //   country: 'NG',
    //   city: 'Lagos',
    //   isActive: true,
    //   rotationStrategy: 'fixed',
    //   lastUsed: new Date(),
    //   usageCount: 0,
    //   successRate: 0,
    // }
    
    // Example Nigeria proxy (replace with your actual proxy details)
    // const nigeriaProxy: ProxyConfig = {
    //   id: uuidv4(),
    //   userId: 'system',
    //   name: 'Nigeria Proxy 1',
    //   type: 'socks5',
    //   host: 'proxy.nigeria.example.com',
    //   port: 1080,
    //   username: 'your-username',
    //   password: 'your-password',
    //   location: 'Lagos, Nigeria',
    //   country: 'NG',
    //   city: 'Lagos',
    //   isActive: true,
    //   rotationStrategy: 'fixed',
    //   lastUsed: new Date(),
    //   usageCount: 0,
    //   successRate: 0,
    // };
    // this.proxies.set(nigeriaProxy.id, nigeriaProxy);
  }

  addProxy(proxyConfig: Omit<ProxyConfig, 'id' | 'userId' | 'lastUsed' | 'usageCount' | 'successRate'>): ProxyConfig {
    const proxy: ProxyConfig = {
      ...proxyConfig,
      id: uuidv4(),
      userId: 'system',
      lastUsed: new Date(),
      usageCount: 0,
      successRate: 0,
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

  getActiveProxies(): ProxyConfig[] {
    return Array.from(this.proxies.values()).filter(p => p.isActive);
  }

  getProxiesByCountry(country: string): ProxyConfig[] {
    return Array.from(this.proxies.values()).filter(p => p.country === country && p.isActive);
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

  getBestProxy(): ProxyConfig | null {
    const active = this.getActiveProxies();
    if (active.length === 0) return null;

    return active.sort((a, b) => {
      const scoreA = a.successRate * 0.6 - a.usageCount * 0.4;
      const scoreB = b.successRate * 0.6 - b.usageCount * 0.4;
      return scoreB - scoreA;
    })[0];
  }

  getProxyByLocation(country: string): ProxyConfig | null {
    const available = this.getProxiesByCountry(country);
    if (available.length === 0) return null;
    return available.sort((a, b) => a.usageCount - b.usageCount)[0];
  }

  // Create proxy agent for Playwright
  createProxyAgent(proxyConfig: ProxyConfig): any {
    const url = `${proxyConfig.type}://${proxyConfig.host}:${proxyConfig.port}`;
    
    proxyConfig.usageCount += 1;
    proxyConfig.lastUsed = new Date();
    this.proxies.set(proxyConfig.id, proxyConfig);

    if (proxyConfig.type === 'socks5') {
      return new SocksProxyAgent(url);
    } else {
      return new HttpsProxyAgent(url);
    }
  }

  // Validate proxy by checking its IP location
  async validateProxyLocation(proxyConfig: ProxyConfig): Promise<{ 
    valid: boolean; 
    detectedCountry: string; 
    detectedCity: string;
    ip: string;
  }> {
    try {
      // This would check the proxy's actual IP and location
      // You can use services like ip-api.com or ipinfo.io
      // For now, we'll return the configured location
      return {
        valid: true,
        detectedCountry: proxyConfig.country,
        detectedCity: proxyConfig.city,
        ip: proxyConfig.host,
      };
    } catch (error) {
      return {
        valid: false,
        detectedCountry: 'Unknown',
        detectedCity: 'Unknown',
        ip: '0.0.0.0',
      };
    }
  }
}