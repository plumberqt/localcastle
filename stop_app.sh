#!/usr/bin/env bash
set -euo pipefail

echo "Stopping LocalCastle servers on ports 8000 and 3000..."

for port in 8000 3000; do
  if command -v lsof >/dev/null 2>&1; then
    pids=$(lsof -ti tcp:"$port" || true)
    if [[ -n "$pids" ]]; then
      echo "Stopping PID(s) $pids on port $port"
      kill -9 $pids 2>/dev/null || true
    fi
  elif command -v fuser >/dev/null 2>&1; then
    fuser -k "${port}/tcp" 2>/dev/null || true
  fi
done

echo "LocalCastle servers stopped. Your data in data/ remains safely saved."
