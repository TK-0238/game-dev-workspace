#!/bin/zsh
# Launch Godot template and FastMCP inspector together.
set -e
BASE_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_PATH="$BASE_DIR/workspace_mcp/server.py"
PROJECT_PATH="$BASE_DIR/godot/CodexStarter"
MCP_BIN="$HOME/.local/bin/fastmcp"

osascript - "$BASE_DIR" "$SERVER_PATH" "$MCP_BIN" <<'OSA'
on run argv
    set baseDir to item 1 of argv
    set serverPath to item 2 of argv
    set mcpBin to item 3 of argv
    set cmd to "cd " & quoted form of baseDir & " && " & quoted form of mcpBin & " dev " & quoted form of serverPath
    tell application "Terminal"
        do script cmd
        activate
    end tell
end run
OSA

open -na "Godot" --args --path "$PROJECT_PATH"
