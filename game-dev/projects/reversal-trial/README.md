# 逆光の弁証 (Reversal Trial Prototype)

ブラウザで動作する法廷推理アドベンチャーのプロトタイプです。調査で証拠を集め、法廷で証言の矛盾を突く体験を独自 UI・演出で再構築しています。

## プロジェクト構成
```
reversal-trial/
├─ data/                # 事件・証拠・証言・人物・ローカライズ JSON
├─ public/assets/       # 生成した画像・音源を配置（images/, audio/）
├─ src/
│  ├─ core/             # 型定義・zod スキーマ・共通ロジック
│  ├─ game/             # データローダー、セーブ、ステートマシン
│  ├─ ui/               # React コンポーネントと画面レイアウト
│  ├─ styles/           # グローバル／UI スタイル
│  └─ App.tsx           # 画面切替エントリー
├─ tests/               # Vitest ユニットテスト
└─ launch_reversal_trial.command  # ワンクリック起動スクリプト
```

## ワンクリック起動
- macOS では `launch_reversal_trial.command` をダブルクリックするだけで依存を確認し、Vite 開発サーバーを起動します。
- 初回のみ自動で `npm install` を実行します。`node_modules/` が存在すれば再インストールをスキップします。
- 起動後は [http://localhost:5173](http://localhost:5173) をブラウザで開き、ゲームをプレイテストしてください。

## 開発・ビルドコマンド
- `npm install` — 依存パッケージをセットアップ。
- `npm run dev` — 開発サーバーを起動（ホットリロード対応）。
- `npm run build` — 型チェック後に本番ビルドを生成（`dist/`）。
- `npm run preview` — ビルド成果物のローカル確認。
- `npm run test` — Vitest によるユニットテストを実行。

## コア機能
- **データモデル検証**: `src/core` の zod スキーマで JSON (data/) を検証。
- **ステートマシン**: `src/game/services/gameStateMachine.ts` が調査→法廷→判定→ゲームオーバーを管理し、矛盾判定とペナルティ処理を制御。
- **UI コンポーネント**: `src/ui` にタイプライタ表示、証拠提示モーダル、ログパネル、ペナルティゲージなどを実装。
- **セーブ機構**: `src/game/services/saveManager.ts` が `localStorage` に暗号化 JSON を保存し、`useGamePersistence` で自動／手動セーブ・ロードを制御。
- **ローカライズ**: `data/i18n/*.json` を読み込み、多言語対応の基盤を整備。タイトル画面とオプションから言語切替が可能。
- **オプションメニュー**: `OptionsDialog` が文字スピード・文字サイズ・自動進行・残機（ペナルティ）を調整し、セーブ管理を一箇所に集約。

## テスト
- `tests/contradiction.test.ts` — 矛盾判定ロジックの成功・失敗パスをカバー。
- `tests/saveManager.test.ts` — セーブ生成・復元と破損時のハンドリングを検証。
- `tests/gameStateMachine.test.ts` — ステートスナップショットの生成を検証し、自動セーブ整合性を担保。
- 新機能の追加時は `npm run test` を実行し、リグレッションを防止してください。

## アセット生成ガイド
- 生成した画像・音源は `public/assets/images/` や `public/assets/audio/` に配置。
- プロンプトは材質・配色・光源などの「属性」で記述し、特定作品名や生存アーティスト名の「〜風」指定は避けます。
- 生成日・使用モデル・プロンプトを記録し、再生成できるようにします。

## 今後の拡張案
1. 調査パート専用の秘密解明ギミック（独自演出）の実装。
2. 証人立ち絵の軽量アニメーション追加（視線移動・身振りなど）。
3. 難易度設定 UI（ペナルティ数やヒント強度の調整）。
4. ステートマシンの結合テストを追加し CI 自動化を整備。

## 開発メモ
- JSON を編集したら zod スキーマを更新し、`npm run test` で検証してください。
- 表示ロジックは `src/ui`、状態管理やデータ処理は `src/game` に配置して責務を分離します。
- 新しい依存を追加する際はブラウザ配信のサイズとライセンスを確認しましょう。
