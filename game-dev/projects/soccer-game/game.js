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
  const MATCH_SECONDS = 120;
  const TAU = Math.PI * 2;
  const TEAM_BLUE = "blue";
  const TEAM_RED = "red";

  const pitch = {
    left: 72,
    right: WIDTH - 72,
    top: 54,
    bottom: HEIGHT - 54,
    goalTop: HEIGHT / 2 - 92,
    goalBottom: HEIGHT / 2 + 92,
    goalDepth: 46,
    penaltyDepth: 190,
    penaltyHalfHeight: 172
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const length = (x, y) => Math.hypot(x, y);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const normalize = (x, y) => {
    const m = Math.hypot(x, y);
    return m > 0.0001 ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  };
  const dot = (ax, ay, bx, by) => ax * bx + ay * by;
  const remap = (value, inMin, inMax, outMin, outMax) => {
    const t = clamp((value - inMin) / Math.max(0.0001, inMax - inMin), 0, 1);
    return lerp(outMin, outMax, t);
  };
  const teamDirection = (team) => team === TEAM_BLUE ? 1 : -1;
  const opponentTeam = (team) => team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE;

  class Input {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this.gamepadDown = new Set();
      this.gamepadPressed = new Set();
      this.gamepadReleased = new Set();
      this.moveX = 0;
      this.moveY = 0;
      this.blocked = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"]);

      window.addEventListener("keydown", (event) => {
        if (this.blocked.has(event.code)) event.preventDefault();
        if (!this.down.has(event.code)) this.pressed.add(event.code);
        this.down.add(event.code);
      }, { passive: false });

      window.addEventListener("keyup", (event) => {
        if (this.blocked.has(event.code)) event.preventDefault();
        this.down.delete(event.code);
        this.released.add(event.code);
      }, { passive: false });

      window.addEventListener("blur", () => {
        this.down.clear();
        this.pressed.clear();
        this.released.clear();
      });
    }

    pollGamepad() {
      this.gamepadPressed.clear();
      this.gamepadReleased.clear();
      this.moveX = 0;
      this.moveY = 0;

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads || []).find(Boolean);
      if (!pad) return;

      const deadzone = 0.16;
      const ax = Math.abs(pad.axes[0] || 0) > deadzone ? pad.axes[0] : 0;
      const ay = Math.abs(pad.axes[1] || 0) > deadzone ? pad.axes[1] : 0;
      this.moveX = ax;
      this.moveY = ay;

      for (let i = 0; i < pad.buttons.length; i += 1) {
        const key = `GP${i}`;
        const now = pad.buttons[i].pressed || pad.buttons[i].value > 0.45;
        const was = this.gamepadDown.has(key);
        if (now && !was) this.gamepadPressed.add(key);
        if (!now && was) this.gamepadReleased.add(key);
        if (now) this.gamepadDown.add(key);
        else this.gamepadDown.delete(key);
      }
    }

    isDown(...codes) {
      return codes.some((code) => this.down.has(code) || this.gamepadDown.has(code));
    }

    consume(...codes) {
      for (const code of codes) {
        if (this.pressed.has(code)) {
          this.pressed.delete(code);
          return true;
        }
        if (this.gamepadPressed.has(code)) {
          this.gamepadPressed.delete(code);
          return true;
        }
      }
      return false;
    }

    consumeRelease(...codes) {
      for (const code of codes) {
        if (this.released.has(code)) {
          this.released.delete(code);
          return true;
        }
        if (this.gamepadReleased.has(code)) {
          this.gamepadReleased.delete(code);
          return true;
        }
      }
      return false;
    }

    movement() {
      let x = this.moveX;
      let y = this.moveY;
      if (this.isDown("KeyA", "ArrowLeft")) x -= 1;
      if (this.isDown("KeyD", "ArrowRight")) x += 1;
      if (this.isDown("KeyW", "ArrowUp")) y -= 1;
      if (this.isDown("KeyS", "ArrowDown")) y += 1;
      const n = normalize(x, y);
      return Math.abs(x) + Math.abs(y) > 0.01 ? n : { x: 0, y: 0 };
    }

    endFrame() {
      this.pressed.clear();
      this.released.clear();
      this.gamepadPressed.clear();
      this.gamepadReleased.clear();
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
      oscillator.stop(now + duration + 0.03);
    }

    kick(strength = 1) {
      this.tone(100 + strength * 45, 0.085, "triangle", 0.028 + strength * 0.02, 54);
    }

    pass() {
      this.tone(155, 0.055, "triangle", 0.025, 85);
    }

    tackle() {
      this.tone(76, 0.08, "square", 0.025, 42);
    }

    save() {
      this.tone(185, 0.09, "square", 0.035, 92);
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
      this.radius = 13;
      this.reset();
    }

    reset() {
      this.x = WIDTH / 2;
      this.y = HEIGHT / 2;
      this.vx = 0;
      this.vy = 0;
      this.spin = 0;
      this.curve = 0;
      this.trail = [];
      this.lastTouchTeam = null;
      this.lastTouchPlayerId = null;
      this.passContext = null;
      this.freeze = 0;
    }

    speed() {
      return length(this.vx, this.vy);
    }

    kick(dx, dy, power, { curve = 0, team = null, playerId = null, passContext = null } = {}) {
      const n = normalize(dx, dy);
      this.vx = n.x * power;
      this.vy = n.y * power;
      this.curve = curve;
      this.spin += curve * 0.6 + power * 0.0006;
      this.lastTouchTeam = team;
      this.lastTouchPlayerId = playerId;
      this.passContext = passContext;
      this.freeze = 0;
    }

    update(dt, game) {
      if (this.freeze > 0) {
        this.freeze = Math.max(0, this.freeze - dt);
        return;
      }

      const speed = this.speed();
      if (speed > 80) {
        this.trail.push({ x: this.x, y: this.y, life: 0.18 });
        if (this.trail.length > 18) this.trail.shift();
      }
      for (const point of this.trail) point.life -= dt;
      this.trail = this.trail.filter((point) => point.life > 0);

      if (Math.abs(this.curve) > 0.001 && speed > 150) {
        const nx = this.vx / speed;
        const ny = this.vy / speed;
        this.vx += -ny * this.curve * dt;
        this.vy += nx * this.curve * dt;
        this.curve *= Math.exp(-2.2 * dt);
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin += speed * 0.0045 * dt;

      const drag = Math.exp(-(speed > 620 ? 0.62 : 1.08) * dt);
      this.vx *= drag;
      this.vy *= drag;
      if (Math.abs(this.vx) < 0.8) this.vx = 0;
      if (Math.abs(this.vy) < 0.8) this.vy = 0;

      if (this.y - this.radius < pitch.top) {
        this.y = pitch.top + this.radius;
        this.vy = Math.abs(this.vy) * 0.58;
        this.curve *= 0.6;
      }
      if (this.y + this.radius > pitch.bottom) {
        this.y = pitch.bottom - this.radius;
        this.vy = -Math.abs(this.vy) * 0.58;
        this.curve *= 0.6;
      }

      const inGoalMouth = this.y > pitch.goalTop + 3 && this.y < pitch.goalBottom - 3;
      if (!inGoalMouth) {
        if (this.x - this.radius < pitch.left) {
          this.x = pitch.left + this.radius;
          this.vx = Math.abs(this.vx) * 0.56;
        }
        if (this.x + this.radius > pitch.right) {
          this.x = pitch.right - this.radius;
          this.vx = -Math.abs(this.vx) * 0.56;
        }
      } else {
        this.x = clamp(this.x, pitch.left - pitch.goalDepth, pitch.right + pitch.goalDepth);
      }

      if (inGoalMouth && this.x < pitch.left - 3) game.scoreGoal(TEAM_RED);
      if (inGoalMouth && this.x > pitch.right + 3) game.scoreGoal(TEAM_BLUE);
    }
  }

  class Footballer {
    constructor(config) {
      Object.assign(this, config);
      this.spawn = { x: config.x, y: config.y };
      this.home = { x: config.x, y: config.y };
      this.vx = 0;
      this.vy = 0;
      this.radius = config.keeper ? 23 : 20;
      this.facing = { x: teamDirection(config.team), y: 0 };
      this.stamina = 100;
      this.kickCooldown = 0;
      this.tackleCooldown = 0;
      this.recovery = 0;
      this.touchCooldown = 0;
      this.aiDecisionTimer = 0;
      this.aiActionCooldown = 0;
      this.aiTarget = { x: config.x, y: config.y };
      this.aiState = config.keeper ? "KEEP" : "SHAPE";
      this.tackleFlash = 0;
      this.lastControlTime = 0;
    }

    reset() {
      this.x = this.spawn.x;
      this.y = this.spawn.y;
      this.vx = 0;
      this.vy = 0;
      this.facing = { x: teamDirection(this.team), y: 0 };
      this.stamina = 100;
      this.kickCooldown = 0;
      this.tackleCooldown = 0;
      this.recovery = 0;
      this.touchCooldown = 0;
      this.aiDecisionTimer = 0;
      this.aiActionCooldown = 0;
      this.aiTarget = { ...this.spawn };
      this.aiState = this.keeper ? "KEEP" : "SHAPE";
      this.tackleFlash = 0;
    }

    updateTimers(dt) {
      this.kickCooldown = Math.max(0, this.kickCooldown - dt);
      this.tackleCooldown = Math.max(0, this.tackleCooldown - dt);
      this.recovery = Math.max(0, this.recovery - dt);
      this.touchCooldown = Math.max(0, this.touchCooldown - dt);
      this.aiDecisionTimer = Math.max(0, this.aiDecisionTimer - dt);
      this.aiActionCooldown = Math.max(0, this.aiActionCooldown - dt);
      this.tackleFlash = Math.max(0, this.tackleFlash - dt);
    }

    movementSpeed(closeControl = false, sprint = false) {
      const paceScale = remap(this.stats.pace, 50, 95, 0.86, 1.12);
      const staminaScale = remap(this.stamina, 0, 100, 0.86, 1);
      if (closeControl) return 230 * paceScale * staminaScale;
      if (sprint) return 350 * paceScale * staminaScale;
      return 270 * paceScale * staminaScale;
    }

    applyMovement(dx, dy, dt, { sprint = false, closeControl = false, speedScale = 1 } = {}) {
      if (this.recovery > 0) {
        this.vx *= Math.exp(-8 * dt);
        this.vy *= Math.exp(-8 * dt);
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.keepInsidePitch();
        return;
      }

      const dir = normalize(dx, dy);
      const moving = Math.abs(dir.x) + Math.abs(dir.y) > 0.01;
      const canSprint = sprint && moving && !closeControl && this.stamina > 2;
      const maxSpeed = this.movementSpeed(closeControl, canSprint) * speedScale;
      const acceleration = (closeControl ? 2200 : 1850) * speedScale;

      if (moving) {
        const facingBlend = closeControl ? 15 : 10;
        this.facing.x = lerp(this.facing.x, dir.x, clamp(dt * facingBlend, 0, 1));
        this.facing.y = lerp(this.facing.y, dir.y, clamp(dt * facingBlend, 0, 1));
        this.facing = normalize(this.facing.x, this.facing.y);

        this.vx += dir.x * acceleration * dt;
        this.vy += dir.y * acceleration * dt;
        const speed = length(this.vx, this.vy);
        if (speed > maxSpeed) {
          this.vx = (this.vx / speed) * maxSpeed;
          this.vy = (this.vy / speed) * maxSpeed;
        }
      } else {
        const braking = Math.exp(-(closeControl ? 12 : 9) * dt);
        this.vx *= braking;
        this.vy *= braking;
      }

      if (canSprint) this.stamina = Math.max(0, this.stamina - 23 * dt);
      else this.stamina = Math.min(100, this.stamina + (closeControl ? 24 : 18) * dt);

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.keepInsidePitch();
    }

    keepInsidePitch() {
      const pad = this.radius + 2;
      this.x = clamp(this.x, pitch.left + pad, pitch.right - pad);
      this.y = clamp(this.y, pitch.top + pad, pitch.bottom - pad);
    }

    controlsBall(ball) {
      const reach = this.keeper ? 49 : 44;
      return distance(this, ball) < reach && ball.speed() < (this.keeper ? 650 : 470);
    }

    canKick(ball, bonus = 0) {
      return this.kickCooldown <= 0 && distance(this, ball) < this.radius + ball.radius + 25 + bonus;
    }

    trapBall(ball, dt, closeControl = false) {
      if (this.touchCooldown > 0) return;
      const d = distance(this, ball);
      const touchRange = this.radius + ball.radius + 15;
      if (d > touchRange) return;

      const speed = ball.speed();
      const incoming = normalize(-ball.vx, -ball.vy);
      const facing = normalize(this.facing.x, this.facing.y);
      const bodyReady = remap(dot(incoming.x, incoming.y, facing.x, facing.y), -1, 1, 0.7, 1.08);
      const control = remap(this.stats.control, 50, 95, 0.72, 0.93);
      const sprintPenalty = length(this.vx, this.vy) > 310 ? 0.82 : 1;
      const closeBonus = closeControl ? 1.12 : 1;
      const damping = clamp(control * bodyReady * sprintPenalty * closeBonus, 0.5, 0.97);

      if (speed > 260) {
        ball.vx *= 1 - damping * 0.72;
        ball.vy *= 1 - damping * 0.72;
        ball.vx += this.vx * 0.26;
        ball.vy += this.vy * 0.26;
        this.touchCooldown = 0.08;
      }
    }

    dribbleInfluence(ball, dt, closeControl = false) {
      const d = distance(this, ball);
      if (d > 56 || this.kickCooldown > 0 || ball.speed() > 470) return;
      const f = normalize(this.facing.x, this.facing.y);
      const speed = length(this.vx, this.vy);
      const controlFactor = remap(this.stats.control, 50, 95, 0.84, 1.18);
      const touchDistance = closeControl ? 31 : clamp(35 + speed * 0.035, 35, 48);
      const targetX = this.x + f.x * touchDistance;
      const targetY = this.y + f.y * touchDistance;
      const follow = (closeControl ? 14 : 10) * controlFactor;
      ball.vx += (targetX - ball.x) * follow * dt * 12;
      ball.vy += (targetY - ball.y) * follow * dt * 12;
      ball.vx += this.vx * dt * (closeControl ? 6 : 7.5);
      ball.vy += this.vy * dt * (closeControl ? 6 : 7.5);
      ball.lastTouchTeam = this.team;
      ball.lastTouchPlayerId = this.id;
    }
  }

  class Particle {
    constructor(x, y, color, speed) {
      const a = Math.random() * TAU;
      this.x = x;
      this.y = y;
      this.vx = Math.cos(a) * speed * (0.45 + Math.random() * 0.75);
      this.vy = Math.sin(a) * speed * (0.45 + Math.random() * 0.75);
      this.life = 0.28 + Math.random() * 0.34;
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
      this.players = [];
      this.playerScore = 0;
      this.cpuScore = 0;
      this.timeLeft = MATCH_SECONDS;
      this.state = "ready";
      this.previousState = "playing";
      this.stateTimer = 1.3;
      this.lastTime = performance.now();
      this.particles = [];
      this.bannerTimer = 0;
      this.flash = 0;
      this.goalScoredThisFrame = false;
      this.controlledId = "B3";
      this.shotCharge = 0;
      this.shotCharging = false;
      this.queuedAction = null;
      this.possession = { blue: 0, red: 0 };
      this.stats = {
        blue: { passesAttempted: 0, passesCompleted: 0, shots: 0, tackles: 0, saves: 0 },
        red: { passesAttempted: 0, passesCompleted: 0, shots: 0, tackles: 0, saves: 0 }
      };
      this.lastPossessionTeam = null;
      this.lastPass = null;
      this.debug = false;

      this.createTeams();
      this.bindUI();
      this.updateUI();
      this.showBanner("KICK OFF", "4+GK vs 4+GK / Qで選手切替", "NEXT-GEN CORE", 1.3);
      requestAnimationFrame((time) => this.loop(time));
    }

    createTeams() {
      const blue = [
        { id: "BGK", number: "1", role: "GK", x: 112, y: HEIGHT / 2, keeper: true, stats: { pace: 58, control: 70, passing: 76, shooting: 25, defending: 90 } },
        { id: "B2", number: "4", role: "ANCHOR", x: 320, y: HEIGHT / 2, stats: { pace: 72, control: 75, passing: 80, shooting: 58, defending: 88 } },
        { id: "B3", number: "8", role: "PLAYMAKER", x: 490, y: 245, stats: { pace: 80, control: 91, passing: 94, shooting: 77, defending: 70 } },
        { id: "B4", number: "11", role: "WINGER", x: 500, y: 475, stats: { pace: 93, control: 89, passing: 84, shooting: 80, defending: 58 } },
        { id: "B5", number: "9", role: "STRIKER", x: 690, y: HEIGHT / 2, stats: { pace: 88, control: 86, passing: 76, shooting: 94, defending: 52 } }
      ];
      const red = [
        { id: "RGK", number: "1", role: "GK", x: WIDTH - 112, y: HEIGHT / 2, keeper: true, stats: { pace: 58, control: 70, passing: 76, shooting: 25, defending: 90 } },
        { id: "R2", number: "4", role: "ANCHOR", x: WIDTH - 320, y: HEIGHT / 2, stats: { pace: 72, control: 75, passing: 80, shooting: 58, defending: 88 } },
        { id: "R3", number: "8", role: "PLAYMAKER", x: WIDTH - 490, y: 245, stats: { pace: 80, control: 91, passing: 94, shooting: 77, defending: 70 } },
        { id: "R4", number: "11", role: "WINGER", x: WIDTH - 500, y: 475, stats: { pace: 93, control: 89, passing: 84, shooting: 80, defending: 58 } },
        { id: "R5", number: "9", role: "STRIKER", x: WIDTH - 690, y: HEIGHT / 2, stats: { pace: 88, control: 86, passing: 76, shooting: 94, defending: 52 } }
      ];

      for (const p of blue) {
        this.players.push(new Footballer({
          ...p,
          team: TEAM_BLUE,
          color: "#27bfff",
          glow: "#52d9ff"
        }));
      }
      for (const p of red) {
        this.players.push(new Footballer({
          ...p,
          team: TEAM_RED,
          color: "#ff4966",
          glow: "#ff627a"
        }));
      }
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

    teamPlayers(team, includeKeeper = true) {
      return this.players.filter((p) => p.team === team && (includeKeeper || !p.keeper));
    }

    controlledPlayer() {
      return this.players.find((p) => p.id === this.controlledId) || this.players.find((p) => p.team === TEAM_BLUE && !p.keeper);
    }

    nearestPlayer(team, target, { includeKeeper = false, excludeId = null } = {}) {
      let best = null;
      let bestD = Infinity;
      for (const p of this.players) {
        if (p.team !== team || (!includeKeeper && p.keeper) || p.id === excludeId) continue;
        const d = distance(p, target);
        if (d < bestD) {
          best = p;
          bestD = d;
        }
      }
      return best;
    }

    ownerCandidate() {
      const candidates = this.players
        .filter((p) => distance(p, this.ball) < (p.keeper ? 48 : 43))
        .sort((a, b) => distance(a, this.ball) - distance(b, this.ball));
      if (!candidates.length || this.ball.speed() > 520) return null;
      return candidates[0];
    }

    currentPossessionTeam() {
      const owner = this.ownerCandidate();
      if (owner) return owner.team;
      if (this.ball.speed() < 210 && this.ball.lastTouchTeam) return this.ball.lastTouchTeam;
      return null;
    }

    resetPositions() {
      this.ball.reset();
      for (const p of this.players) p.reset();
      this.controlledId = "B3";
      this.shotCharge = 0;
      this.shotCharging = false;
      this.queuedAction = null;
      this.lastPass = null;
      this.lastPossessionTeam = null;
    }

    restartMatch() {
      this.playerScore = 0;
      this.cpuScore = 0;
      this.timeLeft = MATCH_SECONDS;
      this.state = "ready";
      this.stateTimer = 1.1;
      this.particles = [];
      this.flash = 0;
      this.possession = { blue: 0, red: 0 };
      this.stats = {
        blue: { passesAttempted: 0, passesCompleted: 0, shots: 0, tackles: 0, saves: 0 },
        red: { passesAttempted: 0, passesCompleted: 0, shots: 0, tackles: 0, saves: 0 }
      };
      this.resetPositions();
      this.showBanner("KICK OFF", "隠し補正なし。判断と操作で勝負", "FAIR PLAY CORE", 1.1);
      this.updateUI();
    }

    scoreGoal(team) {
      if (this.state !== "playing" || this.goalScoredThisFrame) return;
      this.goalScoredThisFrame = true;
      if (team === TEAM_BLUE) this.playerScore += 1;
      else this.cpuScore += 1;
      this.state = "goal";
      this.stateTimer = 1.6;
      this.ball.vx *= 0.15;
      this.ball.vy *= 0.15;
      this.flash = 0.24;
      this.audio.goal();
      const x = team === TEAM_BLUE ? pitch.right : pitch.left;
      const color = team === TEAM_BLUE ? "#52d9ff" : "#ff627a";
      for (let i = 0; i < 42; i += 1) this.particles.push(new Particle(x, this.ball.y, color, 230 + Math.random() * 260));
      this.showBanner(team === TEAM_BLUE ? "GOAL!" : "CPU GOAL", team === TEAM_BLUE ? "狙いと組み立てが報われた" : "守備を組み直そう", team === TEAM_BLUE ? "YOU SCORED" : "CONCEDED", 1.42);
      this.updateUI();
    }

    endMatch() {
      if (this.state === "over") return;
      this.state = "over";
      this.timeLeft = 0;
      this.audio.finalWhistle();
      const totalPossession = Math.max(0.001, this.possession.blue + this.possession.red);
      const bluePossession = Math.round(this.possession.blue / totalPossession * 100);
      const blueStats = this.stats.blue;
      const passPct = blueStats.passesAttempted ? Math.round(blueStats.passesCompleted / blueStats.passesAttempted * 100) : 0;
      let title = "DRAW";
      let kicker = "FULL TIME";
      if (this.playerScore > this.cpuScore) {
        title = "YOU WIN";
        kicker = "VICTORY";
      } else if (this.cpuScore > this.playerScore) {
        title = "CPU WINS";
      }
      this.showBanner(title, `支配率 ${bluePossession}% / パス成功 ${passPct}% / シュート ${blueStats.shots} — Rで再試合`, kicker, Infinity);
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
      for (let i = 0; i < count; i += 1) this.particles.push(new Particle(x, y, color, 90 + Math.random() * 180));
    }

    switchPlayer() {
      const candidates = this.teamPlayers(TEAM_BLUE, false);
      const current = this.controlledPlayer();
      const sorted = [...candidates].sort((a, b) => distance(a, this.ball) - distance(b, this.ball));
      let next = sorted.find((p) => p.id !== current.id);
      const hasBall = this.ownerCandidate();
      if (hasBall && hasBall.team === TEAM_BLUE && !hasBall.keeper && hasBall.id !== current.id) next = hasBall;
      if (next) {
        this.controlledId = next.id;
        this.spawnImpact(next.x, next.y - 20, next.glow, 4);
      }
    }

    choosePassTarget(passer, inputDir, through = false) {
      const teammates = this.teamPlayers(passer.team, false).filter((p) => p.id !== passer.id);
      if (!teammates.length) return null;
      const attackDir = teamDirection(passer.team);
      const preferred = length(inputDir.x, inputDir.y) > 0.01 ? inputDir : passer.facing;
      let best = null;
      let bestScore = -Infinity;

      for (const mate of teammates) {
        const dx = mate.x - passer.x;
        const dy = mate.y - passer.y;
        const d = Math.hypot(dx, dy);
        const n = normalize(dx, dy);
        const angleScore = dot(n.x, n.y, preferred.x, preferred.y);
        const forwardScore = n.x * attackDir;
        const space = this.nearestOpponentDistance(mate.team, mate);
        const distancePenalty = Math.abs(d - (through ? 300 : 210)) / 420;
        const roleBonus = through && (mate.role === "STRIKER" || mate.role === "WINGER") ? 0.18 : 0;
        const score = angleScore * 1.45 + forwardScore * (through ? 0.58 : 0.18) + clamp(space / 180, 0, 1) * 0.3 + roleBonus - distancePenalty;
        if (score > bestScore) {
          best = mate;
          bestScore = score;
        }
      }
      return best;
    }

    nearestOpponentDistance(team, point) {
      let best = Infinity;
      for (const p of this.players) {
        if (p.team === team || p.keeper) continue;
        best = Math.min(best, distance(p, point));
      }
      return best;
    }

    performPass(passer, target, through = false) {
      if (!target || !passer.canKick(this.ball, 6)) return false;
      const teamStats = this.stats[passer.team];
      teamStats.passesAttempted += 1;

      const passerSpeed = length(passer.vx, passer.vy);
      const pressure = clamp((120 - this.nearestOpponentDistance(passer.team, passer)) / 120, 0, 1);
      const inputQuality = remap(passer.stats.passing, 50, 95, 0.72, 1);
      const movementPenalty = remap(passerSpeed, 0, 360, 1, 0.8);
      const pressurePenalty = lerp(1, 0.83, pressure);
      const accuracy = inputQuality * movementPenalty * pressurePenalty;

      const leadSeconds = through ? 0.56 : 0.16;
      let targetX = target.x + target.vx * leadSeconds;
      let targetY = target.y + target.vy * leadSeconds;
      if (through) targetX += teamDirection(passer.team) * 92;

      const spread = (1 - accuracy) * (through ? 110 : 65);
      const seed = Math.sin(performance.now() * 0.01 + passer.x * 0.017 + target.y * 0.013);
      targetY += seed * spread;
      targetX += Math.cos(seed * 2.7) * spread * 0.45;

      const d = Math.hypot(targetX - this.ball.x, targetY - this.ball.y);
      const power = clamp((through ? 450 : 360) + d * (through ? 1.25 : 1.05), through ? 560 : 470, through ? 910 : 780);
      const dir = normalize(targetX - this.ball.x, targetY - this.ball.y);
      const offset = passer.radius + this.ball.radius + 4;
      this.ball.x = passer.x + dir.x * offset;
      this.ball.y = passer.y + dir.y * offset;
      this.ball.kick(dir.x, dir.y, power, {
        team: passer.team,
        playerId: passer.id,
        passContext: { from: passer.id, to: target.id, team: passer.team, through, counted: false }
      });
      passer.kickCooldown = through ? 0.24 : 0.18;
      this.lastPass = this.ball.passContext;
      this.audio.pass();
      this.spawnImpact(this.ball.x, this.ball.y, passer.glow, through ? 8 : 5);
      return true;
    }

    performShot(shooter, charge, finesse = false) {
      if (!shooter.canKick(this.ball, 7)) return false;
      const team = shooter.team;
      const attackDir = teamDirection(team);
      const goalX = team === TEAM_BLUE ? pitch.right + 24 : pitch.left - 24;
      const goalCenterY = HEIGHT / 2;
      const keeper = this.players.find((p) => p.team === opponentTeam(team) && p.keeper);
      const farCornerSign = shooter.y < goalCenterY ? 1 : -1;
      let targetY = finesse
        ? goalCenterY + farCornerSign * 70
        : clamp(goalCenterY + shooter.facing.y * 105, pitch.goalTop + 25, pitch.goalBottom - 25);

      const pressure = clamp((105 - this.nearestOpponentDistance(team, shooter)) / 105, 0, 1);
      const shotSkill = remap(shooter.stats.shooting, 50, 95, 0.74, 1.02);
      const sprintPenalty = length(shooter.vx, shooter.vy) > 310 ? 0.8 : 1;
      const overchargePenalty = charge > 0.9 ? remap(charge, 0.9, 1, 1, 0.76) : 1;
      const accuracy = shotSkill * sprintPenalty * overchargePenalty * lerp(1, 0.82, pressure);
      const deterministicWobble = Math.sin((this.timeLeft + shooter.x * 0.01 + shooter.y * 0.03) * 3.7);
      targetY += deterministicWobble * (1 - accuracy) * 125;
      targetY = clamp(targetY, pitch.goalTop - 16, pitch.goalBottom + 16);

      const power = finesse ? lerp(650, 790, charge) : lerp(610, 1040, charge);
      const dir = normalize(goalX - this.ball.x, targetY - this.ball.y);
      const curve = finesse ? -farCornerSign * attackDir * 180 : 0;
      const offset = shooter.radius + this.ball.radius + 5;
      this.ball.x = shooter.x + dir.x * offset;
      this.ball.y = shooter.y + dir.y * offset;
      this.ball.kick(dir.x, dir.y, power, { curve, team, playerId: shooter.id });
      shooter.kickCooldown = finesse ? 0.32 : 0.38;
      this.stats[team].shots += 1;
      this.audio.kick(power / 1040);
      this.spawnImpact(this.ball.x, this.ball.y, shooter.glow, finesse ? 13 : 10);

      if (keeper) keeper.aiDecisionTimer = 0;
      return true;
    }

    tryTackle(tackler) {
      if (tackler.tackleCooldown > 0 || tackler.recovery > 0) return false;
      tackler.tackleCooldown = 0.72;
      tackler.tackleFlash = 0.14;
      const f = normalize(tackler.facing.x, tackler.facing.y);
      tackler.vx += f.x * 175;
      tackler.vy += f.y * 175;

      const opponent = this.nearestPlayer(opponentTeam(tackler.team), tackler, { includeKeeper: false });
      const ballDistance = distance(tackler, this.ball);
      let won = false;

      if (ballDistance < 66) {
        const toBall = normalize(this.ball.x - tackler.x, this.ball.y - tackler.y);
        const alignment = dot(f.x, f.y, toBall.x, toBall.y);
        const defending = remap(tackler.stats.defending, 50, 95, 0.72, 1.04);
        const shieldPenalty = opponent && distance(opponent, this.ball) < 48 && this.isShielding(opponent) && dot(f.x, f.y, opponent.facing.x, opponent.facing.y) > 0.25 ? 0.72 : 1;
        const tackleQuality = alignment * defending * shieldPenalty;

        if (tackleQuality > 0.1) {
          const poke = normalize(this.ball.x - tackler.x + f.x * 34, this.ball.y - tackler.y + f.y * 34);
          this.ball.vx = poke.x * 500 + tackler.vx * 0.24;
          this.ball.vy = poke.y * 500 + tackler.vy * 0.24;
          this.ball.lastTouchTeam = tackler.team;
          this.ball.lastTouchPlayerId = tackler.id;
          this.ball.passContext = null;
          this.stats[tackler.team].tackles += 1;
          won = true;
          this.spawnImpact(this.ball.x, this.ball.y, tackler.glow, 9);
        }
      }

      if (!won) tackler.recovery = 0.34;
      this.audio.tackle();
      return won;
    }

    isShielding(player) {
      return player.team === TEAM_BLUE && player.id === this.controlledId && this.input.isDown("KeyC", "GP6");
    }

    queueAction(type, ttl = 0.13) {
      this.queuedAction = { type, ttl };
    }

    updateQueuedAction(dt) {
      if (!this.queuedAction) return;
      this.queuedAction.ttl -= dt;
      if (this.queuedAction.ttl <= 0) this.queuedAction = null;
    }

    handleHumanControl(dt) {
      const player = this.controlledPlayer();
      if (!player || player.keeper) return;
      const move = this.input.movement();
      const closeControl = this.input.isDown("KeyC", "GP6");
      const sprint = this.input.isDown("ShiftLeft", "ShiftRight", "GP7");
      player.applyMovement(move.x, move.y, dt, { sprint, closeControl });

      if (this.input.consume("KeyQ", "Tab", "GP4")) this.switchPlayer();
      if (this.input.consume("KeyJ", "GP0")) this.queueAction("pass");
      if (this.input.consume("KeyU", "GP3")) this.queueAction("through");
      if (this.input.consume("KeyL")) this.queueAction("finesse");
      if (this.input.consume("Space", "GP2")) this.tryTackle(player);

      if (this.input.consume("KeyK", "GP1")) {
        this.shotCharging = true;
        this.shotCharge = 0.08;
      }
      if (this.shotCharging && this.input.isDown("KeyK", "GP1")) {
        this.shotCharge = clamp(this.shotCharge + dt * 0.85, 0.08, 1);
      }
      if (this.shotCharging && this.input.consumeRelease("KeyK", "GP1")) {
        if (!this.performShot(player, this.shotCharge, false)) this.queueAction("shot", 0.12);
        this.shotCharging = false;
      }

      if (this.queuedAction && player.canKick(this.ball, 7)) {
        const inputDir = length(move.x, move.y) > 0.01 ? move : player.facing;
        if (this.queuedAction.type === "pass") {
          const target = this.choosePassTarget(player, inputDir, false);
          if (this.performPass(player, target, false)) this.queuedAction = null;
        } else if (this.queuedAction.type === "through") {
          const target = this.choosePassTarget(player, inputDir, true);
          if (this.performPass(player, target, true)) this.queuedAction = null;
        } else if (this.queuedAction.type === "finesse") {
          if (this.performShot(player, 0.56, true)) this.queuedAction = null;
        } else if (this.queuedAction.type === "shot") {
          if (this.performShot(player, this.shotCharge, false)) this.queuedAction = null;
        }
      }

      player.trapBall(this.ball, dt, closeControl);
      player.dribbleInfluence(this.ball, dt, closeControl);
    }

    homeTarget(player) {
      const dir = teamDirection(player.team);
      const ballShiftX = clamp((this.ball.x - WIDTH / 2) * 0.18, -95, 95);
      const ballShiftY = clamp((this.ball.y - HEIGHT / 2) * 0.2, -75, 75);
      let x = player.home.x + ballShiftX;
      let y = player.home.y + ballShiftY;

      if (player.role === "STRIKER") x += dir * 72;
      if (player.role === "ANCHOR") x -= dir * 36;
      if (player.role === "WINGER") y += player.home.y < HEIGHT / 2 ? -22 : 22;
      return {
        x: clamp(x, pitch.left + 55, pitch.right - 55),
        y: clamp(y, pitch.top + 45, pitch.bottom - 45)
      };
    }

    attackSupportTarget(player, ballCarrier) {
      const dir = teamDirection(player.team);
      const laneOffset = player.home.y < HEIGHT / 2 ? -1 : 1;
      let x = player.home.x;
      let y = player.home.y;

      if (player.role === "STRIKER") {
        x = ballCarrier.x + dir * 210;
        y = HEIGHT / 2 + laneOffset * 55;
      } else if (player.role === "WINGER") {
        x = ballCarrier.x + dir * 120;
        y = clamp(ballCarrier.y + laneOffset * 170, pitch.top + 65, pitch.bottom - 65);
      } else if (player.role === "PLAYMAKER") {
        x = ballCarrier.x - dir * 90;
        y = clamp(ballCarrier.y - laneOffset * 110, pitch.top + 85, pitch.bottom - 85);
      } else if (player.role === "ANCHOR") {
        x = ballCarrier.x - dir * 220;
        y = lerp(ballCarrier.y, HEIGHT / 2, 0.55);
      }

      const opponents = this.teamPlayers(opponentTeam(player.team), false);
      for (const opp of opponents) {
        if (Math.hypot(x - opp.x, y - opp.y) < 85) y += laneOffset * 65;
      }
      return {
        x: clamp(x, pitch.left + 70, pitch.right - 70),
        y: clamp(y, pitch.top + 55, pitch.bottom - 55)
      };
    }

    defendShapeTarget(player, ballCarrier) {
      const dir = teamDirection(player.team);
      const ownGoalX = player.team === TEAM_BLUE ? pitch.left + 20 : pitch.right - 20;
      const home = this.homeTarget(player);
      const dangerWeight = clamp(1 - Math.abs(ballCarrier.x - ownGoalX) / 760, 0.15, 0.65);
      return {
        x: clamp(lerp(home.x, ballCarrier.x - dir * 95, dangerWeight * 0.42), pitch.left + 60, pitch.right - 60),
        y: clamp(lerp(home.y, ballCarrier.y, dangerWeight * 0.48), pitch.top + 50, pitch.bottom - 50)
      };
    }

    updateOutfieldAI(player, dt) {
      if (player.team === TEAM_BLUE && player.id === this.controlledId) return;
      const possessionTeam = this.currentPossessionTeam();
      const ballOwner = this.ownerCandidate();
      const nearestToBall = this.nearestPlayer(player.team, this.ball, { includeKeeper: false });

      if (player.aiDecisionTimer <= 0) {
        player.aiDecisionTimer = player.team === TEAM_RED ? 0.09 : 0.12;
        if (ballOwner && ballOwner.id === player.id) {
          player.aiState = "CARRY";
          player.aiTarget = {
            x: clamp(player.x + teamDirection(player.team) * 160, pitch.left + 55, pitch.right - 55),
            y: clamp(lerp(player.y, HEIGHT / 2, 0.18), pitch.top + 55, pitch.bottom - 55)
          };
        } else if (possessionTeam === player.team && ballOwner) {
          player.aiState = "SUPPORT";
          player.aiTarget = this.attackSupportTarget(player, ballOwner);
        } else if (nearestToBall && nearestToBall.id === player.id && (!ballOwner || ballOwner.team !== player.team)) {
          player.aiState = "PRESS";
          const lead = 0.11;
          player.aiTarget = {
            x: clamp(this.ball.x + this.ball.vx * lead, pitch.left + 35, pitch.right - 35),
            y: clamp(this.ball.y + this.ball.vy * lead, pitch.top + 35, pitch.bottom - 35)
          };
        } else if (ballOwner && ballOwner.team !== player.team) {
          player.aiState = "COVER";
          player.aiTarget = this.defendShapeTarget(player, ballOwner);
        } else {
          player.aiState = "SHAPE";
          player.aiTarget = this.homeTarget(player);
        }
      }

      const toTargetX = player.aiTarget.x - player.x;
      const toTargetY = player.aiTarget.y - player.y;
      const far = Math.hypot(toTargetX, toTargetY) > 210;
      const sprint = far && (player.aiState === "PRESS" || player.aiState === "SUPPORT");
      const closeControl = player.aiState === "CARRY" && distance(player, this.ball) < 52;
      const speedScale = player.team === TEAM_RED ? 0.98 : 0.96;
      player.applyMovement(toTargetX, toTargetY, dt, { sprint, closeControl, speedScale });
      player.trapBall(this.ball, dt, closeControl);
      player.dribbleInfluence(this.ball, dt, closeControl);

      if (player.team === TEAM_RED) this.updateCpuDecisions(player, dt);
    }

    updateCpuDecisions(player, dt) {
      if (player.aiActionCooldown > 0) return;
      const owner = this.ownerCandidate();
      if (!owner || owner.id !== player.id) {
        const humanCarrier = owner && owner.team === TEAM_BLUE ? owner : null;
        if (humanCarrier && distance(player, humanCarrier) < 62 && player.tackleCooldown <= 0) {
          const f = normalize(player.facing.x, player.facing.y);
          const toBall = normalize(this.ball.x - player.x, this.ball.y - player.y);
          if (dot(f.x, f.y, toBall.x, toBall.y) > 0.15) {
            this.tryTackle(player);
            player.aiActionCooldown = 0.25;
          }
        }
        return;
      }

      const goalX = pitch.left - 20;
      const goalDistance = Math.abs(player.x - goalX);
      const pressure = this.nearestOpponentDistance(player.team, player);
      const teammates = this.teamPlayers(player.team, false).filter((p) => p.id !== player.id);

      if (goalDistance < 355 && Math.abs(player.y - HEIGHT / 2) < 185) {
        this.performShot(player, clamp(remap(goalDistance, 355, 140, 0.42, 0.78), 0.42, 0.82), pressure > 80 && Math.abs(player.y - HEIGHT / 2) > 80);
        player.aiActionCooldown = 0.42;
        return;
      }

      const forwardMate = teammates
        .filter((p) => p.x < player.x - 35)
        .sort((a, b) => (a.x - b.x))[0];
      if (forwardMate && pressure < 105) {
        const inputDir = normalize(forwardMate.x - player.x, forwardMate.y - player.y);
        const target = this.choosePassTarget(player, inputDir, goalDistance > 480);
        if (target && this.performPass(player, target, goalDistance > 480 && target.role !== "ANCHOR")) {
          player.aiActionCooldown = 0.34;
          return;
        }
      }

      if (pressure < 65) {
        const safe = teammates.sort((a, b) => this.nearestOpponentDistance(player.team, b) - this.nearestOpponentDistance(player.team, a))[0];
        if (safe && this.performPass(player, safe, false)) {
          player.aiActionCooldown = 0.34;
        }
      }
    }

    updateKeeper(keeper, dt) {
      const ownGoalX = keeper.team === TEAM_BLUE ? pitch.left + 20 : pitch.right - 20;
      const dir = teamDirection(keeper.team);
      const boxX = keeper.team === TEAM_BLUE ? pitch.left + 115 : pitch.right - 115;
      const danger = this.ball.lastTouchTeam === opponentTeam(keeper.team) && this.ball.speed() > 240;
      const projectedY = this.ball.y + this.ball.vy * 0.18;
      const targetY = clamp(projectedY, pitch.goalTop + 20, pitch.goalBottom - 20);
      let targetX = ownGoalX + dir * 42;
      if (danger && Math.abs(this.ball.x - ownGoalX) < 330) targetX = boxX;
      if (this.ball.speed() < 180 && Math.abs(this.ball.x - ownGoalX) < 150) targetX = clamp(this.ball.x, pitch.left + 45, pitch.right - 45);
      keeper.aiTarget = { x: targetX, y: targetY };
      keeper.aiState = danger ? "SET" : "KEEP";
      keeper.applyMovement(targetX - keeper.x, targetY - keeper.y, dt, { speedScale: 0.9 });

      const ballDist = distance(keeper, this.ball);
      const inOwnBoxX = keeper.team === TEAM_BLUE
        ? this.ball.x < pitch.left + pitch.penaltyDepth
        : this.ball.x > pitch.right - pitch.penaltyDepth;
      const inOwnBox = inOwnBoxX && Math.abs(this.ball.y - HEIGHT / 2) < pitch.penaltyHalfHeight;

      if (ballDist < 48 && inOwnBox) {
        const incomingSpeed = this.ball.speed();
        if (incomingSpeed > 330) {
          const away = normalize(teamDirection(keeper.team) * 0.9, (this.ball.y - HEIGHT / 2) * 0.006);
          const saveQuality = remap(keeper.stats.defending, 50, 95, 0.84, 1.05);
          this.ball.vx = away.x * 520 * saveQuality;
          this.ball.vy = away.y * 520 + (this.ball.y - keeper.y) * 4.2;
          this.ball.curve *= 0.25;
          this.ball.lastTouchTeam = keeper.team;
          this.ball.lastTouchPlayerId = keeper.id;
          this.ball.passContext = null;
          this.stats[keeper.team].saves += 1;
          keeper.kickCooldown = 0.28;
          this.audio.save();
          this.spawnImpact(this.ball.x, this.ball.y, keeper.glow, 11);
        } else if (incomingSpeed < 210 && keeper.kickCooldown <= 0) {
          this.ball.x = keeper.x + dir * 32;
          this.ball.y = keeper.y;
          this.ball.vx = 0;
          this.ball.vy = 0;
          this.ball.lastTouchTeam = keeper.team;
          this.ball.lastTouchPlayerId = keeper.id;
          const target = this.teamPlayers(keeper.team, false)
            .sort((a, b) => Math.abs(a.x - keeper.x) - Math.abs(b.x - keeper.x))[0];
          if (target) {
            const passDir = normalize(target.x - this.ball.x, target.y - this.ball.y);
            this.ball.kick(passDir.x, passDir.y, 560, {
              team: keeper.team,
              playerId: keeper.id,
              passContext: { from: keeper.id, to: target.id, team: keeper.team, through: false, counted: false }
            });
            this.stats[keeper.team].passesAttempted += 1;
            keeper.kickCooldown = 0.65;
            this.audio.pass();
          }
        }
      }
    }

    handleBodyCollisions() {
      for (let i = 0; i < this.players.length; i += 1) {
        for (let j = i + 1; j < this.players.length; j += 1) {
          const a = this.players[i];
          const b = this.players[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = a.radius + b.radius - 3;
          if (d > 0.001 && d < minD) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = minD - d;
            const sameTeam = a.team === b.team;
            const push = sameTeam ? 0.28 : 0.5;
            a.x -= nx * overlap * push;
            a.y -= ny * overlap * push;
            b.x += nx * overlap * push;
            b.y += ny * overlap * push;
            if (!sameTeam) {
              a.vx -= nx * 18;
              a.vy -= ny * 18;
              b.vx += nx * 18;
              b.vy += ny * 18;
            }
          }
        }
      }
    }

    handleBallPlayerContacts(dt) {
      for (const p of this.players) {
        const dx = this.ball.x - p.x;
        const dy = this.ball.y - p.y;
        const d = Math.hypot(dx, dy);
        const minD = p.radius + this.ball.radius;
        if (d > 0.001 && d < minD) {
          const n = { x: dx / d, y: dy / d };
          const overlap = minD - d;
          this.ball.x += n.x * overlap;
          this.ball.y += n.y * overlap;
          const relative = (p.vx - this.ball.vx) * n.x + (p.vy - this.ball.vy) * n.y;
          if (relative > 0) {
            this.ball.vx += n.x * relative * 0.5;
            this.ball.vy += n.y * relative * 0.5;
          }
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayerId = p.id;
        }
      }

      const owner = this.ownerCandidate();
      if (owner && this.ball.passContext && !this.ball.passContext.counted) {
        if (owner.team === this.ball.passContext.team && owner.id === this.ball.passContext.to) {
          this.stats[owner.team].passesCompleted += 1;
          this.ball.passContext.counted = true;
        } else if (owner.team !== this.ball.passContext.team) {
          this.ball.passContext.counted = true;
        }
      }

      if (owner && owner.team === TEAM_BLUE && !owner.keeper && this.ball.speed() < 220) {
        const current = this.controlledPlayer();
        if (current && distance(current, this.ball) > 170 && owner.id !== current.id) this.controlledId = owner.id;
      }
    }

    updatePossession(dt) {
      const team = this.currentPossessionTeam();
      if (team) this.possession[team] += dt;
      this.lastPossessionTeam = team;
    }

    update(dt) {
      this.goalScoredThisFrame = false;
      this.input.pollGamepad();

      if (this.input.consume("KeyR")) {
        this.restartMatch();
        return;
      }
      if (this.input.consume("KeyP", "Escape", "GP9")) this.togglePause();
      if (this.input.consume("Backquote")) this.debug = !this.debug;
      if (this.state === "paused" || this.state === "over") return;

      for (const p of this.players) p.updateTimers(dt);
      this.updateQueuedAction(dt);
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
          this.stateTimer = 0.82;
          this.showBanner("KICK OFF", "次の1プレーへ", "READY", 0.76);
        }
        return;
      }

      if (this.state !== "playing") return;
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.endMatch();
        return;
      }

      this.handleHumanControl(dt);
      for (const p of this.players) {
        if (p.keeper) this.updateKeeper(p, dt);
        else this.updateOutfieldAI(p, dt);
      }
      this.handleBodyCollisions();
      this.handleBallPlayerContacts(dt);
      this.ball.update(dt, this);
      this.updatePossession(dt);
      for (const p of this.players) p.keepInsidePitch();
    }

    updateUI() {
      ui.playerScore.textContent = String(this.playerScore);
      ui.cpuScore.textContent = String(this.cpuScore);
      const seconds = Math.max(0, Math.ceil(this.timeLeft));
      const minutes = Math.floor(seconds / 60);
      const remainder = seconds % 60;
      ui.clock.textContent = `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;

      const controlled = this.controlledPlayer();
      const stamina = Math.round(controlled ? controlled.stamina : 100);
      ui.staminaFill.style.width = `${stamina}%`;
      ui.staminaText.textContent = `${stamina}%`;

      if (this.state === "playing") {
        const blueStats = this.stats.blue;
        const passPct = blueStats.passesAttempted ? Math.round(blueStats.passesCompleted / blueStats.passesAttempted * 100) : 0;
        const owner = this.ownerCandidate();
        const possessionLabel = owner ? (owner.team === TEAM_BLUE ? "POSSESSION" : "DEFENDING") : "LOOSE BALL";
        const role = controlled ? controlled.role : "";
        ui.statusText.textContent = `${possessionLabel} · ${role} · PASS ${passPct}% · SH ${blueStats.shots}`;
      } else if (this.state === "ready") ui.statusText.textContent = "KICK OFF";
      else if (this.state === "goal") ui.statusText.textContent = "GOAL";
      else if (this.state === "paused") ui.statusText.textContent = "PAUSED";
      else if (this.state === "over") ui.statusText.textContent = "FULL TIME";
    }

    drawPitch() {
      const gradient = ctx.createLinearGradient(0, pitch.top, 0, pitch.bottom);
      gradient.addColorStop(0, "#13733c");
      gradient.addColorStop(1, "#0b542e");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const stripeWidth = (pitch.right - pitch.left) / 12;
      for (let i = 0; i < 12; i += 1) {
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
      ctx.arc(WIDTH / 2, HEIGHT / 2, 86, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(240,255,246,0.92)";
      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2, 5, 0, TAU);
      ctx.fill();

      const boxHeight = pitch.penaltyHalfHeight * 2;
      ctx.strokeRect(pitch.left, HEIGHT / 2 - pitch.penaltyHalfHeight, pitch.penaltyDepth, boxHeight);
      ctx.strokeRect(pitch.right - pitch.penaltyDepth, HEIGHT / 2 - pitch.penaltyHalfHeight, pitch.penaltyDepth, boxHeight);
      ctx.strokeRect(pitch.left, HEIGHT / 2 - 104, 78, 208);
      ctx.strokeRect(pitch.right - 78, HEIGHT / 2 - 104, 78, 208);

      ctx.beginPath();
      ctx.arc(pitch.left + 126, HEIGHT / 2, 5, 0, TAU);
      ctx.arc(pitch.right - 126, HEIGHT / 2, 5, 0, TAU);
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
      const controlled = player.team === TEAM_BLUE && player.id === this.controlledId;

      ctx.fillStyle = "rgba(0,0,0,0.23)";
      ctx.beginPath();
      ctx.ellipse(4, player.radius + 10, player.radius * 0.82, 7, 0, 0, TAU);
      ctx.fill();

      ctx.shadowColor = player.glow;
      ctx.shadowBlur = controlled ? 25 : player.tackleFlash > 0 ? 30 : 10;
      const bodyGradient = ctx.createRadialGradient(-6, -8, 2, 0, 0, player.radius + 5);
      bodyGradient.addColorStop(0, "rgba(255,255,255,0.42)");
      bodyGradient.addColorStop(0.2, player.color);
      bodyGradient.addColorStop(1, player.team === TEAM_BLUE ? "#0875a6" : "#ad1d39");
      ctx.fillStyle = bodyGradient;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, TAU);
      ctx.fill();

      if (player.keeper) {
        ctx.strokeStyle = "rgba(255,240,120,0.92)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius - 3, 0, TAU);
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      const f = normalize(player.facing.x, player.facing.y);
      ctx.strokeStyle = "rgba(255,255,255,0.84)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(f.x * 7, f.y * 7);
      ctx.lineTo(f.x * 18, f.y * 18);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 12px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(player.number, -f.x * 4, -f.y * 4);

      if (controlled) {
        ctx.fillStyle = "#e8fff0";
        ctx.beginPath();
        ctx.moveTo(0, -player.radius - 14);
        ctx.lineTo(-7, -player.radius - 27);
        ctx.lineTo(7, -player.radius - 27);
        ctx.closePath();
        ctx.fill();

        if (this.shotCharging) {
          ctx.strokeStyle = this.shotCharge > 0.9 ? "#ffcc62" : "#b9ff7b";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, player.radius + 11, -Math.PI / 2, -Math.PI / 2 + TAU * this.shotCharge);
          ctx.stroke();
        }
      }

      if (this.debug) {
        ctx.fillStyle = "rgba(0,0,0,.65)";
        ctx.fillRect(-34, player.radius + 13, 68, 14);
        ctx.fillStyle = "#fff";
        ctx.font = "9px monospace";
        ctx.fillText(player.aiState, 0, player.radius + 20);
      }
      ctx.restore();
    }

    drawPassGuide() {
      const p = this.controlledPlayer();
      if (!p || p.keeper) return;
      const move = this.input.movement();
      const dir = length(move.x, move.y) > 0.01 ? move : p.facing;
      const throughHeld = this.input.isDown("KeyU", "GP3");
      const target = this.choosePassTarget(p, dir, throughHeld);
      if (!target || distance(p, this.ball) > 70) return;
      ctx.save();
      ctx.strokeStyle = throughHeld ? "rgba(185,255,123,.36)" : "rgba(82,217,255,.30)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 8]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = throughHeld ? "rgba(185,255,123,.7)" : "rgba(82,217,255,.7)";
      ctx.beginPath();
      ctx.arc(target.x, target.y, 6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawBall() {
      const ball = this.ball;
      for (const point of ball.trail) {
        const alpha = clamp(point.life / 0.18, 0, 1) * 0.15;
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.radius * (0.5 + alpha), 0, TAU);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.ellipse(4, ball.radius + 11, ball.radius * 0.9, 6, 0, 0, TAU);
      ctx.fill();
      ctx.rotate(ball.spin);
      ctx.shadowColor = "rgba(255,255,255,0.5)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#f7fff9";
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#13231a";
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + i * TAU / 5;
        const r = i % 2 === 0 ? 5.4 : 4.7;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawParticles() {
      for (const particle of this.particles) {
        const alpha = clamp(particle.life / particle.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        ctx.shadowColor = particle.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * alpha, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    drawMiniTacticalHints() {
      const controlled = this.controlledPlayer();
      if (!controlled || this.state !== "playing") return;
      ctx.save();
      const teammates = this.teamPlayers(TEAM_BLUE, false).filter((p) => p.id !== controlled.id);
      for (const mate of teammates) {
        if (mate.aiState !== "SUPPORT") continue;
        const dir = normalize(mate.aiTarget.x - mate.x, mate.aiTarget.y - mate.y);
        ctx.strokeStyle = "rgba(82,217,255,.14)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mate.x, mate.y);
        ctx.lineTo(mate.x + dir.x * 35, mate.y + dir.y * 35);
        ctx.stroke();
      }
      ctx.restore();
    }

    render() {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      this.drawPitch();
      this.drawMiniTacticalHints();
      this.drawPassGuide();
      this.drawParticles();
      for (const p of this.players) this.drawPlayer(p);
      this.drawBall();

      if (this.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${clamp(this.flash * 1.6, 0, 0.25)})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }

      const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.2, WIDTH / 2, HEIGHT / 2, WIDTH * 0.72);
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
