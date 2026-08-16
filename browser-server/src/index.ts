import { EnhancedBrowserManager } from './browser/EnhancedBrowserManager.js';
import { EnhancedExpressServer } from './api/EnhancedExpressServer.js';
import dotenv from 'dotenv';

dotenv.config();

const main = async () => {
  try {
    const browserManager = new EnhancedBrowserManager();
    const proxyManager = browserManager.getProxyManager();
    const server = new EnhancedExpressServer(browserManager, proxyManager, 3001);

    // Event listeners
    browserManager.on('browser-started', (session) => {
      console.log(`📊 Browser ${session.id} started for user ${session.userId}`);
      console.log(`🆔 Fingerprint ID: ${session.fingerprintId}`);
      console.log(`🌐 Browser Type: ${session.browserType}`);
      console.log(`🔒 Unique fingerprint generated for this browser`);
    });

    browserManager.on('browser-error', ({ sessionId, error }) => {
      console.error(`❌ Browser ${sessionId} error:`, error);
    });

    browserManager.on('health-check', (health) => {
      if (!health.isAlive) {
        console.warn(`⚠️ Health check failed for ${health.sessionId}`);
      }
    });

    server.start();

    console.log(`
╔═══════════════════════════════════════════════════════════╗
║     ENTERPRISE CLOUD BROWSER PLATFORM                    ║
║     Enhanced Fingerprint Protection                      ║
║     Proxy Management System                              ║
║                                                          ║
║     Server: http://localhost:3001                       ║
║                                                          ║
║     Endpoints:                                           ║
║     - GET  /health                                      ║
║     - POST /api/browser/create                          ║
║     - GET  /api/browser/:id                             ║
║     - GET  /api/browser/:id/fingerprint                 ║
║     - POST /api/browser/stop/:id                        ║
║     - POST /api/browser/restart/:id                     ║
║     - GET  /api/proxies                                 ║
║     - POST /api/proxies                                 ║
║     - PUT  /api/proxies/:id                             ║
║     - DELETE /api/proxies/:id                           ║
║     - GET  /api/proxies/countries                       ║
║     - GET  /api/health/:id                              ║
╚═══════════════════════════════════════════════════════════╝
    `);

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

main();