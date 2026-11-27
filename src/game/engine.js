/* =========================================================================
   engine.js — 游戏主引擎
   -------------------------------------------------------------------------
   固定步长主循环（输入 → 更新 → 渲染，渲染插值），
   实体管理（敌人 / 蜂蜜弹 / 炸弹 / 补给）、碰撞、连击热度、
   波次刷怪调度、Boss（胡蜂女王）AI、屏幕震动。
   UI 通过 game.on 回调与 game.getHudSnapshot() 交互。
   ========================================================================= */

import { GAME_CONFIG } from "../../config/game.config.js";
import { LEVELS, ENEMY_TYPES, DROPS } from "../../config/levels.js";
import { clamp, lerp, rand, randInt, randomOf, formatScore } from "../core/utils.js";
import { BattleBackground } from "../art/background.js";
import { drawCannon } from "../art/defender.js";
import { drawEnemy } from "../art/enemies.js";
import { drawDrop } from "../art/drops.js";
import { fillRad, ellipsePath } from "../art/painter.js";
import {
  drawHoneyBlob, drawThornBomb, drawSpike,
  updateParticles, drawParticles, clearParticles,
  honeySplash, bugBurst, bombBlast, muzzlePuff, pickupBurst,
  scorePopup, goldSparkle,
} from "../art/effects.js";

const W = GAME_CONFIG.world.width;
const H = GAME_CONFIG.world.height;
const GROUND_Y = GAME_CONFIG.world.groundY;

export class Game {
  constructor(canvas, sdk) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sdk = sdk;
    this.bg = new BattleBackground();
    this.running = false;
    this.paused = false;
    this.state = "idle"; /* idle | playing | wavebreak | over | victory */
    this.t = 0;

    /* 回调（由 ui.js 注入） */
    this.on = {
      waveClear: null, gameOver: null, victory: null,
      announce: null, whisper: null, boss: null, tutorial: null,
    };

    /* 输入状态 */
    this.keys = new Set();
    this.pointer = { x: W / 2, y: H / 2, down: false, active: false };
    this._bindInput();

    /* 玩家 */
    this.player = {
      x: W / 2, aim: -Math.PI / 2, wheelPhase: 0, moveDir: 0,
      cooldown: 0, holdTime: 0, charging: false, recoil: 0, firePulse: 0,
      lives: GAME_CONFIG.player.lives, invuln: 0, hurt: 0,
      shieldT: 0, doubleT: 0,
    };

    this.reset();
  }

  reset() {
    this.waveIndex = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.enemies = [];
    this.bullets = [];
    this.bombs = [];
    this.drops = [];
    this.splats = [];
    this.dropTimer = GAME_CONFIG.waves.dropInterval * 0.5;
    this.spawnTimer = 1.2;
    this.shake = 0;
    this.flash = 0;
    this.bossRef = null;
    this.waveDone = false;
    this.waveClearDelay = 0;
    clearParticles();
    this.player.x = W / 2;
    this.player.lives = GAME_CONFIG.player.lives;
    this.player.invuln = 0;
    this.player.shieldT = 0;
    this.player.doubleT = 0;
    this.ammo = GAME_CONFIG.ammo.max;
    this.timeLeft = LEVELS[0].duration;
  }

  /* ------------------------------------------------------------- 输入绑定 */

  _bindInput() {
    const cv = this.canvas;
    const toWorld = (e) => {
      const r = cv.getBoundingClientRect();
      /* canvas 通过 object-fit: contain 显示，需换算信箱黑边 */
      const scale = Math.min(r.width / W, r.height / H);
      const ox = (r.width - W * scale) / 2;
      const oy = (r.height - H * scale) / 2;
      return {
        x: clamp((e.clientX - r.left - ox) / scale, 0, W),
        y: clamp((e.clientY - r.top - oy) / scale, 0, H),
      };
    };
    this._toWorld = toWorld;

    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowLeft", "ArrowRight", "KeyA", "KeyD"].indexOf(e.code) >= 0) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.pointer.down = false; });

    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture(e.pointerId);
      const p = toWorld(e);
      this.pointer.x = p.x; this.pointer.y = p.y;
      this.pointer.down = true; this.pointer.active = true;
    });
    cv.addEventListener("pointermove", (e) => {
      const p = toWorld(e);
      this.pointer.x = p.x; this.pointer.y = p.y;
      this.pointer.active = true;
    });
    const up = () => { this.pointer.down = false; };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => { this.pointer.down = false; });
  }

  /* --------------------------------------------------------------- 控制 */

  startWave(index, keepScore = true) {
    if (!keepScore) { this.score = 0; this.kills = 0; }
    this.waveIndex = clamp(index, 0, LEVELS.length - 1);
    const def = LEVELS[this.waveIndex];
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.bombs.length = 0;
    this.drops.length = 0;
    this.splats.length = 0;
    clearParticles();
    this.timeLeft = def.duration;
    this.ammo = GAME_CONFIG.ammo.max;
    this.spawnTimer = 1.4;
    this.dropTimer = GAME_CONFIG.waves.dropInterval * 0.5;
    this.bossRef = null;
    this.waveDone = false;
    this.waveClearDelay = 0;
    this.player.x = W / 2;
    this.player.cooldown = 0;
    this.player.holdTime = 0;
    this.player.charging = false;
    this.player.invuln = 1.2;
    this.paused = false;
    this.state = "playing";
    if (!this.running) {
      this.running = true;
      this._last = performance.now();
      this._acc = 0;
      requestAnimationFrame((ts) => this._frame(ts));
    }
    if (def.waveType === "boss") {
      this._spawnBoss(def);
      if (this.on.boss) this.on.boss(def);
      this.sdk.audio.playMusic("boss");
    } else {
      if (this.on.boss) this.on.boss(null);
      this.sdk.audio.playMusic("meadow");
    }
    if (this.on.announce) {
      this.on.announce(
        this.sdk.t("hud.wave", { n: index + 1 }),
        def.name[this.sdk.i18n.locale === "zh" ? "zh" : "en"]
      );
    }
    this.sdk.track("wave_start", { wave: index + 1, kind: def.waveType });
  }

  pause() {
    if (this.state !== "playing") return;
    this.paused = true;
    this.sdk.audio.suspend();
  }

  resume() {
    if (this.state !== "playing") return;
    this.paused = false;
    this._last = performance.now();
    this.sdk.audio.resume();
  }

  get waveDef() {
    return LEVELS[this.waveIndex];
  }

  get isBossWave() {
    return this.waveDef && this.waveDef.waveType === "boss";
  }

  /* --------------------------------------------------------------- 主循环 */

  _frame(ts) {
    if (!this.running) return;
    requestAnimationFrame((t2) => this._frame(t2));
    let dt = (ts - this._last) / 1000;
    this._last = ts;
    if (dt > 0.1) dt = 0.1; /* 切后台回来不跳帧 */
    if (!this.paused && this.state === "playing") {
      this._acc += dt;
      const step = 1 / 120;
      let guard = 0;
      while (this._acc >= step && guard++ < 12) {
        this._update(step);
        this._acc -= step;
      }
    }
    this._render(dt);
  }

  /* --------------------------------------------------------------- 更新 */

  _update(dt) {
    this.t += dt;
    this.bg.update(dt);
    const P = this.player;
    const cfg = GAME_CONFIG;

    /* ---- 玩家移动 ---- */
    let mx = 0;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    /* 触屏：指针按住时把炮台吸向指针 x */
    if (this.pointer.down && this.pointer.active && this.pointer.y > H * 0.45) {
      const dx = this.pointer.x - P.x;
      if (Math.abs(dx) > 14) mx = Math.sign(dx);
    }
    P.moveDir = mx;
    P.x = clamp(P.x + mx * cfg.player.moveSpeed * dt, 70, W - 70);
    P.wheelPhase += mx * cfg.player.moveSpeed * dt / 24;

    /* ---- 瞄准 ---- */
    const pivotX = P.x;
    const pivotY = GROUND_Y - 92;
    const targetAim = Math.atan2(this.pointer.y - pivotY, this.pointer.x - pivotX);
    if (this.pointer.active && (this.pointer.y < H * 0.62 || !this.pointer.down)) {
      /* 平滑转向 */
      let da = targetAim - P.aim;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      P.aim += da * Math.min(1, dt * 14);
    }
    /* 限制不要朝正下方 */
    if (P.aim > -0.12) P.aim = -0.12;
    if (P.aim < -Math.PI + 0.12) P.aim = -Math.PI + 0.12;

    /* ---- 开火 ----
       按下瞬间点射一发；持续按住进入蓄力，蓄满自动发射大弹；
       若在蓄力未满时松开，也按已蓄时间比例发射大弹。 */
    P.cooldown -= dt;
    P.recoil = Math.max(0, P.recoil - dt * 4);
    P.firePulse = Math.max(0, P.firePulse - dt * 5);
    const wantFire = this.pointer.down || this.keys.has("Space");
    if (wantFire && !this._wasFiring) {
      /* 按下边缘：立即点射 */
      this._fire(false);
      P.holdTime = 0.0001;
      P.charging = false;
    }
    if (wantFire) {
      P.holdTime += dt;
      if (this.ammo >= GAME_CONFIG.ammo.chargedCost) {
        P.charging = P.holdTime >= GAME_CONFIG.player.chargeMin;
        if (P.holdTime >= GAME_CONFIG.player.chargeMax) {
          this._fire(true);
          P.holdTime = 0;
          P.charging = false;
        }
      } else {
        P.charging = false;
      }
    } else {
      /* 松开：若蓄力未满且已超过最小蓄力时间，发射已蓄大弹 */
      if (P.holdTime >= GAME_CONFIG.player.chargeMin && P.holdTime < GAME_CONFIG.player.chargeMax
          && this.ammo >= GAME_CONFIG.ammo.chargedCost) {
        this._fire(true);
      }
      P.holdTime = 0;
      P.charging = false;
    }
    this._wasFiring = wantFire;

    /* ---- 弹药回酿 ---- */
    this.ammo = Math.min(cfg.ammo.max, this.ammo + cfg.ammo.regenPerSecond * dt);

    /* ---- 计时 ---- */
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      if (this.isBossWave) {
        /* Boss 波超时：女王狂暴而不是失败 */
        if (this.bossRef && !this.bossRef.enraged) {
          this.bossRef.enraged = true;
          this.bossRef.hp = Math.min(this.bossRef.maxHp, this.bossRef.hp + 8);
          if (this.on.announce) this.on.announce("", this.sdk.t("hud.bossEnraged"));
          this.sdk.audio.playSfx("roar");
        }
        this.timeLeft = 15; /* 一次给 15s 续命 */
      } else {
        this._clearWave();
      }
    }

    /* ---- 连击窗口 ---- */
    if (this.comboTimer > 0) {
      this.comboTimer -= dt * 1000;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    /* ---- 玩家状态计时 ---- */
    P.invuln = Math.max(0, P.invuln - dt);
    P.hurt = Math.max(0, P.hurt - dt * 3);
    P.shieldT = Math.max(0, P.shieldT - dt);
    P.doubleT = Math.max(0, P.doubleT - dt);

    /* ---- 刷怪 ---- */
    if (!this.isBossWave) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && !this.waveDone) {
        this._spawnFromTable();
        const def = this.waveDef;
        const urgency = 1 - this.timeLeft / def.duration; /* 越接近尾声越密 */
        this.spawnTimer = rand(def.spawn.interval[0], def.spawn.interval[1]) * lerp(1.15, 0.55, urgency);
      }
    } else if (this.bossRef) {
      /* Boss 波小怪召唤由 boss AI 自己触发 */
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const def = this.waveDef;
        if (this.enemies.length < def.boss.adds) {
          this._spawnEnemy(this.bossRef.enraged ? "hornet" : "wasp");
        }
        this.spawnTimer = rand(def.spawn.interval[0], def.spawn.interval[1]);
      }
    }

    /* ---- 空投补给 ---- */
    this.dropTimer -= dt;
    if (this.dropTimer <= 0) {
      this._spawnDrop();
      this.dropTimer = GAME_CONFIG.waves.dropInterval + rand(-2, 3);
    }

    /* ---- 实体更新 ---- */
    this._updateEnemies(dt);
    this._updateBullets(dt);
    this._updateBombs(dt);
    this._updateDrops(dt);
    updateParticles(dt);

    /* ---- 地面蜜渍淡出 ---- */
    for (let i = this.splats.length - 1; i >= 0; i--) {
      this.splats[i].age += dt;
      if (this.splats[i].age > 4) this.splats.splice(i, 1);
    }

    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 2.4);

    /* ---- 波次完成检测 ---- */
    if (this.waveDone) {
      this.waveClearDelay -= dt;
      if (this.waveClearDelay <= 0) this._finishWaveClear();
    }
  }

  /* ------------------------------------------------------------- 开火 */

  _fire(charged) {
    const P = this.player;
    const cfg = GAME_CONFIG;
    if (!charged && P.cooldown > 0) return; /* 点射受冷却限制 */
    const cost = charged ? cfg.ammo.chargedCost : cfg.ammo.shotCost;
    if (this.ammo < cost) return;
    this.ammo -= cost;
    P.cooldown = charged ? cfg.player.fireCooldown * 1.6 : cfg.player.fireCooldown;
    P.recoil = charged ? 1 : 0.6;
    P.firePulse = 1;
    const mx = P.x + Math.cos(P.aim) * 88;
    const my = GROUND_Y - 92 + Math.sin(P.aim) * 88;
    const speed = charged ? 560 : 640;
    const double = P.doubleT > 0;
    const make = (angleOff) => {
      this.bullets.push({
        x: mx, y: my,
        vx: Math.cos(P.aim + angleOff) * speed,
        vy: Math.sin(P.aim + angleOff) * speed,
        radius: charged ? 16 : 9,
        charged,
        seed: rand(0, 10),
      });
    };
    make(0);
    if (double) { make(-0.09); make(0.09); }
    muzzlePuff(mx, my, P.aim);
    this.sdk.audio.playSfx(charged ? "shootBig" : "shoot", { volume: charged ? 1 : 0.8 });
    if (charged) {
      this.shake = Math.max(this.shake, 4);
      this.sdk.save.data.stats.chargedShots = (this.sdk.save.data.stats.chargedShots || 0) + 1;
      this.sdk.track("charged_shot", { wave: this.waveIndex + 1 });
    }
  }

  /* ------------------------------------------------------------- 刷怪 */

  _spawnFromTable() {
    const table = this.waveDef.spawn.table;
    let total = 0;
    for (const [, w] of table) total += w;
    let roll = Math.random() * total;
    for (const [type, w] of table) {
      roll -= w;
      if (roll <= 0) { this._spawnEnemy(type); return; }
    }
    this._spawnEnemy(table[0][0]);
  }

  _spawnEnemy(type) {
    const def = ENEMY_TYPES[type];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const e = {
      type,
      x: dir > 0 ? -60 : W + 60,
      y: rand(70, GROUND_Y - 240),
      baseY: 0,
      vx: 0, vy: 0,
      dir,
      speed: rand(def.speed[0], def.speed[1]) * (1 + this.waveIndex * 0.03),
      hp: def.hp, maxHp: def.hp,
      size: def.size,
      wingPhase: rand(0, 6),
      seed: rand(0, 10),
      hurt: 0,
      fireTimer: def.fire ? rand(def.fire.interval[0], def.fire.interval[1]) : 0,
      amp: rand(20, 60),
      freq: rand(1.2, 2.4),
      phase: rand(0, 6),
      state: "fly",
      stateT: 0,
    };
    e.baseY = e.y;
    this.enemies.push(e);
    if (type !== "queen") this.sdk.audio.playSfx("buzz", { throttle: 500, volume: 0.4, rate: rand(0.9, 1.15) });
  }

  _spawnBoss(def) {
    const bd = def.boss;
    const q = {
      type: "queen",
      x: -140, y: 150,
      vx: 0, vy: 0,
      dir: 1,
      speed: ENEMY_TYPES.queen.speed[0],
      hp: bd.hp, maxHp: bd.hp,
      size: ENEMY_TYPES.queen.size,
      wingPhase: 0,
      seed: 1,
      hurt: 0,
      fireTimer: 2.2,
      diveTimer: 6,
      summonTimer: 8,
      state: "enter",
      stateT: 0,
      enraged: !!bd.enraged,
      homeY: 178,
      tx: W / 2, ty: 150,
    };
    this.enemies.push(q);
    this.bossRef = q;
    this.sdk.audio.playSfx("roar");
  }

  _spawnDrop() {
    const pool = this.waveDef.drops || ["nectar"];
    /* 血少时提高蜂王浆权重 */
    let type = randomOf(pool);
    if (this.player.lives <= 1 && Math.random() < 0.4) type = "jelly";
    const d = DROPS[type];
    this.drops.push({
      type,
      color: d.color,
      x: rand(120, W - 120),
      y: -50,
      vy: 62,
      sway: rand(0, 6),
      swaySpeed: rand(1.2, 2),
      caught: false,
    });
  }

  /* ------------------------------------------------------------- 敌人 AI */

  _updateEnemies(dt) {
    const P = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hurt = Math.max(0, (e.hurt || 0) - dt * 5);
      e.wingPhase += dt * 26;

      if (e.type === "queen") {
        this._updateQueen(e, dt);
      } else if (e.type === "beetle") {
        e.x += e.dir * e.speed * dt;
        e.y = e.baseY + Math.sin(this.t * 1.4 + e.phase) * 16;
      } else {
        e.x += e.dir * e.speed * dt;
        e.y = e.baseY + Math.sin(this.t * e.freq + e.phase) * e.amp;
      }

      /* 胡蜂/甲虫投弹 */
      const def = ENEMY_TYPES[e.type];
      if (def.fire && e.state === "fly") {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.x > 40 && e.x < W - 40) {
          this._enemyFire(e, def.fire);
          e.fireTimer = rand(def.fire.interval[0], def.fire.interval[1]);
        }
      }

      /* 出界移除 */
      if (e.x < -140 || e.x > W + 140) {
        this.enemies.splice(i, 1);
        continue;
      }

      /* 撞到炮台：自爆 */
      const dx = e.x - P.x;
      const dy = e.y - (GROUND_Y - 40);
      if (dx * dx + dy * dy < (e.size + 40) * (e.size + 40) && e.type !== "queen") {
        this._hurtPlayer(1, e.x, e.y);
        bugBurst(e.x, e.y, "#ffd23f");
        this.enemies.splice(i, 1);
        continue;
      }
    }
  }

  _updateQueen(q, dt) {
    const P = this.player;
    q.stateT += dt;
    const enr = q.enraged ? 1.45 : 1;
    switch (q.state) {
      case "enter":
        q.x += 150 * dt;
        if (q.x >= W * 0.32) { q.state = "hover"; q.stateT = 0; }
        break;
      case "hover": {
        /* 顶部缓动游走（利萨茹） */
        const k = q.stateT * 0.5 * enr;
        q.tx = W / 2 + Math.sin(k) * (W * 0.3);
        q.ty = 178 + Math.sin(k * 1.7 + 1) * 40;
        q.x = lerp(q.x, q.tx, dt * 1.6);
        q.y = lerp(q.y, q.ty, dt * 1.6);
        q.dir = (q.tx - q.x) >= 0 ? 1 : -1;
        /* 投弹雨 */
        q.fireTimer -= dt;
        if (q.fireTimer <= 0) {
          const n = q.enraged ? 5 : 3;
          for (let j = 0; j < n; j++) {
            this.bombs.push({
              x: q.x + rand(-40, 40), y: q.y + 30,
              vx: rand(-60, 60), vy: rand(120, 190),
              radius: 13, rot: 0, vr: rand(-4, 4), seed: rand(0, 9),
            });
          }
          this.sdk.audio.playSfx("drop");
          q.fireTimer = (q.enraged ? 1.5 : 2.3) + rand(0, 0.6);
        }
        /* 俯冲 */
        q.diveTimer -= dt;
        if (q.diveTimer <= 0) { q.state = "diveTel"; q.stateT = 0; }
        /* 召唤 */
        q.summonTimer -= dt;
        if (q.summonTimer <= 0) {
          for (let j = 0; j < 2; j++) this._spawnEnemy(q.enraged ? "hornet" : "wasp");
          q.summonTimer = q.enraged ? 7 : 10;
        }
        break;
      }
      case "diveTel":
        /* 预警抖动 */
        q.x += Math.sin(q.stateT * 40) * 1.5;
        if (q.stateT > 0.7) {
          q.state = "dive";
          q.stateT = 0;
          q.diveVx = (P.x - q.x) * 0.9;
          q.diveVy = (GROUND_Y - 60 - q.y) * 1.15;
          this.sdk.audio.playSfx("dive");
        }
        break;
      case "dive": {
        q.x += q.diveVx * dt;
        q.y += q.diveVy * dt;
        q.diveVy += 500 * dt;
        /* 撞地判定 */
        if (q.y > GROUND_Y - 90) {
          bombBlast(q.x, q.y + 20);
          this.shake = 10;
          this._hurtPlayer(1, q.x, q.y);
          q.state = "climb";
          q.stateT = 0;
        }
        break;
      }
      case "climb": {
        q.y = lerp(q.y, 175, dt * 1.8);
        q.x = lerp(q.x, W / 2, dt * 1.2);
        if (q.y < 195) { q.state = "hover"; q.stateT = 0; q.diveTimer = (q.enraged ? 4 : 6.5); }
        break;
      }
    }
  }

  _enemyFire(e, fire) {
    if (fire.kind === "spike") {
      for (let j = 0; j < fire.burst; j++) {
        const a = Math.PI / 2 + (j - (fire.burst - 1) / 2) * 0.3;
        this.bombs.push({
          x: e.x, y: e.y + e.size * 0.4,
          vx: Math.cos(a) * fire.bombSpeed, vy: Math.sin(a) * fire.bombSpeed,
          radius: 8, rot: 0, vr: rand(-6, 6), seed: rand(0, 9), spike: true,
        });
      }
    } else {
      this.bombs.push({
        x: e.x, y: e.y + e.size * 0.45,
        vx: rand(-30, 30), vy: fire.bombSpeed * 0.7,
        radius: 12, rot: 0, vr: rand(-4, 4), seed: rand(0, 9),
      });
    }
    this.sdk.audio.playSfx("drop", { throttle: 200, volume: 0.6 });
  }

  /* ------------------------------------------------------------- 蜂蜜弹 */

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.vy += 190 * dt; /* 蜂蜜微重力弧线 */
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      /* 出界 */
      if (b.x < -40 || b.x > W + 40 || b.y > H + 40) {
        this.bullets.splice(i, 1);
        continue;
      }

      /* 撞炸弹：拦截加分 */
      let consumed = false;
      for (let j = this.bombs.length - 1; j >= 0; j--) {
        const bo = this.bombs[j];
        const dx = b.x - bo.x, dy = b.y - bo.y;
        const rr = b.radius + bo.radius + 6;
        if (dx * dx + dy * dy < rr * rr) {
          bombBlast(bo.x, bo.y);
          this.bombs.splice(j, 1);
          if (!b.charged) { this.bullets.splice(i, 1); consumed = true; }
          this._addScore(GAME_CONFIG.scoring.bombIntercept, bo.x, bo.y - 14);
          this.sdk.audio.playSfx("pop", { volume: 0.7 });
          break;
        }
      }
      if (consumed) continue;

      /* 撞敌人 */
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        const rr = b.radius + e.size * 0.72;
        const dx = b.x - e.x, dy = b.y - e.y;
        if (dx * dx + dy * dy < rr * rr) {
          this._hitEnemy(e, j, b.charged ? 3 : 1, b.charged);
          if (!b.charged) {
            this.bullets.splice(i, 1);
            consumed = true;
          }
          break;
        }
      }
      if (consumed) continue;

      /* 蓄力弹落地溅射 */
      if (b.y > GROUND_Y - 6) {
        honeySplash(b.x, GROUND_Y - 4, b.charged);
        this.splats.push({ x: b.x, y: GROUND_Y + rand(-2, 4), r: b.charged ? 34 : 16, age: 0 });
        if (b.charged) {
          /* 落地溅射伤害 */
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            const dx = e.x - b.x, dy = e.y - b.y;
            if (dx * dx + dy * dy < GAME_CONFIG.player.chargeSplash ** 2 && e.type !== "queen") {
              this._hitEnemy(e, j, 2, false);
            }
          }
          this.shake = Math.max(this.shake, 6);
          this.sdk.audio.playSfx("splatBig");
        } else {
          this.sdk.audio.playSfx("splat", { volume: 0.5 });
        }
        this.bullets.splice(i, 1);
      }
    }
  }

  _hitEnemy(e, index, dmg, splash) {
    e.hp -= dmg;
    e.hurt = 1;
    const col = { wasp: "#ffd23f", hornet: "#ff8c1a", beetle: "#4cc08a", queen: "#e08bff" }[e.type] || "#ffd23f";
    if (e.hp <= 0) {
      const isBoss = e.type === "queen";
      bugBurst(e.x, e.y, col, isBoss || e.type === "beetle");
      honeySplash(e.x, e.y, isBoss);
      this.enemies.splice(index, 1);
      this.kills++;
      this.sdk.save.registerKill(1);
      /* 连击热度 */
      this.combo = Math.min(GAME_CONFIG.scoring.comboMax, this.combo + 1);
      this.comboTimer = GAME_CONFIG.scoring.comboWindowMs;
      const mult = Math.max(1, this.combo);
      const base = isBoss ? GAME_CONFIG.scoring.queenKill : GAME_CONFIG.scoring[e.type] || 100;
      this._addScore(base * mult, e.x, e.y - 10, isBoss);
      this.sdk.audio.playSfx(isBoss ? "bossPop" : "pop");
      if (isBoss) {
        this.shake = 14;
        this.flash = 0.5;
        /* 掉一圈补给 */
        for (let k = 0; k < 3; k++) {
          const pool = this.waveDef.drops || ["nectar"];
          const type = randomOf(pool);
          this.drops.push({
            type, color: DROPS[type].color,
            x: e.x + rand(-60, 60), y: e.y,
            vy: 60, sway: rand(0, 6), swaySpeed: 1.6, caught: false,
          });
        }
        if (this.on.announce) this.on.announce(this.sdk.t("victory.title"), "");
        this._clearWave();
      } else {
        this.shake = Math.max(this.shake, 2);
        /* 概率掉落补给 */
        if (Math.random() < GAME_CONFIG.waves.dropChance) {
          const pool = this.waveDef.drops || ["nectar"];
          const type = randomOf(pool);
          this.drops.push({
            type, color: DROPS[type].color,
            x: e.x, y: e.y, vy: 55, sway: rand(0, 6), swaySpeed: 1.6, caught: false,
          });
        }
      }
      /* 连击火花 */
      if (this.combo >= 2) goldSparkle(this.player.x, GROUND_Y - 90);
    } else {
      honeySplash(e.x, e.y, splash);
      this.sdk.audio.playSfx("splat", { volume: 0.55 });
      this._addScore(dmg * 20, e.x, e.y - 14);
    }
  }

  _addScore(v, x, y, big = false) {
    const val = Math.round(v);
    this.score += val;
    scorePopup(x, y, "+" + formatScore(val), big ? "#ffd23f" : "#ffffff", big);
  }

  /* ------------------------------------------------------------- 炸弹 */

  _updateBombs(dt) {
    const P = this.player;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (!b.spike) b.vy += 150 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += (b.vr || 2) * dt;

      /* 出界 */
      if (b.x < -40 || b.x > W + 40 || b.y > H + 40) {
        this.bombs.splice(i, 1);
        continue;
      }

      /* 打中玩家 */
      const dx = b.x - P.x, dy = b.y - (GROUND_Y - 46);
      const pr = 52;
      if (dx * dx + dy * dy < (pr + b.radius) * (pr + b.radius)) {
        bombBlast(b.x, b.y);
        this.bombs.splice(i, 1);
        this.sdk.audio.playSfx("boom", { volume: 0.9 });
        this.shake = Math.max(this.shake, 9);
        if (P.shieldT > 0) {
          P.shieldT = 0;
          pickupBurst(P.x, GROUND_Y - 60, "#8fd3ff");
          if (this.on.whisper) this.on.whisper(this.sdk.t("hud.shield") + " −1");
        } else {
          this._hurtPlayer(1, b.x, b.y);
        }
        continue;
      }

      /* 落地 */
      if (b.y > GROUND_Y - 4) {
        bombBlast(b.x, GROUND_Y - 8);
        this.bombs.splice(i, 1);
        this.sdk.audio.playSfx("boom", { volume: 0.6 });
        this.shake = Math.max(this.shake, 5);
        this.splats.push({ x: b.x, y: GROUND_Y + 2, r: 20, age: 0, scorch: true });
        /* 近距离落地震动也扣血 */
        if (Math.abs(b.x - P.x) < 70 && P.shieldT <= 0 && P.invuln <= 0) {
          this._hurtPlayer(1, b.x, GROUND_Y - 10, true);
        }
      }
    }
  }

  _hurtPlayer(dmg, sx, sy, quiet = false) {
    const P = this.player;
    if (P.invuln > 0) return;
    P.lives -= dmg;
    P.invuln = GAME_CONFIG.player.invulnSeconds;
    P.hurt = 1;
    this.shake = Math.max(this.shake, 10);
    this.flash = 0.7;
    this.combo = 0;
    this.comboTimer = 0;
    this.sdk.audio.playSfx("hurt");
    this.sdk.audio.playSfx("hurtVoice", { volume: 0.5, throttle: 800 });
    if (P.lives <= 0) {
      P.lives = 0;
      this._gameOver(quiet);
    }
  }

  /* ------------------------------------------------------------- 补给 */

  _updateDrops(dt) {
    const P = this.player;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.vy * dt;
      d.sway += d.swaySpeed * dt;
      d.x += Math.sin(d.sway) * 12 * dt;

      /* 接住 */
      const dx = d.x - P.x, dy = d.y - (GROUND_Y - 50);
      if (dx * dx + dy * dy < 62 * 62) {
        this._applyDrop(d);
        this.drops.splice(i, 1);
        continue;
      }
      /* 落地碎掉 */
      if (d.y > GROUND_Y - 8) {
        pickupBurst(d.x, GROUND_Y - 12, d.color);
        this.sdk.audio.playSfx("splat", { volume: 0.4, rate: 1.4 });
        this.drops.splice(i, 1);
      }
    }
  }

  _applyDrop(d) {
    const P = this.player;
    const cfg = GAME_CONFIG;
    pickupBurst(d.x, d.y, d.color);
    this.sdk.save.registerDrop();
    let label = "";
    switch (d.type) {
      case "nectar":
        this.ammo = Math.min(cfg.ammo.max, this.ammo + cfg.ammo.pickupRefill);
        label = this.sdk.t("hud.honey");
        this.sdk.audio.playSfx("pickup", { rate: 1.1 });
        break;
      case "double":
        P.doubleT = 12;
        label = this.sdk.t("hud.double");
        this.sdk.audio.playSfx("pickupDouble");
        break;
      case "shield":
        P.shieldT = 15;
        label = this.sdk.t("hud.shield");
        this.sdk.audio.playSfx("pickupShield");
        break;
      case "jelly":
        P.lives = Math.min(5, P.lives + 1);
        label = "♥ +1";
        this.sdk.audio.playSfx("pickupLife");
        break;
      case "sunseed":
        this.timeLeft += 12;
        label = "+12s";
        this.sdk.audio.playSfx("pickupTime");
        break;
      case "pollen":
        this._addScore(DROPS.pollen.score * Math.max(1, this.combo), d.x, d.y, true);
        label = this.sdk.t("hud.score");
        this.sdk.audio.playSfx("pickupScore");
        break;
    }
    this._addScore(DROPS[d.type].score, d.x, d.y - 6);
    scorePopup(d.x, d.y - 26, label, d.color, d.type === "pollen");
    if (this.on.whisper) this.on.whisper(label);
    this.sdk.track("drop_catch", { type: d.type, wave: this.waveIndex + 1 });
  }

  /* ------------------------------------------------------------- 流程 */

  _clearWave() {
    if (this.waveDone) return;
    this.waveDone = true;
    this.waveClearDelay = 0.9;
  }

  _finishWaveClear() {
    /* 死亡优先：庆祝延迟窗口内玩家阵亡时，不再把 state 改写成 wavebreak/victory，
       否则「下一波」弹窗会覆盖 gameover 弹窗（BUG：死后弹出下一关按钮） */
    if (this.state !== "playing") return;
    const last = this.waveIndex >= LEVELS.length - 1;
    this.sdk.audio.playSfx("waveClear");
    this.sdk.save.registerWaveCleared(this.waveIndex + 1, this.score);
    this.sdk.track("wave_complete", {
      wave: this.waveIndex + 1, score: this.score, kills: this.kills,
    });
    if (last) {
      this.state = "victory";
      this.sdk.track("victory", { score: this.score, kills: this.kills });
      if (this.on.victory) this.on.victory({ score: this.score, kills: this.kills, waves: LEVELS.length });
    } else {
      this.state = "wavebreak";
      if (this.on.waveClear) {
        this.on.waveClear({
          wave: this.waveIndex + 1, score: this.score, kills: this.kills,
          timeLeft: this.timeLeft, next: this.waveIndex + 1,
        });
      }
    }
  }

  _gameOver() {
    if (this.state !== "playing") return;
    this.state = "over";
    this.waveDone = true;
    this.sdk.save.registerFailure();
    this.sdk.save.registerRunEnd(this.score, this.kills);
    this.sdk.audio.stopMusic(1.2);
    this.sdk.audio.playSfx("gameover");
    this.sdk.track("game_over", {
      wave: this.waveIndex + 1, score: this.score, kills: this.kills,
      reason: this.timeLeft <= 0 ? "time" : "lives",
    });
    if (this.on.gameOver) {
      this.on.gameOver({
        score: this.score, best: this.sdk.save.bestScore,
        reason: this.timeLeft <= 0 ? "time" : "lives",
      });
    }
  }

  stop() {
    this.running = false;
    this.state = "idle";
    clearParticles();
  }

  /* --------------------------------------------------------------- 渲染 */

  _render(dt) {
    const ctx = this.ctx;
    const P = this.player;
    const reduced = this.sdk.save.settings.reducedMotion;
    /* 死亡/结算后 _update 停跑，shake/flash 不再衰减会冻结导致画面持续抖动，
       在渲染层补衰减（速率与 _update 一致），保留死亡瞬间抖感后自然停止 */
    if (this.state !== "playing") {
      this.shake = Math.max(0, this.shake - dt * 26);
      this.flash = Math.max(0, this.flash - dt * 2.4);
    }
    const shake = reduced ? this.shake * 0.3 : this.shake;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.2) {
      ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
    }

    this.bg.draw(ctx, { camX: P.x - W / 2, flash: this.flash });

    /* 地面蜜渍/焦痕 */
    for (const s of this.splats) {
      const fade = clamp(1 - s.age / 4, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade * 0.7;
      if (s.scorch) {
        fillRad(ctx, s.x, s.y, 1, s.r, [[0, "rgba(50,36,20,0.9)"], [1, "rgba(50,36,20,0)"]], () => {
          ellipsePath(ctx, s.x, s.y, s.r, s.r * 0.3);
          ctx.fill();
        });
      } else {
        fillRad(ctx, s.x, s.y, 1, s.r, [[0, "rgba(255,196,40,0.85)"], [0.7, "rgba(232,150,31,0.6)"], [1, "rgba(232,150,31,0)"]], () => {
          ellipsePath(ctx, s.x, s.y, s.r, s.r * 0.32);
          ctx.fill();
        });
        /* 蜜渍高光 */
        ctx.fillStyle = "rgba(255,240,180,0.5)";
        ellipsePath(ctx, s.x - s.r * 0.2, s.y - s.r * 0.06, s.r * 0.3, s.r * 0.08);
        ctx.fill();
      }
      ctx.restore();
    }

    /* 补给 */
    for (const d of this.drops) drawDrop(ctx, d, this.t);

    /* 敌人（Boss 最后画，在最上层） */
    for (const e of this.enemies) if (e.type !== "queen") drawEnemy(ctx, e, this.t);
    if (this.bossRef) drawEnemy(ctx, this.bossRef, this.t);

    /* 蜂蜜弹 */
    for (const b of this.bullets) drawHoneyBlob(ctx, b, this.t);
    /* 炸弹与棘刺 */
    for (const b of this.bombs) {
      if (b.spike) drawSpike(ctx, b, this.t);
      else drawThornBomb(ctx, b, this.t);
    }

    /* 炮台 */
    drawCannon(ctx, {
      x: P.x, groundY: GROUND_Y, aim: P.aim,
      wheelPhase: P.wheelPhase, recoil: P.recoil,
      charge: P.charging ? clamp((P.holdTime - GAME_CONFIG.player.chargeMin) / (GAME_CONFIG.player.chargeMax - GAME_CONFIG.player.chargeMin), 0, 1) : 0,
      firePulse: P.firePulse * 0.4,
      t: this.t, shieldT: P.shieldT, hurt: P.hurt,
      doubleT: P.doubleT,
    });
    /* 无敌闪烁圈 */
    if (P.invuln > 0 && P.hurt > 0.4) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.t * 24);
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(P.x, GROUND_Y - 60, 66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /* 粒子 */
    drawParticles(ctx, this.t);

    /* 前景野花 */
    this.bg.drawForeground(ctx, P.x - W / 2);

    /* 顶部Boss预警阴影条（Boss 波氛围） */
    if (this.isBossWave && this.bossRef && this.bossRef.state === "diveTel") {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 30);
      const g = ctx.createLinearGradient(0, 0, 0, 120);
      g.addColorStop(0, "rgba(255,60,60,0.7)");
      g.addColorStop(1, "rgba(255,60,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(P.x - 70, 0, 140, 120);
      ctx.restore();
    }

    ctx.restore();

    /* 暗角（一次性，无 shake） */
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.44, W / 2, H / 2, H * 0.82);
    vg.addColorStop(0, "rgba(20,14,4,0)");
    vg.addColorStop(1, "rgba(20,14,4,0.30)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  /* --------------------------------------------------------------- HUD */

  hudSnapshot() {
    return {
      score: this.score,
      time: this.timeLeft,
      timeRatio: this.waveDef ? clamp(this.timeLeft / this.waveDef.duration, 0, 1) : 0,
      wave: this.waveIndex + 1,
      waveName: this.waveDef ? this.waveDef.name : { en: "", zh: "" },
      isBoss: this.isBossWave,
      lives: this.player.lives,
      ammo: this.ammo,
      ammoMax: GAME_CONFIG.ammo.max,
      combo: this.combo,
      shield: this.player.shieldT > 0,
      double: this.player.doubleT > 0,
      bossHp: this.bossRef ? this.bossRef.hp / this.bossRef.maxHp : 0,
      bossEnraged: !!(this.bossRef && this.bossRef.enraged),
    };
  }

  /* 给引导模块的只读句柄 */
  get tutorialHooks() {
    const g = this;
    return {
      get playerX() { return g.player.x; },
      get fired() { return g._tutFired || 0; },
      markFired() { g._tutFired = (g._tutFired || 0) + 1; },
      game: g,
    };
  }
}
