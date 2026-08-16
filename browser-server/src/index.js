// Simple JavaScript entry point for Render
import { EnhancedBrowserManager } from './browser/EnhancedBrowserManager.js';
import { EnhancedExpressServer } from './api/EnhancedExpressServer.js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// Ensure profiles directory exists
const profilesDir = process.env.PROFILES_DIR || './profiles';
if (!fs.existsSync(profilesDir)) {
  fs.mkdirSync(profilesDir, { recursive: true });
}

const main = async () => {
  try {
    console.log('🚀 Starting Cloud Browser Platform...');
    console.log('📂 Profiles directory:', profilesDir);
    
    const browserManager = new EnhancedBrowserManager();
    const proxyManager = browserManager.getProxyManager();
    const port = parseInt(process.env.PORT || '3001');
    
    const server = new EnhancedExpressServer(browserManager, proxyManager, port);
    server.start();

    console.log(`
╔═══════════════════════════════════════════════════════════╗
║     CLOUD BROWSER PLATFORM - PRODUCTION                  ║
║     Running on Render                                    ║
║     Port: ${port}                                        ║
║     Profiles: ${profilesDir}                             ║
╚═══════════════════════════════════════════════════════════╝
    `);

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

main();