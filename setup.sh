#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

echo "============================================================"
echo "  SANDCASTLE LOCAL - Portable Setup (Mac / Linux)"
echo "============================================================"

echo "[1/4] Setting up Python virtual environment..."
if [[ ! -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  python3 -m venv "$BACKEND_DIR/.venv"
fi

echo "[2/4] Installing backend Python packages..."
"$BACKEND_DIR/.venv/bin/python" -m pip install -r "$BACKEND_DIR/requirements.txt"

echo "[3/4] Installing Playwright Chromium browser..."
"$BACKEND_DIR/.venv/bin/python" -m playwright install chromium

echo "[4/4] Installing and building Next.js frontend..."
cd "$FRONTEND_DIR"
npm install
npm run build

echo ""
echo "Setup complete! Run ./start_app.sh to launch Sandcastle Local."
