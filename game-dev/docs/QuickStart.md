# Quick Start (ゲーム制作)

## ワンクリック
- Finder で `とりあえず保存/game-dev/launch_game_dev.command` をダブルクリック。
  - Godot がテンプレートプロジェクトを開き、FastMCP Inspector が新しいターミナルで起動します。

## 個別操作
1. ターミナルで `cd ~/とりあえず保存/game-dev`。
2. MCP インスペクターだけ起動: `./run_mcp_dev.sh`
3. Godot だけ開く: `./open_godot_template.sh`
4. Assets やスクリプトは `assets/` / `audio/` / `docs/` に整理。
5. 新規プロジェクトは MCP の `create_godot_project` で生成するとディレクトリが整います。

## よく使うコマンド
- `fastmcp inspect workspace_mcp/server.py`
- `godot --path godot/CodexStarter`
- `brew upgrade`

## メモ
- Blender / Visual Studio Code は既に /Applications に存在したため再利用しています。
- Godot CLI は `/opt/homebrew/bin/godot` から実行可能です。
