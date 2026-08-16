#!/bin/bash
echo "🚀 Starting Cloud Browser Platform on Render"
echo "📂 Current directory: $(pwd)"
echo "📂 Playwright cache: $(npx playwright install --dry-run 2>&1 | head -5)"

# Ensure Playwright browsers are installed
npx playwright install chromium

# Start the application
npx tsx src/index.ts