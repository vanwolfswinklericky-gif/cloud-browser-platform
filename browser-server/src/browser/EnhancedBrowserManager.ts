import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { EventEmitter } from 'events';
import { BrowserSession, ProxyConfig, HealthCheck, BrowserFingerprint } from '../../../shared/types.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import { FingerprintGenerator } from '../fingerprint/FingerprintGenerator.js';
import { EnhancedProxyManager } from '../proxy/EnhancedProxyManager.js';

export class EnhancedBrowserManager extends EventEmitter {
  private browsers: Map<string, {
    browser: Browser;
    context: BrowserContext;
    page: Page;
    wsServer: WebSocketServer;
    wsClients: Set<WebSocket>;
    session: BrowserSession;
    fingerprint: BrowserFingerprint;
    proxyAgent?: SocksProxyAgent;
  }> = new Map();

  private profilesDir: string;
  private proxyManager: EnhancedProxyManager;

  constructor() {
    super();
    this.profilesDir = path.join(process.cwd(), 'profiles');
    this.proxyManager = new EnhancedProxyManager();
    this.ensureProfilesDir();
    console.log('✅ EnhancedBrowserManager initialized');
  }

  private async ensureProfilesDir() {
    try {
      await fs.mkdir(this.profilesDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create profiles directory:', error);
    }
  }

  async createBrowser(
    userId: string,
    profileName: string,
    proxyId?: string,
    fingerprintId?: string,
    browserType: 'chromium' | 'firefox' | 'webkit' = 'chromium',
    sessionName?: string
  ): Promise<BrowserSession> {
    console.log(`🚀 Creating browser for user ${userId}, profile: ${profileName}`);
    
    const sessionId = uuidv4();
    const profilePath = path.join(this.profilesDir, `${userId}_${profileName}_${sessionId}`);

    // Get proxy config if provided
    let proxyConfig: ProxyConfig | null = null;
    let country = 'NG'; // Default to Nigeria
    
    if (proxyId) {
      proxyConfig = this.proxyManager.getProxy(proxyId);
      if (proxyConfig) {
        country = proxyConfig.country || 'NG';
        console.log(`📍 Using proxy location: ${country} (${proxyConfig.city})`);
      }
    } else {
      console.log(`📍 No proxy selected, defaulting to Nigeria (NG)`);
    }

    // Generate fingerprint with the country (defaults to Nigeria if no proxy)
    const fingerprint = fingerprintId 
      ? FingerprintGenerator.generateUniqueFingerprint(fingerprintId, country)
      : FingerprintGenerator.generateUniqueFingerprint(sessionId, country);

    console.log(`🖥️ Fingerprint generated for: ${country}`);
    console.log(`   Timezone: ${fingerprint.timezone}`);
    console.log(`   Language: ${fingerprint.language}`);
    console.log(`   Location: ${fingerprint.timezone.split('/')[1] || 'Lagos'}`);

    await fs.mkdir(profilePath, { recursive: true });

    const session: BrowserSession = {
      id: sessionId,
      userId,
      status: 'starting',
      profilePath,
      proxyId: proxyConfig?.id,
      fingerprintId: fingerprintId || `fp_${sessionId}`,
      lastHeartbeat: new Date(),
      createdAt: new Date(),
      browserType,
      sessionName: sessionName || profileName,
    };

    console.log(`📝 Session created: ${sessionId}, name: ${session.sessionName}`);

    await this.startBrowser(session, fingerprint, proxyConfig);

    console.log(`✅ Browser creation complete. Total browsers: ${this.browsers.size}`);
    return session;
  }

  private async startBrowser(
    session: BrowserSession, 
    fingerprint: BrowserFingerprint, 
    proxyConfig?: ProxyConfig | null
  ) {
    try {
      console.log(`🔄 Starting browser ${session.id}`);
      
      const proxyUrl = proxyConfig ? 
        `${proxyConfig.type}://${proxyConfig.username ? `${proxyConfig.username}:${proxyConfig.password}@` : ''}${proxyConfig.host}:${proxyConfig.port}` : 
        undefined;

      if (proxyUrl) {
        console.log(`🌐 Proxy configured: ${proxyUrl}`);
        console.log(`📍 Proxy location: ${proxyConfig?.country} - ${proxyConfig?.city}`);
      } else {
        console.log(`🌐 No proxy configured, using local IP`);
      }

      const args = [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-site-isolation-trials',
        '--disable-infobars',
        `--window-size=${fingerprint.screenResolution}`,
        '--disable-features=PasswordImport',
        '--disable-sync',
        '--disable-default-apps',
        '--disable-translate',
        '--disable-suggestions-ui',
        '--disable-extensions',
        '--disable-plugins',
        '--disable-images',
        '--disable-javascript',
        '--disable-pdf-viewer',
        '--disable-component-extensions-with-background-pages',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=BackgroundSync',
        '--disable-features=BackgroundFetch',
        '--disable-features=BackgroundPeriodicSync',
        '--disable-features=WebRTC',
        '--disable-features=WebRTC-HW-Encoding',
        '--disable-features=WebRTC-HW-Decoding',
        '--disable-features=WebRTC-Stun',
        '--disable-features=WebRTC-Turn',
        '--disable-webrtc-encryption',
        '--disable-webrtc-stun-origin',
      ];

      const launchOptions: any = {
        headless: false,
        args,
        viewport: { 
          width: parseInt(fingerprint.screenResolution.split('x')[0]), 
          height: parseInt(fingerprint.screenResolution.split('x')[1]) 
        },
        userAgent: fingerprint.userAgent,
        locale: fingerprint.language,
        timezoneId: fingerprint.timezone,
        colorScheme: 'light',
        javaScriptEnabled: true,
        bypassCSP: true,
        ignoreHTTPSErrors: true,
        deviceScaleFactor: 1,
        hasTouch: false,
        isMobile: false,
        acceptDownloads: true,
      };

      if (proxyUrl) {
        launchOptions.proxy = {
          server: proxyUrl,
          bypass: 'localhost,127.0.0.1',
        };
      }

      const context = await chromium.launchPersistentContext(
        session.profilePath,
        launchOptions
      );

      const browser = context.browser();
      
      if (!browser) {
        throw new Error('Failed to get browser instance from context');
      }

      const page = await context.newPage();
      
      await page.setExtraHTTPHeaders({
        'Accept-Language': fingerprint.language,
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
      });

      const wsServer = this.setupWebSocketServer(session.id);

      console.log(`💾 Storing browser ${session.id} in map...`);
      this.browsers.set(session.id, {
        browser: browser,
        context: context,
        page: page,
        wsServer: wsServer,
        wsClients: new Set(),
        session: session,
        fingerprint: fingerprint,
      });
      console.log(`✅ Browser stored. Total browsers now: ${this.browsers.size}`);

      session.status = 'running';
      session.port = (wsServer.address() as any)?.port || 0;
      session.wsUrl = `ws://localhost:${session.port}`;

      // Start health monitoring (MONITOR ONLY - NO AUTO-RESTART)
      this.startHealthMonitoring(session.id);

      await page.goto('about:blank');

      await this.injectFingerprintEvasion(page, fingerprint);

      this.emit('browser-started', session);
      console.log(`✅ Browser ${session.id} started with unique fingerprint`);

      // Log final configuration
      console.log(`📋 Browser Configuration Summary:`);
      console.log(`   - Name: ${session.sessionName}`);
      console.log(`   - Country: ${fingerprint.timezone.split('/')[1] || 'Unknown'}`);
      console.log(`   - Timezone: ${fingerprint.timezone}`);
      console.log(`   - Language: ${fingerprint.language}`);
      console.log(`   - Proxy: ${proxyUrl ? 'Configured' : 'None (Local IP)'}`);
      console.log(`   - Screen: ${fingerprint.screenResolution}`);
      console.log(`   - User Agent: ${fingerprint.userAgent.substring(0, 60)}...`);

      return session;

    } catch (error) {
      console.error('Failed to start browser:', error);
      session.status = 'error';
      this.emit('browser-error', { sessionId: session.id, error });
      throw error;
    }
  }

  private async injectFingerprintEvasion(page: Page, fingerprint: BrowserFingerprint) {
    await page.addInitScript((fp: BrowserFingerprint) => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });

      Object.defineProperty(navigator, 'plugins', {
        get: () => {
          const plugins = [];
          const pluginNames = ['Chrome PDF Plugin', 'Chrome PDF Viewer', 'Native Client'];
          for (const name of pluginNames) {
            plugins.push({
              name,
              filename: `${name}.dll`,
              description: name,
              length: 1,
              item: () => null,
            });
          }
          return plugins;
        },
      });

      Object.defineProperty(navigator, 'language', {
        get: () => fp.language,
      });

      Object.defineProperty(navigator, 'languages', {
        get: () => fp.languages,
      });

      Object.defineProperty(navigator, 'platform', {
        get: () => fp.platform,
      });

      Object.defineProperty(navigator, 'hardwareConcurrency', {
        get: () => fp.hardwareConcurrency,
      });

      Object.defineProperty(navigator, 'deviceMemory', {
        get: () => fp.deviceMemory,
      });

      Object.defineProperty(navigator, 'userAgent', {
        get: () => fp.userAgent,
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const originalFillText = ctx.fillText;
        ctx.fillText = function(text: string, x: number, y: number) {
          if (text.includes('Canvas')) {
            text = fp.canvasFingerprint;
          }
          return originalFillText.call(this, text, x, y);
        };
      }

      const getParameter = WebGLRenderingContext.prototype.getParameter;
      WebGLRenderingContext.prototype.getParameter = function(parameter: number) {
        if (parameter === 0x1F00) {
          return fp.webglVendor;
        }
        if (parameter === 0x1F01) {
          return fp.webglRenderer;
        }
        return getParameter.call(this, parameter);
      };

      Object.defineProperty(window.screen, 'width', {
        get: () => parseInt(fp.screenResolution.split('x')[0]),
      });
      Object.defineProperty(window.screen, 'height', {
        get: () => parseInt(fp.screenResolution.split('x')[1]),
      });

      console.log('✅ Fingerprint evasion injected');
    }, fingerprint);
  }

  private setupWebSocketServer(sessionId: string): WebSocketServer {
    const wss = new WebSocketServer({ port: 0 });

    wss.on('connection', (ws) => {
      console.log(`WebSocket client connected for browser ${sessionId}`);
      
      const browserData = this.browsers.get(sessionId);
      if (!browserData) {
        ws.close(1000, 'Browser not found');
        return;
      }

      browserData.wsClients.add(ws);

      ws.on('message', async (message) => {
        try {
          const command = JSON.parse(message.toString());
          await this.handleBrowserCommand(sessionId, command, ws);
        } catch (error) {
          console.error('Error handling WebSocket message:', error);
          ws.send(JSON.stringify({ error: 'Invalid command' }));
        }
      });

      ws.on('close', () => {
        browserData.wsClients.delete(ws);
      });

      ws.send(JSON.stringify({
        type: 'state',
        data: {
          sessionId,
          status: browserData.session.status,
          url: browserData.page.url(),
          fingerprint: browserData.fingerprint,
        }
      }));
    });

    return wss;
  }

  private async handleBrowserCommand(
    sessionId: string, 
    command: any, 
    ws: WebSocket
  ) {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      throw new Error('Browser not found');
    }

    const { page } = browserData;

    switch (command.type) {
      case 'navigate':
        await page.goto(command.payload.url, { waitUntil: 'networkidle' });
        break;

      case 'click':
        await page.click(command.payload.selector);
        break;

      case 'type':
        await page.type(command.payload.selector, command.payload.text);
        break;

      case 'scroll':
        await page.evaluate((y: number) => {
          window.scrollTo(0, y);
        }, command.payload.y);
        break;

      case 'screenshot':
        const screenshot = await page.screenshot({ encoding: 'base64' });
        ws.send(JSON.stringify({
          type: 'screenshot',
          data: screenshot
        }));
        return;

      case 'evaluate':
        const result = await page.evaluate(command.payload.fn);
        ws.send(JSON.stringify({
          type: 'result',
          data: result
        }));
        return;

      case 'getFingerprint':
        ws.send(JSON.stringify({
          type: 'fingerprint',
          data: browserData.fingerprint
        }));
        return;

      default:
        console.warn('Unknown command:', command.type);
    }

    ws.send(JSON.stringify({
      type: 'state',
      data: {
        url: page.url(),
        title: await page.title()
      }
    }));
  }

  // HEALTH MONITORING - MONITOR ONLY, NEVER AUTO-RESTART
  private async startHealthMonitoring(sessionId: string) {
    console.log(`💚 Health monitoring active for ${sessionId} (MONITORING ONLY - NO AUTO-RESTART)`);
    
    const interval = setInterval(async () => {
      const browserData = this.browsers.get(sessionId);
      if (!browserData) {
        console.log(`💚 Browser ${sessionId} no longer exists, stopping health check`);
        clearInterval(interval);
        return;
      }

      try {
        const health = await this.checkHealth(sessionId);
        this.emit('health-check', health);

        // MONITOR ONLY - NEVER RESTART
        if (!health.isAlive) {
          console.log(`❌ ALERT: Browser ${sessionId} is NOT ALIVE!`);
          console.log(`   Status: ${browserData.session.status}`);
          console.log(`   Action Required: Manually restart from dashboard`);
        } else {
          console.log(`✅ Browser ${sessionId} is healthy (uptime: ${Math.round(health.uptime / 1000)}s)`);
        }
      } catch (error) {
        console.error(`Health check failed for ${sessionId}:`, error);
      }
    }, 60000); // Check every 60 seconds
  }

  async checkHealth(sessionId: string): Promise<HealthCheck> {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      return {
        sessionId,
        isAlive: false,
        cpuUsage: 0,
        memoryUsage: 0,
        uptime: 0,
        timestamp: new Date(),
        proxyStatus: 'disconnected',
        proxyLatency: 0,
      };
    }

    try {
      const { browser, page } = browserData;
      const isAlive = browser.isConnected();
      
      let memoryUsage = 0;
      try {
        memoryUsage = await page.evaluate(() => {
          return (window as any).performance?.memory?.usedJSHeapSize || 0;
        });
      } catch (e) {
        // Page might not be ready
      }

      const health: HealthCheck = {
        sessionId,
        isAlive,
        cpuUsage: 0,
        memoryUsage: memoryUsage / (1024 * 1024),
        uptime: Date.now() - browserData.session.createdAt.getTime(),
        timestamp: new Date(),
        proxyStatus: browserData.session.proxyId ? 'connected' : 'disconnected',
        proxyLatency: 0,
      };

      return health;

    } catch (error) {
      return {
        sessionId,
        isAlive: false,
        cpuUsage: 0,
        memoryUsage: 0,
        uptime: 0,
        timestamp: new Date(),
        proxyStatus: 'error',
        proxyLatency: 0,
      };
    }
  }

  // RESTART ONLY CALLED MANUALLY FROM DASHBOARD
  async restartBrowser(sessionId: string) {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      console.log(`❌ Cannot restart ${sessionId}: browser not found`);
      return;
    }

    console.log(`🔄 MANUAL RESTART: Browser ${sessionId}`);
    browserData.session.status = 'restarting';
    
    try {
      await browserData.browser.close();
      this.browsers.delete(sessionId);
      console.log(`🗑️ Removed old browser ${sessionId} from map`);
      
      const newSession = await this.createBrowser(
        browserData.session.userId,
        browserData.session.sessionName || 'restored',
        browserData.session.proxyId,
        browserData.session.fingerprintId,
        browserData.session.browserType,
        browserData.session.sessionName
      );
      
      console.log(`✅ Browser ${sessionId} restarted successfully as ${newSession.id} with SAME fingerprint`);
      return newSession;
      
    } catch (error) {
      console.error(`❌ Failed to restart browser ${sessionId}:`, error);
      browserData.session.status = 'error';
    }
  }

  async stopBrowser(sessionId: string) {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      return;
    }

    try {
      browserData.session.status = 'stopped';
      browserData.wsClients.forEach((ws) => ws.close());
      browserData.wsServer.close();
      await browserData.browser.close();
      this.browsers.delete(sessionId);
      
      console.log(`✅ Browser ${sessionId} stopped successfully`);
      console.log(`📊 Remaining browsers: ${this.browsers.size}`);
      
    } catch (error) {
      console.error(`Failed to stop browser ${sessionId}:`, error);
      throw error;
    }
  }

  async getBrowserSession(sessionId: string): Promise<BrowserSession | null> {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      return null;
    }
    return browserData.session;
  }

  async getAllSessions(): Promise<BrowserSession[]> {
    console.log(`📊 getAllSessions called. Map size: ${this.browsers.size}`);
    
    const result: BrowserSession[] = [];
    
    for (const [id, data] of this.browsers) {
      if (data.session.status !== 'stopped') {
        console.log(`📊 Adding browser ${id} to result: ${data.session.sessionName} (${data.session.status})`);
        result.push(data.session);
      }
    }
    
    console.log(`📊 Returning ${result.length} browsers`);
    return result;
  }

  getProxyManager(): EnhancedProxyManager {
    return this.proxyManager;
  }

  async getFingerprint(sessionId: string): Promise<BrowserFingerprint | null> {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      return null;
    }
    return browserData.fingerprint;
  }
}