# Codex Game Dev Toolkit

Free toolchain and workspace prepared for building games with Codex assistance.

## インストール済みアプリ
- Godot 4.5 (新規インストール。`godot` コマンドでも起動可能)
- Blender / Visual Studio Code (既存インストールを検出)
- GIMP, Inkscape, Audacity (ドロー系・オーディオ編集ツール)

## ディレクトリ構成
```
とりあえず保存/
  game-dev/
    assets/           # 画像・モデルなどの共有素材
    audio/            # 効果音とBGM用の階層
    docs/             # ドキュメント置き場
    godot/            # Godot用テンプレート
      CodexStarter/   # すぐ実行できるサンプルプロジェクト
    projects/         # `create_godot_project` ツールで増える本番プロジェクト
    workspace_mcp/    # FastMCPサーバー (server.py)
```

## ワンクリック起動
- `launch_game_dev.command` をダブルクリック (もしくは `./launch_game_dev.command`)
  - Godot がサンプルプロジェクト `godot/CodexStarter` を開きます。
  - 別ウィンドウで FastMCP Inspector が立ち上がり、`workspace_mcp/server.py` のツールを利用可能になります。

## 個別に使う場合
1. Godot を起動: `./open_godot_template.sh`
2. MCP インスペクターを起動: `./run_mcp_dev.sh`
   - `fastmcp dev` が立ち上がり、`list_godot_projects` / `create_godot_project` などのツールを利用可能。

## MCP サーバーツール
`workspace_mcp/server.py` で提供される主な機能:
- `list_godot_projects` : `projects/` 以下の Godot プロジェクトを列挙
- `create_godot_project name="MyGame"` : テンプレートから新規プロジェクトを複製
- `describe_workspace` : よく使うパスの一覧を返却

`fastmcp inspect workspace_mcp/server.py` で登録内容を確認できます。

## Godot テンプレート
- `project.godot` はメインシーン `res://scenes/Main.tscn` を指定
- `Main.tscn` は `Node2D` とラベルを配置済み
- `scripts/Main.gd` には簡単なローテーション処理を実装済み

## 更新・アップデート
- Homebrew アップデート: `brew upgrade`
- MCP CLI (pipx) 再インストール: `pipx upgrade mcp fastmcp`

困ったときは `docs/` にメモを追加しておくと、Codex からも参照しやすくなります。
