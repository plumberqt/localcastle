#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

if [[ -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/bin/python"
else
  PYTHON_BIN="python3"
fi

LOCAL_IP="$("$PYTHON_BIN" -c "import sys; sys.path.insert(0, '$BACKEND_DIR'); from app.config import get_local_ip; print(get_local_ip())" 2>/dev/null || echo "127.0.0.1")"

echo "============================================================"
echo "  SANDCASTLE LOCAL - Instagram Viral Reel Intelligence"
echo "============================================================"
echo "  Local PC Dashboard  : http://localhost:3000"
echo "  Wi-Fi / Phone URL   : http://$LOCAL_IP:3000"
echo "  Backend API (LAN)   : http://$LOCAL_IP:8000"
echo "  SQLite Data Folder  : $ROOT_DIR/data"
echo "============================================================"

cleanup() {
  echo ""
  echo "Shutting down Sandcastle Local servers..."
  kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(
  cd "$BACKEND_DIR"
  "$PYTHON_BIN" -m uvicorn app.main:app --host 0.0.0.0 --port 8000
) &
BACKEND_PID=$!

sleep 2

(
  cd "$FRONTEND_DIR"
  if [[ -f ".next/BUILD_ID" ]]; then
    npm run start
  else
    npm run dev
  fi
) &
FRONTEND_PID=$!

wait "$BACKEND_PID" "$FRONTEND_PID"
