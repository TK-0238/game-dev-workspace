#!/bin/zsh
# Launch the FastMCP inspector with the custom workspace server.
fastmcp dev "$(dirname "$0")/workspace_mcp/server.py"
