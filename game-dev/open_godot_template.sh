#!/bin/zsh
# Open the Codex Godot starter project in the Godot editor.
project_path="$(dirname "$0")/godot/CodexStarter"
/Applications/Godot.app/Contents/MacOS/Godot --path "$project_path" "$@"
