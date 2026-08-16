import express, { Request, Response, Express } from 'express';
import cors from 'cors';
import { BrowserManager } from '../browser/BrowserManager.js';
import { ProxyManager } from '../proxy/ProxyManager.js';
import { BrowserSession, ProxyConfig, HealthCheck } from '../../../shared/types.js';

export class ExpressServer {
  private app: Express;
  private browserManager: BrowserManager;
  private proxyManager: ProxyManager;
  private port: number;

  constructor(browserManager: BrowserManager, proxyManager: ProxyManager, port: number = 3001) {
    this.app = express();
    this.browserManager = browserManager;
    this.proxyManager = proxyManager;
    this.port = port;
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware() {
    this.app.use(cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE']
    }));
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
  }

  private setupRoutes() {
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'online',
        timestamp: new Date().toISOString(),
        browserCount: this.browserManager['browsers'].size
      });
    });

    this.app.post('/api/browser/create', async (req: Request, res: Response) => {
      try {
        const { userId, profileName, proxyId } = req.body;
        
        if (!userId || !profileName) {
          return res.status(400).json({ 
            error: 'Missing required fields: userId, profileName' 
          });
        }

        let proxyConfig: ProxyConfig | undefined;
        if (proxyId) {
          const proxy = this.proxyManager.getProxy(proxyId);
          if (proxy) {
            proxyConfig = proxy;
          }
        }

        const session = await this.browserManager.createBrowser(
          userId,
          profileName,
          proxyConfig
        );

        res.json({
          success: true,
          session
        });
      } catch (error: any) {
        console.error('Error creating browser:', error);
        res.status(500).json({
          error: 'Failed to create browser',
          details: error.message
        });
      }
    });

    this.app.post('/api/browser/stop/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        await this.browserManager.stopBrowser(sessionId);
        res.json({
          success: true,
          message: 'Browser stopped successfully'
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to stop browser',
          details: error.message
        });
      }
    });

    this.app.post('/api/browser/restart/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        await this.browserManager.restartBrowser(sessionId);
        res.json({
          success: true,
          message: 'Browser restart initiated'
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to restart browser',
          details: error.message
        });
      }
    });

    this.app.get('/api/browser/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const session = await this.browserManager.getBrowserSession(sessionId);
        if (!session) {
          return res.status(404).json({ error: 'Browser session not found' });
        }
        res.json({
          success: true,
          session
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to get browser session',
          details: error.message
        });
      }
    });

    this.app.get('/api/browser/all', async (req: Request, res: Response) => {
      try {
        const sessions = await this.browserManager.getAllSessions();
        res.json({
          success: true,
          sessions
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to get browser sessions',
          details: error.message
        });
      }
    });

    this.app.get('/api/proxies', (req: Request, res: Response) => {
      try {
        const proxies = this.proxyManager.getAllProxies();
        res.json({
          success: true,
          proxies
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to get proxies',
          details: error.message
        });
      }
    });

    this.app.post('/api/proxies', (req: Request, res: Response) => {
      try {
        const proxy = this.proxyManager.addProxy(req.body);
        res.json({
          success: true,
          proxy
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to add proxy',
          details: error.message
        });
      }
    });

    this.app.get('/api/health/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const health = await this.browserManager.checkHealth(sessionId);
        res.json({
          success: true,
          health
        });
      } catch (error: any) {
        res.status(500).json({
          error: 'Failed to check health',
          details: error.message
        });
      }
    });
  }

  start(): void {
    this.app.listen(this.port, () => {
      console.log(`🚀 Browser Server running on http://localhost:${this.port}`);
      console.log(`📡 WebSocket connections available for remote control`);
    });
  }
}