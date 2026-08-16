import express, { Request, Response, Express } from 'express';
import cors from 'cors';
import { EnhancedBrowserManager } from '../browser/EnhancedBrowserManager.js';
import { EnhancedProxyManager } from '../proxy/EnhancedProxyManager.js';
import { BrowserSession, ProxyConfig } from '../../../shared/types.js';

export class EnhancedExpressServer {
  private app: Express;
  private browserManager: EnhancedBrowserManager;
  private proxyManager: EnhancedProxyManager;
  private port: number;

  constructor(browserManager: EnhancedBrowserManager, proxyManager: EnhancedProxyManager, port: number = 3001) {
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
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization']
    }));
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  }

  private setupRoutes() {
    // Health check
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'online',
        timestamp: new Date().toISOString(),
        browserCount: this.browserManager['browsers'].size,
        proxyCount: this.proxyManager.getAllProxies().length
      });
    });

    // DEBUG: Direct map access - shows what's actually in the browser map
    this.app.get('/api/debug/map', (req: Request, res: Response) => {
      try {
        const browsers = (this.browserManager as any).browsers;
        const mapSize = browsers.size;
        const keys = Array.from(browsers.keys());
        const sessions = Array.from(browsers.values()).map((data: any) => ({
          id: data.session.id,
          name: data.session.sessionName,
          status: data.session.status,
          profilePath: data.session.profilePath,
          fingerprintId: data.session.fingerprintId,
          createdAt: data.session.createdAt,
          fingerprint: {
            timezone: data.fingerprint.timezone,
            language: data.fingerprint.language,
            screenResolution: data.fingerprint.screenResolution,
            userAgent: data.fingerprint.userAgent
          }
        }));
        
        res.json({
          success: true,
          mapSize,
          keys,
          sessions,
          browserManagerExists: !!this.browserManager
        });
      } catch (error: any) {
        console.error('Debug error:', error);
        res.status(500).json({
          error: 'Debug failed',
          details: error.message,
          stack: error.stack
        });
      }
    });

    // Create browser with advanced options
    this.app.post('/api/browser/create', async (req: Request, res: Response) => {
      try {
        const { 
          userId, 
          profileName, 
          proxyId, 
          browserType, 
          sessionName,
          fingerprintConfig 
        } = req.body;
        
        console.log(`📝 Creating browser: userId=${userId}, profileName=${profileName}`);
        
        if (!userId || !profileName) {
          return res.status(400).json({ 
            error: 'Missing required fields: userId, profileName' 
          });
        }

        const session = await this.browserManager.createBrowser(
          userId,
          profileName,
          proxyId,
          undefined,
          browserType || 'chromium',
          sessionName || profileName
        );

        const fingerprint = await this.browserManager.getFingerprint(session.id);

        console.log(`✅ Browser created: ${session.id}`);

        res.json({
          success: true,
          session,
          fingerprint
        });
      } catch (error: any) {
        console.error('Error creating browser:', error);
        res.status(500).json({
          error: 'Failed to create browser',
          details: error.message
        });
      }
    });

    // ============================================================
    // IMPORTANT: /api/browser/all MUST come BEFORE /api/browser/:sessionId
    // ============================================================

    // Get all browser sessions
    this.app.get('/api/browser/all', async (req: Request, res: Response) => {
      try {
        console.log('📊 API: /api/browser/all called');
        const sessions = await this.browserManager.getAllSessions();
        console.log(`📊 API: Found ${sessions.length} sessions`);
        
        sessions.forEach(s => {
          console.log(`  - ${s.id}: ${s.sessionName} (${s.status})`);
        });
        
        res.json({
          success: true,
          sessions: sessions || [],
          count: sessions ? sessions.length : 0
        });
      } catch (error: any) {
        console.error('Error getting sessions:', error);
        res.status(500).json({
          error: 'Failed to get browser sessions',
          details: error.message
        });
      }
    });

    // Get browser session with fingerprint - this must come AFTER /api/browser/all
    this.app.get('/api/browser/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        console.log(`🔍 Getting browser: ${sessionId}`);
        
        const session = await this.browserManager.getBrowserSession(sessionId);
        if (!session) {
          console.log(`❌ Browser ${sessionId} not found`);
          return res.status(404).json({ error: 'Browser session not found' });
        }
        
        const fingerprint = await this.browserManager.getFingerprint(sessionId);
        res.json({
          success: true,
          session,
          fingerprint
        });
      } catch (error: any) {
        console.error('Error getting session:', error);
        res.status(500).json({
          error: 'Failed to get browser session',
          details: error.message
        });
      }
    });

    // Stop browser
    this.app.post('/api/browser/stop/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        console.log(`🛑 Stopping browser: ${sessionId}`);
        await this.browserManager.stopBrowser(sessionId);
        res.json({
          success: true,
          message: 'Browser stopped successfully'
        });
      } catch (error: any) {
        console.error('Error stopping browser:', error);
        res.status(500).json({
          error: 'Failed to stop browser',
          details: error.message
        });
      }
    });

    // Restart browser
    this.app.post('/api/browser/restart/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        console.log(`🔄 Restarting browser: ${sessionId}`);
        await this.browserManager.restartBrowser(sessionId);
        res.json({
          success: true,
          message: 'Browser restart initiated'
        });
      } catch (error: any) {
        console.error('Error restarting browser:', error);
        res.status(500).json({
          error: 'Failed to restart browser',
          details: error.message
        });
      }
    });

    // Get browser fingerprint
    this.app.get('/api/browser/:sessionId/fingerprint', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const fingerprint = await this.browserManager.getFingerprint(sessionId);
        if (!fingerprint) {
          return res.status(404).json({ error: 'Fingerprint not found' });
        }
        res.json({
          success: true,
          fingerprint
        });
      } catch (error: any) {
        console.error('Error getting fingerprint:', error);
        res.status(500).json({
          error: 'Failed to get fingerprint',
          details: error.message
        });
      }
    });

    // Proxy management endpoints
    this.app.get('/api/proxies', (req: Request, res: Response) => {
      try {
        const proxies = this.proxyManager.getAllProxies();
        res.json({
          success: true,
          proxies
        });
      } catch (error: any) {
        console.error('Error getting proxies:', error);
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
        console.error('Error adding proxy:', error);
        res.status(500).json({
          error: 'Failed to add proxy',
          details: error.message
        });
      }
    });

    // Validate proxy location
    this.app.post('/api/proxies/validate/:proxyId', async (req: Request, res: Response) => {
      try {
        const { proxyId } = req.params;
        const proxy = this.proxyManager.getProxy(proxyId);
        if (!proxy) {
          return res.status(404).json({ error: 'Proxy not found' });
        }

        const validation = await this.proxyManager.validateProxyLocation(proxy);
        res.json({
          success: true,
          validation
        });
      } catch (error: any) {
        console.error('Error validating proxy:', error);
        res.status(500).json({
          error: 'Failed to validate proxy',
          details: error.message
        });
      }
    });

    this.app.put('/api/proxies/:proxyId', (req: Request, res: Response) => {
      try {
        const { proxyId } = req.params;
        const proxy = this.proxyManager.updateProxy(proxyId, req.body);
        if (!proxy) {
          return res.status(404).json({ error: 'Proxy not found' });
        }
        res.json({
          success: true,
          proxy
        });
      } catch (error: any) {
        console.error('Error updating proxy:', error);
        res.status(500).json({
          error: 'Failed to update proxy',
          details: error.message
        });
      }
    });

    this.app.delete('/api/proxies/:proxyId', (req: Request, res: Response) => {
      try {
        const { proxyId } = req.params;
        const deleted = this.proxyManager.deleteProxy(proxyId);
        res.json({
          success: deleted,
          message: deleted ? 'Proxy deleted successfully' : 'Proxy not found'
        });
      } catch (error: any) {
        console.error('Error deleting proxy:', error);
        res.status(500).json({
          error: 'Failed to delete proxy',
          details: error.message
        });
      }
    });

    // Get available countries
    this.app.get('/api/proxies/countries', (req: Request, res: Response) => {
      try {
        const proxies = this.proxyManager.getAllProxies();
        const countries = [...new Set(proxies.map(p => p.country))];
        res.json({
          success: true,
          countries
        });
      } catch (error: any) {
        console.error('Error getting countries:', error);
        res.status(500).json({
          error: 'Failed to get countries',
          details: error.message
        });
      }
    });

    // Health check for specific browser
    this.app.get('/api/health/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const health = await this.browserManager.checkHealth(sessionId);
        res.json({
          success: true,
          health
        });
      } catch (error: any) {
        console.error('Error checking health:', error);
        res.status(500).json({
          error: 'Failed to check health',
          details: error.message
        });
      }
    });
  }

  start(): void {
    this.app.listen(this.port, () => {
      console.log(`🚀 Enhanced Browser Server running on http://localhost:${this.port}`);
      console.log(`📡 WebSocket connections available for remote control`);
      console.log(`🔒 Enterprise-grade fingerprint protection enabled`);
      console.log(`🌐 Proxy management system active`);
      console.log(`🐛 Debug endpoint: http://localhost:${this.port}/api/debug/map`);
    });
  }
}