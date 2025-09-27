#!/bin/bash
set -euo pipefail

# Ensure common Node locations are on PATH when launched from Finder
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Ensure dependencies are installed once
yarn_lock="$SCRIPT_DIR/yarn.lock"
pnpm_lock="$SCRIPT_DIR/pnpm-lock.yaml"

if [ ! -d node_modules ]; then
  echo "[reversal-trial] Installing dependencies..."
  if [ -f "$pnpm_lock" ]; then
    echo "Detected pnpm lockfile. Install with pnpm first or remove the lockfile."
    exit 1
  elif [ -f "$yarn_lock" ]; then
    echo "Detected yarn lockfile. Install with yarn first or remove the lockfile."
    exit 1
  else
    npm install
  fi
fi

if command -v open >/dev/null 2>&1; then
  # Launch browser in the background while the dev server starts
  ( sleep 2 && open "http://localhost:5173" ) >/dev/null 2>&1 &
fi

echo "[reversal-trial] Starting Vite dev server..."
exec npm run dev -- --host 127.0.0.1 --port 5173 --clearScreen=false

