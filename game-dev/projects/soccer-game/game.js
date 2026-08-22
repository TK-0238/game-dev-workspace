(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    playerScore: document.getElementById("playerScore"),
    cpuScore: document.getElementById("cpuScore"),
    clock: document.getElementById("clock"),
    staminaFill: document.getElementById("staminaFill"),
    staminaText: document.getElementById("staminaText"),
    statusText: document.getElementById("statusText"),
    banner: document.getElementById("banner"),
    bannerTitle: document.getElementById("bannerTitle"),
    bannerHint: document.getElementById("bannerHint"),
    soundButton: document.getElementById("soundButton")
  };

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const MATCH_SECONDS = 90;
  const TAU = Math.PI * 2;

  const pitch = {
    left: 80,
    right: WIDTH - 80,
    top: 58,
    bottom: HEIGHT - 58,
    goalTop: HEIGHT / 2 - 95,
    goalBottom: HEIGHT / 2 + 95,
    goalDepth: 42
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const length = (x, y) => Math.hypot(x, y);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const normalize = (x, y) => {
    const m = Math.hypot(x, y);
    return m > 0.0001 ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  };

  class Input {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      this.blocked = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

      window.addEventListener("keydown", (event) => {
        if (this.blocked.has(event.code)) event.preventDefault();
        if (!this.down.has(event.code)) this.pressed.add(event.code);
        this.down.add(event.code);
      }, { passive: false });

      window.addEventListener("keyup", (event) => {
        if (this.blocked.has(event.code)) event.preventDefault();
        this.down.delete(event.code);
      }, { passive: false });

      window.addEventListener("blur", () => this.down.clear());
    }

    isDown(...codes) {
      return codes.some((code) => this.down.has(code));
    }

    consume(...codes) {
      for (const code of codes) {
        if (this.pressed.has(code)) {
          this.pressed.delete(code);
          return true;
        }
      }
      return false;
    }

    endFrame() {
      this.pressed.clear();
    }
  }

  class AudioManager {
    constructor() {
      this.enabled = true;
      this.context = null;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.context) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        this.context = new AudioContextClass();
      }
      if (this.context.state === "suspended") this.context.resume().catch(() => {});
      return this.context;
    }

    tone(frequency, duration, type = "sine", volume = 0.05, endFrequency = null) {
      const audioContext = this.ensureContext();
      if (!audioContext) return;

      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    }

    kick(strength = 1) {
      this.tone(110 + strength * 35, 0.09, "triangle", 0.035 + strength * 0.02, 55);
    }

    tackle() {
      this.tone(78, 0.08, "square", 0.025, 45);
    }

    goal() {
      this.tone(330, 0.12, "square", 0.05, 660);
      setTimeout(() => this.tone(494, 0.16, "triangle", 0.05, 880), 90);
      setTimeout(() => this.tone(659, 0.24, "sine", 0.06, 988), 190);
    }

    finalWhistle() {
      this.tone(1180, 0.16, "sine", 0.04, 980);
      setTimeout(() => this.tone(1180, 0.28, "sine", 0.04, 820), 210);
    }
  }

  class Ball {
    constructor() {
      this.radius = 15;
      this.reset();
    }

    reset() {
      this.x = WIDTH / 2;
      this.y = HEIGHT / 2;
      this.vx = 0;
      this.vy = 0;
      this.spin = 0;
      this.trail = [];
    }

    kick(dx, dy, power) {
      const n = normalize(dx, dy);
      this.vx = n.x * power;
      this.vy = n.y * power;
      this.spin += (Math.random() - 0.5) * 5;
    }

    update(dt, game) {
      this.trail.push({ x: this.x, y: this.y, life: 0.22 });
      if (this.trail.length > 14) this.trail.shift();
      for (const point of this.trail) point.life -= dt;
      this.trail = this.trail.filter((point) => point.life > 0);

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin += (this.vx * 0.0025 + this.vy * 0.001) * dt;

      const drag = Math.exp(-1.55 * dt);
      this.vx *= drag;
      this.vy *= drag;
      if (Math.abs(this.vx) < 1.2) this.vx = 0;
      if (Math.abs(this.vy) < 1.2) this.vy = 0;

      if (this.y - this.radius < pitch.top) {
        this.y = pitch.top + this.radius;
        this.vy = Math.abs(this.vy) * 0.74;
      }
      if (this.y + this.radius > pitch.bottom) {
        this.y = pitch.bottom - this.radius;
        this.vy = -Math.abs(this.vy) * 0.74;
      }

      const inGoalMouth = this.y > pitch.goalTop + 4 && this.y < pitch.goalBottom - 4;

      if (!inGoalMouth) {
        if (this.x - this.radius < pitch.left) {
          this.x = pitch.left + this.radius;
          this.vx = Math.abs(this.vx) * 0.74;
        }
        if (this.x + this.radius > pitch.right) {
          this.x = pitch.right - this.radius;
          this.vx = -Math.abs(this.vx) * 0.74;
        }
      } else {
        this.x = clamp(this.x, pitch.left - pitch.goalDepth, pitch.right + pitch.goalDepth);
      }

      if (inGoalMouth && this.x < pitch.left - 3) game.scoreGoal("cpu");
      if (inGoalMouth && this.x > pitch.right + 3) game.scoreGoal("player");
    }
  }

  class Player {
    constructor({ x, y, color, glow, side, controlled = false }) {
      this.spawn = { x, y };
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = 26;
      this.color = color;
      this.glow = glow;
      this.side = side;
      this.controlled = controlled;
      this.facing = { x: side === "left" ? 1 : -1, y: 0 };
      this.stamina = 100;
      this.kickCooldown = 0;
      this.tackleCooldown = 0;
      this.tackleFlash = 0;
      this.aiDecisionTimer = 0;
      this.aiState = "CHASE_BALL";
      this.aiTarget = { x, y };
      this.shirtNumber = controlled ? "10" : "9";
    }

    reset() {
      this.x = this.spawn.x;
      this.y = this.spawn.y;
      this.vx = 0;
      this.vy = 0;
      this.stamina = 100;
      this.kickCooldown = 0;
      this.tackleCooldown = 0;
      this.tackleFlash = 0;
      this.facing = { x: this.side === "left" ? 1 : -1, y: 0 };
      this.aiState = "CHASE_BALL";
    }

    updateTimers(dt) {
      this.kickCooldown = Math.max(0, this.kickCooldown - dt);
      this.tackleCooldown = Math.max(0, this.tackleCooldown - dt);
      this.tackleFlash = Math.max(0, this.tackleFlash - dt);
      this.aiDecisionTimer = Math.max(0, this.aiDecisionTimer - dt);
    }

    applyMovement(dx, dy, dt, sprint = false, speedScale = 1) {
      const dir = normalize(dx, dy);
      const moving = Math.abs(dir.x) + Math.abs(dir.y) > 0.01;
      const canSprint = sprint && moving && this.stamina > 1;
      const maxSpeed = (canSprint ? 390 : 270) * speedScale;
      const acceleration = 1750 * speedScale;

      if (moving) {
        this.facing.x = lerp(this.facing.x, dir.x, clamp(dt * 9, 0, 1));
        this.facing.y = lerp(this.facing.y, dir.y, clamp(dt * 9, 0, 1));
        const facingNormal = normalize(this.facing.x, this.facing.y);
        this.facing = facingNormal;

        this.vx += dir.x * acceleration * dt;
        this.vy += dir.y * acceleration * dt;

        const speed = length(this.vx, this.vy);
        if (speed > maxSpeed) {
          this.vx = (this.vx / speed) * maxSpeed;
          this.vy = (this.vy / speed) * maxSpeed;
        }
      } else {
        const braking = Math.exp(-8.5 * dt);
        this.vx *= braking;
        this.vy *= braking;
      }

      if (canSprint) this.stamina = Math.max(0, this.stamina - 31 * dt);
      else this.stamina = Math.min(100, this.stamina + 22 * dt);

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.x = clamp(this.x, pitch.left + this.radius, pitch.right - this.radius);
      this.y = clamp(this.y, pitch.top + this.radius, pitch.bottom - this.radius);
    }

    updateControlled(dt, input, game) {
      let dx = 0;
      let dy = 0;
      if (input.isDown("KeyA", "ArrowLeft")) dx -= 1;
      if (input.isDown("KeyD", "ArrowRight")) dx += 1;
      if (input.isDown("KeyW", "ArrowUp")) dy -= 1;
      if (input.isDown("KeyS", "ArrowDown")) dy += 1;

      const sprint = input.isDown("ShiftLeft", "ShiftRight");
      this.applyMovement(dx, dy, dt, sprint);

      if (input.consume("KeyJ")) this.tryKick(game, 480, false);
      if (input.consume("KeyK")) this.tryKick(game, 850, true);
      if (input.consume("Space")) this.tryTackle(game);
    }

    updateAI(dt, game) {
      const ball = game.ball;
      const human = game.player;
      const ballDist = distance(this, ball);
      const humanHasBall = distance(human, ball) < 58 && length(ball.vx, ball.vy) < 520;
      const selfHasBall = ballDist < 58 && length(ball.vx, ball.vy) < 600;

      if (this.aiDecisionTimer <= 0) {
        this.aiDecisionTimer = 0.11 + Math.random() * 0.09;

        if (selfHasBall) {
          this.aiState = "ATTACK";
          const laneY = clamp(HEIGHT / 2 + (ball.y - HEIGHT / 2) * 0.32, pitch.goalTop + 35, pitch.goalBottom - 35);
          this.aiTarget = { x: pitch.left + 22, y: laneY };
        } else if (humanHasBall) {
          this.aiState = "DEFEND";
          const ownGoal = { x: pitch.right - 22, y: HEIGHT / 2 };
          this.aiTarget = {
            x: clamp(lerp(ball.x, ownGoal.x, 0.32), pitch.left + 100, pitch.right - 80),
            y: clamp(lerp(ball.y, ownGoal.y, 0.24), pitch.top + 60, pitch.bottom - 60)
          };
        } else {
          this.aiState = "CHASE_BALL";
          const lead = 0.13;
          this.aiTarget = {
            x: clamp(ball.x + ball.vx * lead, pitch.left + 30, pitch.right - 30),
            y: clamp(ball.y + ball.vy * lead, pitch.top + 30, pitch.bottom - 30)
          };
        }
      }

      const tx = this.aiTarget.x - this.x;
      const ty = this.aiTarget.y - this.y;
      const sprint = this.aiState === "CHASE_BALL" && ballDist > 240;
      this.applyMovement(tx, ty, dt, sprint, 0.95);

      if (selfHasBall) {
        const goalCenter = { x: pitch.left - 10, y: HEIGHT / 2 };
        const goalDistance = Math.hypot(this.x - goalCenter.x, this.y - goalCenter.y);
        const aligned = Math.abs(this.y - HEIGHT / 2) < 175;
        if ((goalDistance < 390 && aligned) || goalDistance < 245) {
          const aimY = HEIGHT / 2 + (Math.random() - 0.5) * 115;
          this.tryKickAt(game, pitch.left - 40, aimY, 790 + Math.random() * 90);
        }
      }

      if (humanHasBall && distance(this, human) < 72 && this.tackleCooldown <= 0 && Math.random() < dt * 2.7) {
        this.tryTackle(game);
      }
    }

    tryKick(game, power, assistedShot) {
      if (this.kickCooldown > 0) return false;
      const ball = game.ball;
      const d = distance(this, ball);
      if (d > this.radius + ball.radius + 32) return false;

      let dx = this.facing.x;
      let dy = this.facing.y;

      if (assistedShot && this.controlled) {
        const goalX = pitch.right + 20;
        const goalY = clamp(ball.y + this.facing.y * 90, pitch.goalTop + 30, pitch.goalBottom - 30);
        const aim = normalize(goalX - ball.x, goalY - ball.y);
        const facing = normalize(this.facing.x, this.facing.y);
        const towardGoal = facing.x > 0.2;
        if (towardGoal) {
          dx = lerp(facing.x, aim.x, 0.42);
          dy = lerp(facing.y, aim.y, 0.42);
        }
      }

      const originOffset = this.radius + ball.radius + 5;
      const n = normalize(dx, dy);
      ball.x = this.x + n.x * originOffset;
      ball.y = this.y + n.y * originOffset;
      ball.kick(n.x, n.y, power);
      this.kickCooldown = assistedShot ? 0.42 : 0.25;
      game.audio.kick(power / 850);
      game.spawnImpact(ball.x, ball.y, this.glow, assistedShot ? 12 : 7);
      return true;
    }

    tryKickAt(game, targetX, targetY, power) {
      if (this.kickCooldown > 0) return false;
      const ball = game.ball;
      if (distance(this, ball) > this.radius + ball.radius + 34) return false;
      const dir = normalize(targetX - ball.x, targetY - ball.y);
      this.facing = dir;
      ball.x = this.x + dir.x * (this.radius + ball.radius + 5);
      ball.y = this.y + dir.y * (this.radius + ball.radius + 5);
      ball.kick(dir.x, dir.y, power);
      this.kickCooldown = 0.46;
      game.audio.kick(power / 880);
      game.spawnImpact(ball.x, ball.y, this.glow, 10);
      return true;
    }

    tryTackle(game) {
      if (this.tackleCooldown > 0) return false;
      this.tackleCooldown = 0.85;
      this.tackleFlash = 0.16;
      const f = normalize(this.facing.x, this.facing.y);
      this.vx += f.x * 195;
      this.vy += f.y * 195;

      const ball = game.ball;
      if (distance(this, ball) < 82) {
        const direction = normalize(ball.x - this.x + f.x * 20, ball.y - this.y + f.y * 20);
        ball.vx += direction.x * 480;
        ball.vy += direction.y * 480;
        game.spawnImpact(ball.x, ball.y, this.glow, 8);
      }

      const opponent = this.controlled ? game.cpu : game.player;
      if (distance(this, opponent) < this.radius + opponent.radius + 22) {
        opponent.vx += f.x * 130;
        opponent.vy += f.y * 130;
      }

      game.audio.tackle();
      return true;
    }

    influenceBall(ball, dt) {
      const dx = ball.x - this.x;
      const dy = ball.y - this.y;
      const d = Math.hypot(dx, dy);
      const minDistance = this.radius + ball.radius;

      if (d > 0.001 && d < minDistance) {
        const n = { x: dx / d, y: dy / d };
        const overlap = minDistance - d;
        ball.x += n.x * overlap;
        ball.y += n.y * overlap;
        const relative = (this.vx - ball.vx) * n.x + (this.vy - ball.vy) * n.y;
        if (relative > 0) {
          ball.vx += n.x * relative * 0.68;
          ball.vy += n.y * relative * 0.68;
        }
      }

      if (d < 56 && this.kickCooldown <= 0 && length(ball.vx, ball.vy) < 360) {
        const f = normalize(this.facing.x, this.facing.y);
        const targetX = this.x + f.x * 44;
        const targetY = this.y + f.y * 44;
        const follow = this.controlled ? 10.5 : 8.8;
        ball.vx += (targetX - ball.x) * follow * dt * 16;
        ball.vy += (targetY - ball.y) * follow * dt * 16;
        ball.vx += this.vx * dt * 8;
        ball.vy += this.vy * dt * 8;
      }
    }
  }

  class Particle {
    constructor(x, y, color, speed) {
      const a = Math.random() * TAU;
      this.x = x;
      this.y = y;
      this.vx = Math.cos(a) * speed * (0.45 + Math.random() * 0.75);
      this.vy = Math.sin(a) * speed * (0.45 + Math.random() * 0.75);
      this.life = 0.32 + Math.random() * 0.34;
      this.maxLife = this.life;
      this.size = 2 + Math.random() * 4;
      this.color = color;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.exp(-3 * dt);
      this.vy *= Math.exp(-3 * dt);
      this.life -= dt;
    }
  }

  class Game {
    constructor() {
      this.input = new Input();
      this.audio = new AudioManager();
      this.ball = new Ball();
      this.player = new Player({
        x: WIDTH * 0.32,
        y: HEIGHT / 2,
        color: "#27bfff",
        glow: "#52d9ff",
        side: "left",
        controlled: true
      });
      this.cpu = new Player({
        x: WIDTH * 0.68,
        y: HEIGHT / 2,
        color: "#ff4966",
        glow: "#ff627a",
        side: "right"
      });

      this.playerScore = 0;
      this.cpuScore = 0;
      this.timeLeft = MATCH_SECONDS;
      this.state = "ready";
      this.previousState = "playing";
      this.stateTimer = 1.35;
      this.lastTime = performance.now();
      this.particles = [];
      this.bannerTimer = 0;
      this.flash = 0;
      this.goalScoredThisFrame = false;

      this.bindUI();
      this.updateUI();
      this.showBanner("KICK OFF", "WASD / 矢印キーで移動", "READY", 1.35);
      requestAnimationFrame((time) => this.loop(time));
    }

    bindUI() {
      const unlock = () => this.audio.ensureContext();
      window.addEventListener("pointerdown", unlock, { once: true });
      window.addEventListener("keydown", unlock, { once: true });

      ui.soundButton.addEventListener("click", () => {
        this.audio.enabled = !this.audio.enabled;
        ui.soundButton.textContent = this.audio.enabled ? "SOUND ON" : "SOUND OFF";
        ui.soundButton.setAttribute("aria-pressed", String(this.audio.enabled));
        if (this.audio.enabled) this.audio.tone(440, 0.07, "sine", 0.025, 550);
      });
    }

    resetPositions() {
      this.ball.reset();
      this.player.reset();
      this.cpu.reset();
    }

    restartMatch() {
      this.playerScore = 0;
      this.cpuScore = 0;
      this.timeLeft = MATCH_SECONDS;
      this.state = "ready";
      this.stateTimer = 1.1;
      this.particles = [];
      this.flash = 0;
      this.resetPositions();
      this.showBanner("KICK OFF", "先にゴールを奪え", "NEW MATCH", 1.1);
      this.updateUI();
    }

    scoreGoal(team) {
      if (this.state !== "playing" || this.goalScoredThisFrame) return;
      this.goalScoredThisFrame = true;
      if (team === "player") this.playerScore += 1;
      else this.cpuScore += 1;

      this.state = "goal";
      this.stateTimer = 1.45;
      this.ball.vx *= 0.22;
      this.ball.vy *= 0.22;
      this.flash = 0.24;
      this.audio.goal();

      const playerGoal = team === "player";
      const x = playerGoal ? pitch.right : pitch.left;
      for (let i = 0; i < 34; i += 1) {
        this.particles.push(new Particle(x, this.ball.y, playerGoal ? "#52d9ff" : "#ff627a", 220 + Math.random() * 250));
      }

      this.showBanner(playerGoal ? "GOAL!" : "CPU GOAL", playerGoal ? "ナイスシュート" : "すぐ取り返そう", playerGoal ? "YOU SCORED" : "CONCEDED", 1.3);
      this.updateUI();
    }

    endMatch() {
      if (this.state === "over") return;
      this.state = "over";
      this.timeLeft = 0;
      this.audio.finalWhistle();

      let title = "DRAW";
      let hint = "Rキーで再試合";
      let kicker = "FULL TIME";
      if (this.playerScore > this.cpuScore) {
        title = "YOU WIN";
        hint = "勝利！ Rキーで再試合";
        kicker = "VICTORY";
      } else if (this.cpuScore > this.playerScore) {
        title = "CPU WINS";
        hint = "Rキーでリベンジ";
        kicker = "FULL TIME";
      }
      this.showBanner(title, hint, kicker, Infinity);
      this.updateUI();
    }

    togglePause() {
      if (this.state === "over" || this.state === "ready" || this.state === "goal") return;
      if (this.state === "paused") {
        this.state = this.previousState || "playing";
        this.hideBanner();
      } else {
        this.previousState = this.state;
        this.state = "paused";
        this.showBanner("PAUSED", "P / ESCで再開", "MATCH PAUSED", Infinity);
      }
      this.updateUI();
    }

    showBanner(title, hint, kicker, duration = 1) {
      ui.bannerTitle.textContent = title;
      ui.bannerHint.textContent = hint;
      const kickerElement = ui.banner.querySelector(".banner-kicker");
      if (kickerElement) kickerElement.textContent = kicker;
      ui.banner.classList.add("is-visible");
      this.bannerTimer = duration;
    }

    hideBanner() {
      ui.banner.classList.remove("is-visible");
      this.bannerTimer = 0;
    }

    spawnImpact(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        this.particles.push(new Particle(x, y, color, 95 + Math.random() * 175));
      }
    }

    handlePlayerCollision() {
      const dx = this.cpu.x - this.player.x;
      const dy = this.cpu.y - this.player.y;
      const d = Math.hypot(dx, dy);
      const minDistance = this.cpu.radius + this.player.radius;
      if (d > 0.001 && d < minDistance) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = minDistance - d;
        this.player.x -= nx * overlap * 0.5;
        this.player.y -= ny * overlap * 0.5;
        this.cpu.x += nx * overlap * 0.5;
        this.cpu.y += ny * overlap * 0.5;
        this.player.vx -= nx * 22;
        this.player.vy -= ny * 22;
        this.cpu.vx += nx * 22;
        this.cpu.vy += ny * 22;
      }
    }

    update(dt) {
      this.goalScoredThisFrame = false;

      if (this.input.consume("KeyR")) {
        this.restartMatch();
        return;
      }
      if (this.input.consume("KeyP", "Escape")) this.togglePause();
      if (this.state === "paused" || this.state === "over") return;

      this.player.updateTimers(dt);
      this.cpu.updateTimers(dt);
      this.flash = Math.max(0, this.flash - dt);

      for (const particle of this.particles) particle.update(dt);
      this.particles = this.particles.filter((particle) => particle.life > 0);

      if (Number.isFinite(this.bannerTimer) && this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.hideBanner();
      }

      if (this.state === "ready") {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = "playing";
          this.hideBanner();
        }
        return;
      }

      if (this.state === "goal") {
        this.ball.update(dt, this);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.resetPositions();
          this.state = "ready";
          this.stateTimer = 0.85;
          this.showBanner("KICK OFF", "試合再開", "READY", 0.78);
        }
        return;
      }

      if (this.state !== "playing") return;

      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.endMatch();
        return;
      }

      this.player.updateControlled(dt, this.input, this);
      this.cpu.updateAI(dt, this);
      this.handlePlayerCollision();
      this.player.influenceBall(this.ball, dt);
      this.cpu.influenceBall(this.ball, dt);
      this.ball.update(dt, this);

      this.player.x = clamp(this.player.x, pitch.left + this.player.radius, pitch.right - this.player.radius);
      this.player.y = clamp(this.player.y, pitch.top + this.player.radius, pitch.bottom - this.player.radius);
      this.cpu.x = clamp(this.cpu.x, pitch.left + this.cpu.radius, pitch.right - this.cpu.radius);
      this.cpu.y = clamp(this.cpu.y, pitch.top + this.cpu.radius, pitch.bottom - this.cpu.radius);
    }

    updateUI() {
      ui.playerScore.textContent = String(this.playerScore);
      ui.cpuScore.textContent = String(this.cpuScore);
      const seconds = Math.max(0, Math.ceil(this.timeLeft));
      const minutes = Math.floor(seconds / 60);
      const remainder = seconds % 60;
      ui.clock.textContent = `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;

      const stamina = Math.round(this.player.stamina);
      ui.staminaFill.style.width = `${stamina}%`;
      ui.staminaText.textContent = `${stamina}%`;

      let status = this.cpu.aiState.replaceAll("_", " ");
      if (this.state === "ready") status = "KICK OFF";
      if (this.state === "goal") status = "GOAL";
      if (this.state === "paused") status = "PAUSED";
      if (this.state === "over") status = "FULL TIME";
      ui.statusText.textContent = status;
    }

    drawPitch() {
      const gradient = ctx.createLinearGradient(0, pitch.top, 0, pitch.bottom);
      gradient.addColorStop(0, "#13733c");
      gradient.addColorStop(1, "#0b542e");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const stripeWidth = (pitch.right - pitch.left) / 10;
      for (let i = 0; i < 10; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.026)" : "rgba(0,0,0,0.025)";
        ctx.fillRect(pitch.left + i * stripeWidth, pitch.top, stripeWidth, pitch.bottom - pitch.top);
      }

      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(0, 0, pitch.left, HEIGHT);
      ctx.fillRect(pitch.right, 0, WIDTH - pitch.right, HEIGHT);
      ctx.fillRect(0, 0, WIDTH, pitch.top);
      ctx.fillRect(0, pitch.bottom, WIDTH, HEIGHT - pitch.bottom);

      ctx.strokeStyle = "rgba(226,255,239,0.72)";
      ctx.lineWidth = 4;
      ctx.strokeRect(pitch.left, pitch.top, pitch.right - pitch.left, pitch.bottom - pitch.top);

      ctx.beginPath();
      ctx.moveTo(WIDTH / 2, pitch.top);
      ctx.lineTo(WIDTH / 2, pitch.bottom);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2, 90, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = "rgba(240,255,246,0.92)";
      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2, 5, 0, TAU);
      ctx.fill();

      const boxWidth = 185;
      const boxHeight = 345;
      ctx.strokeRect(pitch.left, HEIGHT / 2 - boxHeight / 2, boxWidth, boxHeight);
      ctx.strokeRect(pitch.right - boxWidth, HEIGHT / 2 - boxHeight / 2, boxWidth, boxHeight);

      const sixWidth = 78;
      const sixHeight = 210;
      ctx.strokeRect(pitch.left, HEIGHT / 2 - sixHeight / 2, sixWidth, sixHeight);
      ctx.strokeRect(pitch.right - sixWidth, HEIGHT / 2 - sixHeight / 2, sixWidth, sixHeight);

      ctx.beginPath();
      ctx.arc(pitch.left + 125, HEIGHT / 2, 5, 0, TAU);
      ctx.arc(pitch.right - 125, HEIGHT / 2, 5, 0, TAU);
      ctx.fill();

      this.drawGoal(pitch.left, -1);
      this.drawGoal(pitch.right, 1);
    }

    drawGoal(x, direction) {
      const outerX = x + direction * pitch.goalDepth;
      ctx.save();
      ctx.strokeStyle = "rgba(238,255,246,0.9)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, pitch.goalTop);
      ctx.lineTo(outerX, pitch.goalTop);
      ctx.lineTo(outerX, pitch.goalBottom);
      ctx.lineTo(x, pitch.goalBottom);
      ctx.stroke();

      ctx.strokeStyle = "rgba(238,255,246,0.18)";
      ctx.lineWidth = 1;
      for (let y = pitch.goalTop + 15; y < pitch.goalBottom; y += 15) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(outerX, y);
        ctx.stroke();
      }
      const start = Math.min(x, outerX);
      const end = Math.max(x, outerX);
      for (let gx = start + 10; gx < end; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, pitch.goalTop);
        ctx.lineTo(gx, pitch.goalBottom);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawPlayer(player) {
      ctx.save();
      ctx.translate(player.x, player.y);

      ctx.fillStyle = "rgba(0,0,0,0.23)";
      ctx.beginPath();
      ctx.ellipse(5, player.radius + 13, player.radius * 0.85, 10, 0, 0, TAU);
      ctx.fill();

      ctx.shadowColor = player.glow;
      ctx.shadowBlur = player.tackleFlash > 0 ? 36 : 18;
      const bodyGradient = ctx.createRadialGradient(-8, -10, 3, 0, 0, player.radius + 8);
      bodyGradient.addColorStop(0, "rgba(255,255,255,0.42)");
      bodyGradient.addColorStop(0.18, player.color);
      bodyGradient.addColorStop(1, player.controlled ? "#0875a6" : "#ad1d39");
      ctx.fillStyle = bodyGradient;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, TAU);
      ctx.fill();

      ctx.shadowBlur = 0;
      const f = normalize(player.facing.x, player.facing.y);
      ctx.strokeStyle = "rgba(255,255,255,0.88)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(f.x * 9, f.y * 9);
      ctx.lineTo(f.x * 23, f.y * 23);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 14px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(player.shirtNumber, -f.x * 5, -f.y * 5);

      if (player.controlled) {
        ctx.fillStyle = "#e8fff0";
        ctx.beginPath();
        ctx.moveTo(0, -player.radius - 17);
        ctx.lineTo(-7, -player.radius - 29);
        ctx.lineTo(7, -player.radius - 29);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawBall() {
      const ball = this.ball;
      for (const point of ball.trail) {
        const alpha = clamp(point.life / 0.22, 0, 1) * 0.12;
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.radius * (0.5 + alpha), 0, TAU);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.ellipse(5, ball.radius + 13, ball.radius * 0.9, 7, 0, 0, TAU);
      ctx.fill();

      ctx.rotate(ball.spin);
      ctx.shadowColor = "rgba(255,255,255,0.5)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#f7fff9";
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#13231a";
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + i * TAU / 5;
        const r = i % 2 === 0 ? 6.2 : 5.4;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(19,35,26,0.42)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const a = i * TAU / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawParticles() {
      for (const particle of this.particles) {
        const alpha = clamp(particle.life / particle.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        ctx.shadowColor = particle.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * alpha, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    render() {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      this.drawPitch();
      this.drawParticles();
      this.drawPlayer(this.player);
      this.drawPlayer(this.cpu);
      this.drawBall();

      if (this.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${clamp(this.flash * 1.6, 0, 0.25)})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }

      const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.22, WIDTH / 2, HEIGHT / 2, WIDTH * 0.72);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    loop(now) {
      const dt = clamp((now - this.lastTime) / 1000, 0, 1 / 20);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.updateUI();
      this.input.endFrame();
      requestAnimationFrame((time) => this.loop(time));
    }
  }

  new Game();
})();
