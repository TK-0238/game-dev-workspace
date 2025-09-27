#!/bin/zsh
# Launch the Reversal Trial web prototype with one click.
set -e
BASE_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$BASE_DIR/projects/reversal-trial"

# Install node modules on demand so first launch is painless.
if [ ! -d "$PROJECT_DIR/node_modules" ]; then
  (cd "$PROJECT_DIR" && npm install)
fi

# Start the Vite dev server in a new Terminal window.
osascript - "$PROJECT_DIR" <<'OSA'
on run argv
    set projectDir to item 1 of argv
    set startCmd to "cd " & quoted form of projectDir & " && npm run dev"
    tell application "Terminal"
        do script startCmd
        activate
    end tell
end run
OSA

# Give the dev server a moment, then open the local preview.
sleep 2
open "http://localhost:5173"
