# NEON STRIKER — Gameplay Design v2

## 1. North Star

NEON STRIKERの目標は、FC / eFootball / 旧Winning Elevenを機能数だけで模倣することではない。

**「入力した瞬間に意図が伝わる」「AIに勝たされた・負けさせられた感覚がない」「サッカーの判断がそのまま結果になる」**ゲームを作る。

最優先する価値は以下。

1. Responsiveness
2. Readability
3. Manual defending
4. Intelligent off-ball movement
5. Explainable outcomes
6. No hidden rubber-banding
7. Fast iteration

---

## 2. Competitive benchmark

### FCから学ぶこと

FC 26はCompetitiveとAuthenticを分け、オンラインではレスポンス、オフラインではリアリティを別調整している。

NEON STRIKERではこの二択をできるだけ避ける。

リアリティは入力遅延や長い拘束アニメーションで表現せず、以下で表現する。

- 身体の向き
- 移動速度
- ボール速度
- プレッシャー
- 選手能力
- スペース
- パスコース
- GK位置

これにより、操作レスポンスを保ったまま結果側でサッカーらしさを出す。

### eFootballから学ぶこと

eFootballの近年の調整では、AI守備の反応速度、パスレーン遮断、マーク追従、味方のパスコース形成が繰り返し調整対象になっている。

NEON STRIKERではAIを以下のように制限する。

- AI全員がボールへ吸い付かない
- 最寄り1人だけがPRESS
- 残りはCOVER / SHAPE
- 自動タックルを主要守備手段にしない
- 攻撃時はSUPPORTでパスコースを作る
- STRIKER / WINGERは前進ランを優先
- ANCHORはリスク管理を優先

---

## 3. Fairness contract

プレイヤーに見えない形で以下を変えない。

- CPU最高速度
- CPU加速度
- CPUシュート精度
- CPUパス精度
- CPUタックル成功率
- GK能力
- ボール摩擦

得点差、連勝、残り時間を理由に秘密裏に補正しない。

難易度を将来追加する場合は、明示された設定として以下のみ変更する。

- AI判断間隔
- AIリスク選好
- プレッシャー開始距離
- シュート選択閾値
- パス選択閾値

物理ルール自体は原則共通にする。

---

## 4. Current match format

### Team size

```text
BLUE
GK + ANCHOR + PLAYMAKER + WINGER + STRIKER

RED
GK + ANCHOR + PLAYMAKER + WINGER + STRIKER
```

合計10人。

### Match length

120秒。

短い時間でも、

- ビルドアップ
- 前進
- 崩し
- シュート
- 守備切替

が複数回発生するテンポを狙う。

---

## 5. Player archetypes

### GK

役割:

- ゴール中央基準の位置取り
- ボール軌道予測
- セーブ
- 回収
- 配球

### ANCHOR

強み:

- defending
- passing

行動:

- 攻撃時は後方サポート
- 守備時は中央保護

### PLAYMAKER

強み:

- control
- passing

行動:

- ボール保持者の斜め後方へ顔を出す
- パスラインを維持する

### WINGER

強み:

- pace
- control

行動:

- 幅を作る
- 前進ラン
- スルーパスの受け手

### STRIKER

強み:

- shooting
- pace

行動:

- 最終ライン方向へ前進
- ゴール中央付近へ侵入

---

## 6. Input philosophy

入力は原則として即時受付する。

### Action buffering

ボールに触れる直前の入力を約120ms保持する。

これにより、

- パスボタンを押したのに無視された
- シュート入力が間に合わなかった

という感覚を減らす。

アクションを成立させる条件はボールとの距離側で判断する。

---

## 7. Passing model

パス先は単純な最寄り選手ではなく、候補ごとにスコアリングする。

評価要素:

- 入力方向との一致
- 攻撃方向への前進量
- 受け手までの距離
- 受け手周辺のスペース
- 選手ロール

### Short pass

受け手の現在位置 + 短い速度予測。

### Through pass

受け手の速度予測を大きくし、さらに攻撃方向へリードする。

### Accuracy

主に以下で決定。

```text
passing stat
× movement penalty
× pressure penalty
```

完全ランダムなパスミスを中心にしない。

---

## 8. Shooting model

### Power shot

K / Bを押している時間でチャージ。

低チャージ:

- 弱い
- 比較的扱いやすい

中チャージ:

- バランスが良い

過剰チャージ:

- 強い
- 精度低下

### Controlled / finesse shot

通常より低パワー。

- ファーサイド寄りを狙う
- カーブを与える
- 角度のある位置から有効

### Shot accuracy

主に以下。

- shooting stat
- sprinting state
- defensive pressure
- charge amount
- facing

---

## 9. First touch

ボールを常に足へ固定しない。

高速パスを受ける際は、

- control stat
- 身体の向き
- 走行速度
- close control入力

で減速量を変える。

狙い:

- 良い選手は扱いやすい
- ダッシュ中のトラップは難しい
- 身体を準備して受ける意味がある

---

## 10. Dribbling

ドリブルはボールをプレイヤー前方へ追従させるが完全固定しない。

速度が高いほどタッチ距離が伸びる。

### Close control

C / LT。

効果:

- 最高速度低下
- タッチ距離短縮
- トラップ改善
- シールド効果

トレードオフを明確にする。

---

## 11. Manual defending

守備の中心はプレイヤー自身の判断。

### Tackle

成功判定に使うもの:

- ボール距離
- タックル方向
- defending stat
- 相手のシールド方向

### Miss penalty

外した場合は短いrecovery状態へ入る。

目的:

タックル連打を最適解にしない。

---

## 12. AI defensive model

### PRESS

自チームでボールに最も近いフィールド選手。

仕事:

- ボール保持者へ接近
- 過剰な超反応はしない

### COVER

PRESS以外。

仕事:

- 自分のホームポジションを維持
- ボール側へ少し絞る
- ゴールとボールの間を守る

### SHAPE

ボールが明確な支配状態でない時。

仕事:

- 初期形へ戻る
- チーム全体を圧縮しすぎない

---

## 13. AI attacking model

### CARRY

ボール保持者。

- ゴール方向へ前進
- 中央へ少し寄せる

### SUPPORT

非保持者。

役割別に位置を決める。

STRIKER:

- 前方

WINGER:

- 前方かつ外側

PLAYMAKER:

- 斜め後方

ANCHOR:

- 大きく後方

狙いは「全員が同じ場所へ走る」問題を避けること。

---

## 14. Goalkeeper model

GKはゴール中央へ固定しない。

入力:

- ボール位置
- ボール速度
- 投射先Y
- ゴールまでの距離

状態:

```text
KEEP
SET
```

高速シュートが近づくと予測位置へ寄る。

低速ボールは回収し、味方へ配球する。

---

## 15. Match statistics

現在計測するもの:

- possession seconds
- passes attempted
- passes completed
- shots
- tackles won
- saves

目的は将来のAIバランス調整を感覚だけで行わないこと。

---

## 16. Rendering feedback

プレイヤーがゲーム内部の判断を読み取れるようにする。

現在:

- 操作選手マーカー
- シュートチャージリング
- パスターゲットガイド
- サポートラン方向
- ボールトレイル
- タックルエフェクト
- GK識別リング

デバッグモード:

` キーでAI state表示。

---

## 17. Gamepad mapping

```text
Left Stick = Move
RT = Sprint
LT = Close control
A = Short pass
Y = Through pass
B = Charge shot
X = Tackle
LB = Switch player
Start = Pause
```

---

## 18. Quality gates

### Syntax

`node --check game.js`

### Core behavior

- match starts
- all 10 players spawn
- controlled player moves
- player switching works
- pass selects teammate
- through pass leads runner
- shot charge changes power
- finesse produces curve
- tackle miss creates recovery
- GK moves and saves
- goal increments correct team
- kickoff resets all positions
- statistics update once per event
- pause works
- restart works

---

## 19. Roadmap

### Phase A — Core feel

- browser playtest
- acceleration tuning
- ball friction tuning
- first touch tuning
- goalkeeper tuning
- AI spacing tuning

### Phase B — Football depth

- jockey / match-up
- one-two pass
- manual pass
- chipped pass
- cross
- headers
- offside
- foul
- advantage
- corner
- free kick
- throw-in

### Phase C — Tactical depth

- formation editor
- defensive line height
- width
- pressing intensity
- build-up speed
- player instructions
- role customization
- substitutions

### Phase D — Analysis

- xG
- shot map
- pass map
- possession zones
- player heatmaps
- replay timeline

### Phase E — Scale

- 7v7
- 11v11
- larger pitch
- camera system
- richer animation layer

### Phase F — Online

- deterministic simulation audit
- rollback / prediction research
- latency instrumentation
- authoritative server design
- matchmaking

---

## 20. What not to build yet

コア操作が十分に面白いと確認できるまでは、以下を優先しない。

- ガチャ
- カード収集
- 選手ライセンス
- 大量のメニュー
- シーズンパス
- 課金導線
- 豪華な3Dモデル

ゲームプレイが先。

---

## 21. Definition of “better”

「FC/eFootballより良い」を、単なる宣伝文句ではなく以下で測る。

### Responsiveness

入力からシミュレーション反映まで不要な待ち時間を作らない。

### Fairness

同じ条件なら同じルールで結果が出る。

### Agency

守備も攻撃もプレイヤーの操作が主要因になる。

### Intelligence

AIは超能力ではなく、位置取りと判断で強くする。

### Transparency

失敗の原因を能力、圧力、姿勢、入力から説明できる。

### Depth

単純な最強行動を繰り返すより、スペース・パス・タイミングを読む方が強い。

この6項目をNEON STRIKERの中核品質指標とする。
