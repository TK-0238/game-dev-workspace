# NEON STRIKER — Design Plan

## 1. Product goal

ブラウザを開いてすぐ遊べる、短時間で操作感を理解できる1対1サッカーゲームを作る。初期版は「リアルな11人制シミュレーター」ではなく、ドリブル・シュート・守備の駆け引きが即座に成立するアーケード寄りの体験を優先する。

### 成功条件

- 追加インストールなしで起動できる
- 30秒以内に操作を理解できる
- 1試合が短く、リトライしやすい
- CPU戦だけでも攻守の往復が成立する
- 外部アセットなしでリポジトリ単体で再現できる
- 将来的にGodotへ移植しやすい責務分離を保つ

## 2. Scope

### MVPに含める

- 1人操作 vs CPU
- 1対1
- 90秒マッチ
- 移動
- ダッシュ
- スタミナ
- ドリブル補助
- パス / 弱キック
- シュート
- タックル
- CPU攻撃
- CPU守備
- ゴール
- 得点
- キックオフ
- 試合終了
- 勝敗
- ポーズ
- リスタート
- 効果音
- HUD

### MVPに含めない

- 11人制
- オフサイド
- ファウル
- PK
- FK / CK / スローイン
- GK専用AI
- 選手能力値
- チーム編成
- オンライン対戦
- セーブデータ
- 課金要素
- 実在クラブ / 実在選手

## 3. Technology

### Frontend

- HTML5
- CSS3
- Vanilla JavaScript
- Canvas 2D
- Web Audio API

### Dependency policy

- npmなし
- CDNなし
- 外部画像なし
- 外部フォント必須化なし
- 外部BGMなし

この構成により、`index.html` を起点に最低限の環境で動作できる。

## 4. World model

論理解像度は 1280 x 720 固定。Canvas自体をCSSでレスポンシブ縮小し、ゲームロジックは画面サイズから独立させる。

### Pitch

- 左右にゴール
- 中央線
- センターサークル
- ペナルティエリア
- ゴールエリア
- ゴールネット

選手はピッチ内に拘束し、ボールのみゴール口からゴール内部へ侵入できる。

## 5. Player movement

### Input vector

WASD / Arrow Keys から2軸入力を取得する。

### Motion model

即座に速度を切り替えず、加速度で速度を増加させる。

- 通常最大速度: 約270 units/s
- ダッシュ最大速度: 約390 units/s
- 加速度: 約1750 units/s²
- 無入力時: 指数減衰で減速

### Facing

移動入力方向へ補間し、瞬間的な180度反転を避ける。キック方向にも利用する。

## 6. Stamina

ダッシュ中だけ消費する。

- 最大: 100
- 消費: 約31/s
- 回復: 約22/s
- 0付近では通常速度へ戻る

目的は、常時Shift押しっぱなしを最適解にしないこと。

## 7. Ball physics

ボールは独立した速度ベクトルを持つ。

### Core

- position += velocity * dt
- friction = exponential decay
- top / bottom wall bounce
- goal mouth以外のleft / right wall bounce
- goal mouthではgoal depthへ侵入可能

### Kick

キックは方向ベクトルとpowerで瞬間速度を与える。

- pass: 約480
- shot: 約850
- CPU shot: 約790〜880

## 8. Dribble assist

純粋な剛体シミュレーションだけでは1対1の操作が難しくなるため、ボールが選手の近距離かつ低速時には軽い追従力を与える。

条件:

- 選手から約56 units以内
- ボール速度が一定値以下
- キック直後ではない

効果:

- facing方向の前方へボールを誘導
- 選手速度の一部をボールへ加算

ボールを完全固定しないため、タックルや強いキックで保持状態を崩せる。

## 9. Shooting assistance

プレイヤーが相手ゴール方向を向いているときだけ、シュート方向をゴール方向へ軽く補正する。

目的:

- シュート操作の爽快感を上げる
- 完全自動照準にはしない
- 逆方向を向いている場合はプレイヤーの入力を優先

## 10. Tackle

Spaceで短い前方インパルスを付与する。

- cooldown: 約0.85秒
- ボール近距離時: ボールへ追加インパルス
- 相手選手近距離時: 相手速度へ小さいノックバック

連打を防ぎつつ守備の選択肢を作る。

## 11. CPU AI

複雑な経路探索ではなく、1対1に必要な状態機械を使用する。

### CHASE_BALL

条件:

- 誰も安定して保持していない

行動:

- ボール現在位置ではなく、短時間先の予測位置を追う
- 遠距離ではダッシュ

### DEFEND

条件:

- プレイヤーがボール近距離

行動:

- ボールとCPU側ゴールの間へ移動
- プレイヤーと近距離になったら確率的にタックル

### ATTACK

条件:

- CPUがボール近距離

行動:

- 左ゴール方向へ運ぶ
- ゴール距離とY位置条件を満たすとシュート

### Imperfection

CPUは毎フレーム最適行動を再計算しない。

- decision interval: 約0.11〜0.20秒
- movement speed: player比約95%
- shooting aimに乱数

これによりCPUの反応を人間的にする。

## 12. Match state machine

```text
ready
  |
  v
playing <------> paused
  |
  +---- goal ----+
  |              |
  |              v
  +----------- ready
  |
  v
over
```

### ready

- 選手とボールを初期位置へ配置
- 短いKICK OFF表示

### playing

- タイマー減少
- 入力
- AI
- 物理
- ゴール判定

### goal

- 得点更新
- GOAL表示
- 効果音
- パーティクル
- 一定時間後readyへ

### paused

- ゲーム物理停止
- UIのみ表示

### over

- タイマー0
- 勝敗表示
- Rで完全リセット

## 13. UI / UX

### HUD

- Player score
- CPU score
- remaining time
- stamina
- CPU / match status

### Banner

中央オーバーレイを以下に利用する。

- Kick Off
- Goal
- Pause
- Full Time
- Victory / Defeat / Draw

### Controls guide

画面下部へ常時表示し、初回説明画面を挟まず即プレイできるようにする。

## 14. Visual direction

テーマはモダンなネオン・アーケード。

- 深いグリーンのピッチ
- Player: cyan
- CPU: red
- UI accent: lime
- glass panel
- subtle glow
- vignette
- player shadow
- ball shadow
- kick particles

キャラクター画像を使わず、Canvas図形だけで視認性を確保する。

## 15. Audio

Web Audio APIで合成する。

### Events

- Kick
- Tackle
- Goal
- Full-time whistle

目的:

- ライセンス管理不要
- 音声ファイル配布不要
- リポジトリ容量最小化

## 16. Performance

### Main loop

`requestAnimationFrame` を使用。

### Delta time

大きなフレーム停止後に物理が暴走しないよう、dtを最大1/20秒程度へclampする。

### Rendering

- 固定Canvas解像度
- 2D drawing only
- small particle pool equivalent via short-lived arrays
- external texturesなし

## 17. Failure prevention

- window blur時に入力状態をclear
- pause中は物理更新停止
- goal state中の二重得点をguard
- restart時にscore / timer / player / ball / particlesを全初期化
- finite banner timerとInfinityを分離
- key default scrollingを抑止

## 18. Test checklist

### Launch

- [ ] index.htmlが開く
- [ ] Canvasが描画される
- [ ] Consoleに致命的エラーが出ない

### Input

- [ ] WASDで移動
- [ ] Arrow keysで移動
- [ ] Shiftで速度上昇
- [ ] staminaが減る
- [ ] Shift解除でstamina回復

### Ball

- [ ] 接触でボールが動く
- [ ] Jで弱キック
- [ ] Kで強いシュート
- [ ] 壁で反射
- [ ] ゴール口では壁に止められない

### Defense

- [ ] Spaceでタックル
- [ ] 連打できない
- [ ] 近距離でボールを弾ける

### CPU

- [ ] loose ballを追う
- [ ] player保持時に守備位置へ戻る
- [ ] CPU保持時に攻撃する
- [ ] CPUがシュートする

### Match

- [ ] player goalでplayer score増加
- [ ] CPU goalでCPU score増加
- [ ] goal後kickoffへ戻る
- [ ] timerが90秒から減る
- [ ] 0で試合終了
- [ ] 勝敗表示が正しい
- [ ] P / ESC pause
- [ ] R restart

## 19. Roadmap

### Phase 2

- Gamepad API
- shoot charge
- difficulty selector
- title screen
- settings
- mobile controls

### Phase 3

- 2v2 / 3v3
- teammate AI
- pass target selection
- goalkeeper
- formations

### Phase 4

- teams / kits
- player stats
- tournaments
- replay
- local multiplayer

### Phase 5

- authoritative multiplayer server
- matchmaking
- lag compensation
- deterministic or reconciliation strategy

## 20. Godot migration map

Web版の責務をGodotへ移す場合:

| Web | Godot |
| --- | --- |
| Game | Main Match Node |
| Player | CharacterBody2D |
| Ball | CharacterBody2D / RigidBody2D |
| Input | Input Map |
| CPU state | State nodes / script enum |
| HUD DOM | Control nodes |
| Canvas drawing | Node2D / Sprite2D / Line2D |
| Web Audio | AudioStreamPlayer |

MVPでゲームルールと数値を先に検証し、その後Godotへ置き換えることで、描画やエンジン固有実装に時間を使う前にゲーム性を確定できる。
