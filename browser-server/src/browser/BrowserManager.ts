import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { EventEmitter } from 'events';
import { BrowserSession, ProxyConfig, HealthCheck } from '../../../shared/types.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { createServer, Server } from 'http';
import WebSocket from 'ws';

export class BrowserManager extends EventEmitter {
  private browsers: Map<string, {
    browser: Browser;
    context: BrowserContext;
    page: Page;
    wsServer: Server;
    wsClients: Set<WebSocket>;
    session: BrowserSession;
    proxyAgent?: SocksProxyAgent;
  }> = new Map();

  private profilesDir: string;

  constructor() {
    super();
    this.profilesDir = path.join(process.cwd(), 'profiles');
    this.ensureProfilesDir();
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
    proxyConfig?: ProxyConfig
  ): Promise<BrowserSession> {
    const sessionId = uuidv4();
    const profilePath = path.join(this.profilesDir, `${userId}_${profileName}_${sessionId}`);

    await fs.mkdir(profilePath, { recursive: true });

    const session: BrowserSession = {
      id: sessionId,
      userId,
      status: 'starting',
      profilePath,
      lastHeartbeat: new Date(),
      createdAt: new Date(),
      proxyId: proxyConfig?.id
    };

    await this.startBrowser(session, proxyConfig);

    return session;
  }

  private async startBrowser(session: BrowserSession, proxyConfig?: ProxyConfig) {
    try {
      const proxyUrl = proxyConfig ? 
        `${proxyConfig.type}://${proxyConfig.username ? `${proxyConfig.username}:${proxyConfig.password}@` : ''}${proxyConfig.host}:${proxyConfig.port}` : 
        undefined;

      const launchOptions: any = {
        headless: false,
        args: [
          '--disable-blink-features=AutomationControlled',
          '--disable-dev-shm-usage',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process',
          '--disable-site-isolation-trials',
          '--disable-infobars',
          '--window-size=1920,1080'
        ]
      };

      if (proxyUrl) {
        launchOptions.proxy = {
          server: proxyUrl,
          bypass: 'localhost,127.0.0.1'
        };
      }

      const browser = await chromium.launchPersistentContext(
        session.profilePath,
        {
          ...launchOptions,
          viewport: { width: 1920, height: 1080 },
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      );

      const page = await browser.newPage();
      
      const wsServer = this.setupWebSocketServer(session.id);

      this.browsers.set(session.id, {
        browser,
        context: browser,
        page,
        wsServer,
        wsClients: new Set(),
        session
      });

      session.status = 'running';
      session.port = (wsServer.address() as any)?.port || 0;
      session.wsUrl = `ws://localhost:${session.port}`;

      this.startHealthMonitoring(session.id);

      await page.goto('https://google.com');

      this.emit('browser-started', session);

      console.log(`✅ Browser ${session.id} started successfully`);
      return session;

    } catch (error) {
      console.error('Failed to start browser:', error);
      session.status = 'error';
      this.emit('browser-error', { sessionId: session.id, error });
      throw error;
    }
  }

  private setupWebSocketServer(sessionId: string): Server {
    const wss = new WebSocket.Server({ port: 0 });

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
          url: browserData.page.url()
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

  private async startHealthMonitoring(sessionId: string) {
    const interval = setInterval(async () => {
      const browserData = this.browsers.get(sessionId);
      if (!browserData) {
        clearInterval(interval);
        return;
      }

      try {
        const health = await this.checkHealth(sessionId);
        this.emit('health-check', health);

        if (!health.isAlive) {
          await this.restartBrowser(sessionId);
        }
      } catch (error) {
        console.error(`Health check failed for ${sessionId}:`, error);
        await this.restartBrowser(sessionId);
      }
    }, 30000);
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
        timestamp: new Date()
      };
    }

    try {
      const { browser, page } = browserData;
      
      const isAlive = browser.isConnected();
      
      const memoryUsage = await page.evaluate(() => {
        return (window as any).performance?.memory?.usedJSHeapSize || 0;
      }).catch(() => 0);

      return {
        sessionId,
        isAlive,
        cpuUsage: 0,
        memoryUsage: memoryUsage / (1024 * 1024),
        uptime: Date.now() - browserData.session.createdAt.getTime(),
        timestamp: new Date()
      };
    } catch (error) {
      return {
        sessionId,
        isAlive: false,
        cpuUsage: 0,
        memoryUsage: 0,
        uptime: 0,
        timestamp: new Date()
      };
    }
  }

  async restartBrowser(sessionId: string) {
    const browserData = this.browsers.get(sessionId);
    if (!browserData) {
      return;
    }

    console.log(`🔄 Restarting browser ${sessionId}`);
    browserData.session.status = 'restarting';
    
    try {
      await browserData.browser.close();
      this.browsers.delete(sessionId);
      
      const newSession = await this.createBrowser(
        browserData.session.userId,
        `restored_${sessionId}`,
        undefined
      );
      
      console.log(`✅ Browser ${sessionId} restarted successfully as ${newSession.id}`);
      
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
      browserData.wsClients.forEach((ws) => ws.close());
      browserData.wsServer.close();
      await browserData.browser.close();
      this.browsers.delete(sessionId);
      
      console.log(`✅ Browser ${sessionId} stopped successfully`);
      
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
    return Array.from(this.browsers.values()).map(data => data.session);
  }
}