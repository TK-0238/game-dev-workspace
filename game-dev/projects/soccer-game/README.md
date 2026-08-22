# NEON STRIKER

依存ゼロのブラウザ向け1対1サッカーゲームです。プレイヤー対CPUで90秒間戦い、試合終了時に得点が多い側が勝利します。

## 起動

`index.html` をブラウザで開くだけで動作します。

ローカルHTTPサーバーを使う場合の例:

```bash
cd game-dev/projects/soccer-game
python3 -m http.server 8080
```

その後 `http://localhost:8080` を開きます。

## 操作

| キー | 操作 |
| --- | --- |
| WASD / 矢印 | 移動 |
| Shift | ダッシュ |
| J | パス / 弱キック |
| K | シュート |
| Space | タックル |
| P / Esc | ポーズ / 再開 |
| R | 試合リスタート |

## 実装済み

- 90秒マッチ
- Player vs CPU
- 加速度・減速のある選手移動
- ダッシュとスタミナ
- ボール慣性・摩擦・壁反射
- ドリブル補助
- パス / シュート
- タックル
- CPU状態機械
  - CHASE BALL
  - DEFEND
  - ATTACK
- ゴール判定
- 得点表示
- キックオフ再開
- 勝敗判定
- ポーズ
- 再試合
- Canvas描画
- Web Audio APIによる効果音
- 外部画像・音源・ライブラリ依存なし
- レスポンシブUI

## ファイル構成

```text
soccer-game/
├── index.html     # HTML / HUD
├── styles.css     # UIデザイン
├── game.js        # ゲーム本体
├── DESIGN.md      # 設計・拡張計画
└── README.md
```

## ゲーム設計

`game.js` は以下の責務に分けています。

- `Input`: キーボード入力
- `AudioManager`: 効果音
- `Ball`: ボール物理
- `Player`: 人間操作 / CPU共通選手ロジック
- `Particle`: キック・ゴール演出
- `Game`: 状態遷移、スコア、タイマー、描画ループ

ゲーム状態は主に以下です。

```text
ready -> playing -> goal -> ready
                    |
                    +-> over

playing <-> paused
```

## 次に拡張する場合

優先順位は以下を推奨します。

1. ゲームパッド対応
2. 2v2 / 3v3
3. GK AI
4. パス先選択
5. シュートチャージ
6. 難易度設定
7. タイトル / チーム選択画面
8. リプレイ
9. スマホ仮想スティック
10. オンライン対戦

## 技術方針

最初のプレイ可能版では、ビルド工程や依存関係による故障点を減らすため、HTML/CSS/JavaScriptのみで実装しています。Godot等へ移植する場合も、現在の `Ball` / `Player` / AI状態機械 / Game State を対応するNodeへ分離しやすい構造です。
