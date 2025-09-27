#!/bin/zsh
# Launch the Reversal Trial web prototype with one click.
set -euo pipefail
BASE_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$BASE_DIR/projects/reversal-trial"

if [ ! -d "$PROJECT_DIR" ]; then
  echo "Project directory not found: $PROJECT_DIR" >&2
  exit 1
fi

NPM_BIN="$(command -v npm || true)"
if [ -z "$NPM_BIN" ]; then
  echo "npm command not found. Please install Node.js (https://nodejs.org)" >&2
  exit 1
fi

# Install node modules on demand so first launch is painless.
if [ ! -d "$PROJECT_DIR/node_modules" ]; then
  (cd "$PROJECT_DIR" && "$NPM_BIN" install)
fi

# Ensure PATH inside Terminal session can see npm/node as well.
APPLE_PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

osascript - "$PROJECT_DIR" "$NPM_BIN" "$APPLE_PATH" <<'OSA'
on run argv
    set projectDir to item 1 of argv
    set npmBin to item 2 of argv
    set exportedPath to item 3 of argv
    set startCmd to "export PATH=" & quoted form of exportedPath & "; cd " & quoted form of projectDir & " && " & quoted form of npmBin & " run dev"
    tell application "Terminal"
        do script startCmd
        activate
    end tell
end run
OSA

# Give the dev server a moment, then open the local preview.
sleep 3
open "http://localhost:5173"
