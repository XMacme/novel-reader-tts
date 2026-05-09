#!/data/data/com.termux/files/usr/bin/bash
# ═══════════════════════════════════════════════════════════
#  Novel Reader — Termux Setup Script
#  Run this once after cloning the repo on Termux
# ═══════════════════════════════════════════════════════════

echo "📖 Novel Reader — Termux Setup"
echo "═══════════════════════════════"
echo ""

# Update package lists
echo "📦 Updating packages..."
pkg update -y && pkg upgrade -y

# Install required packages
echo ""
echo "📦 Installing Node.js and Chromium..."
pkg install -y nodejs-lts chromium

# Install npm dependencies (skip Puppeteer's Chromium download)
echo ""
echo "📦 Installing npm dependencies..."
PUPPETEER_SKIP_DOWNLOAD=true npm install

echo ""
echo "═══════════════════════════════"
echo "✅ Setup complete!"
echo ""
echo "To start the server, run:"
echo "  node server.js"
echo ""
echo "Then open your phone browser and go to:"
echo "  http://localhost:3000"
echo "═══════════════════════════════"
