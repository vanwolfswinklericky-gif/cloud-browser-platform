# Cloud Browser Platform 🚀

Enterprise-grade cloud browser platform with unique fingerprint protection and proxy management.

## Features

- 🌐 **Cloud Browsers** - Run Chromium browsers remotely
- 🔒 **Unique Fingerprints** - Each browser gets a unique fingerprint (timezone, language, user agent)
- 🌍 **Proxy Integration** - Route browser traffic through proxies with location matching
- 🖥️ **Persistent Profiles** - Browser sessions persist across restarts
- 💚 **Health Monitoring** - Monitor browser health without auto-restart
- 🎯 **Manual Control** - Start, stop, and restart browsers on demand

## Architecture
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ Frontend │────▶│ Browser Server │────▶│ Browser │
│ (Next.js) │ │ (Node.js) │ │ (Playwright) │
└─────────────────┘ └─────────────────┘ └─────────────────┘

text

## Quick Start

### Prerequisites

- Node.js 20+
- npm 10+
- Playwright dependencies

### Installation

1. Clone the repository:
```bash
git clone https://github.com/vanwolfswinklericky-gif/cloud-browser-platform.git
cd cloud-browser-platform
Install dependencies:

bash
cd browser-server && npm install
cd ../frontend && npm install
Install Playwright browsers:

bash
cd browser-server && npx playwright install chromium
Start the server:

bash
# Terminal 1 - Browser Server
cd browser-server && npm run dev

# Terminal 2 - Frontend
cd frontend && npm run dev -- -p 3002
Open http://localhost:3002

Usage
Creating a Browser
Enter a profile name

Select a proxy (optional)

Click "Create Browser"

Click "Open" to view the remote browser

Adding Proxies
Click "+ Add Proxy"

Fill in proxy details (host, port, country, etc.)

Click "Add Proxy"

Managing Browsers
Open - View the remote browser

Stop - Terminate the browser

Restart - Restart the browser with same fingerprint

Environment Variables
Create .env.local in the frontend directory:

text
NEXT_PUBLIC_BROWSER_SERVER=http://localhost:3001