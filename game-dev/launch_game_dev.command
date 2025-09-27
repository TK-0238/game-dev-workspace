#!/bin/zsh
# One-click workflow: launch FastMCP inspector, run the Reversal Trial web project, and open Godot template.
set -euo pipefail
BASE_DIR="$(cd "$(dirname "$0")" && pwd)"
MCP_SERVER="$BASE_DIR/workspace_mcp/server.py"
WEB_PROJECT="$BASE_DIR/projects/reversal-trial"
GODOT_PROJECT="$BASE_DIR/godot/CodexStarter"

APPLE_PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

# Resolve fastmcp CLI.
FASTMCP_BIN="${FASTMCP_BIN:-}" 
if [ -z "$FASTMCP_BIN" ]; then
  FASTMCP_BIN="$(command -v fastmcp || true)"
fi
if [ -z "$FASTMCP_BIN" ] && [ -x "$HOME/.local/bin/fastmcp" ]; then
  FASTMCP_BIN="$HOME/.local/bin/fastmcp"
fi
if [ -z "$FASTMCP_BIN" ] || [ ! -x "$FASTMCP_BIN" ]; then
  echo "FastMCP CLI not found. Install with: pip install fastmcp" >&2
  exit 1
fi

# Resolve npm runtime.
NPM_BIN="${NPM_BIN:-}"
if [ -z "$NPM_BIN" ]; then
  NPM_BIN="$(command -v npm || true)"
fi
if [ -z "$NPM_BIN" ]; then
  echo "npm command not found. Install Node.js from https://nodejs.org" >&2
  exit 1
fi

# Ensure web project dependencies are installed.
if [ ! -d "$WEB_PROJECT/node_modules" ]; then
  (cd "$WEB_PROJECT" && "$NPM_BIN" install)
fi

# Launch FastMCP inspector in a dedicated Terminal.
osascript - "$BASE_DIR" "$MCP_SERVER" "$FASTMCP_BIN" "$APPLE_PATH" <<'OSA'
on run argv
    set baseDir to item 1 of argv
    set serverPath to item 2 of argv
    set mcpBin to item 3 of argv
    set exportedPath to item 4 of argv
    set cmd to "export PATH=" & quoted form of exportedPath & "; cd " & quoted form of baseDir & " && " & quoted form of mcpBin & " dev " & quoted form of serverPath
    tell application "Terminal"
        do script cmd
        activate
    end tell
end run
OSA

# Launch the web project dev server in another Terminal tab/window.
osascript - "$WEB_PROJECT" "$NPM_BIN" "$APPLE_PATH" <<'OSA'
on run argv
    set projectDir to item 1 of argv
    set npmBin to item 2 of argv
    set exportedPath to item 3 of argv
    set cmd to "export PATH=" & quoted form of exportedPath & "; cd " & quoted form of projectDir & " && " & quoted form of npmBin & " run dev"
    tell application "Terminal"
        do script cmd
        activate
    end tell
end run
OSA

# Open the web preview after the server starts.
sleep 4
open "http://localhost:5173"

# Finally open the Godot template (if installed).
if command -v open >/dev/null 2>&1; then
  if [ -d "$GODOT_PROJECT" ]; then
    open -na "Godot" --args --path "$GODOT_PROJECT" || true
  fi
fi
