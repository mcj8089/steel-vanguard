/* =========================================================================
   background.js — 战场场景
   -------------------------------------------------------------------------
   AI 生成战场全景（battlefield-bg.webp）作为基底：硝烟天空、远景城市废墟、
   焦土地面。叠加程序化动态层：漂移烟柱（两层视差）、飘升火星光尘、
   前景残骸剪影（焦木 + 铁丝网桩）、暖色暗角与受击闪红。
   ========================================================================= */

import { assetUrl, rand, clamp, lerp } from "../core/utils.js";
import { glowDot, ellipsePath, rrPath, fillLin, shadeColor } from "./painter.js";

const WORLD_W = 1280;
const WORLD_H = 720;

function makeSmoke(seed) {
  const puffs = [];
  const n = 5 + Math.floor(rand(0, 3));
  for (let i = 0; i < n; i++) {
    puffs.push({
      dx: (i - n / 2) * rand(20, 34),
      dy: rand(-16, 14),
      r: rand(26, 46) * (1 - Math.abs(i - n / 2) / (n + 2)),
    });
  }
  return {
    x: rand(0, WORLD_W),
    y: rand(40, 300),
    speed: rand(7, 16) * (seed % 2 === 0 ? 1 : 1.5),
    scale: rand(0.8, 1.6),
    alpha: rand(0.18, 0.34),
    puffs,
  };
}

export class BattleBackground {
  constructor() {
    this.img = null;
    this.t = 0;
    this.smoke = [];
    for (let i = 0; i < 7; i++) this.smoke.push(makeSmoke(i));
    this.embers = [];
    for (let i = 0; i < 30; i++) {
      this.embers.push({
        x: rand(0, WORLD_W),
        y: rand(120, 660),
        r: rand(1.2, 3.2),
        vx: rand(-8, 10),
        vy: rand(-26, -8),
        ph: rand(0, Math.PI * 2),
        a: rand(0.3, 0.7),
      });
    }
    /* 前景残骸（左右各一丛，带视差） */
    this.debris = [];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? 0 : 1;
      this.debris.push({
        x: side === 0 ? rand(8, 150) : rand(WORLD_W - 150, WORLD_W - 8),
        y: rand(WORLD_H - 40, WORLD_H - 6),
        s: rand(0.9, 1.8),
        ph: rand(0, Math.PI * 2),
        depth: rand(0.5, 1),
        seed: rand(0, 9),
      });
    }
    this.debris.sort((a, b) => a.s - b.s);
  }

  async load(onProgress) {
    try {
      const img = new Image();
      img.decoding = "async";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = assetUrl("assets/images/battlefield-bg.webp");
      });
      this.img = img;
    } catch (err) {
      this.img = null; /* 图片缺失时用程序化天空兜底 */
    }
    if (onProgress) onProgress(1);
  }

  update(dt) {
    this.t += dt;
    for (const c of this.smoke) {
      c.x += c.speed * dt;
      if (c.x > WORLD_W + 180) c.x = -180;
    }
    for (const m of this.embers) {
      m.x += (m.vx + Math.sin(this.t * 0.7 + m.ph) * 6) * dt;
      m.y += m.vy * dt;
      if (m.y < 30) {
        m.y = rand(560, 680);
        m.x = rand(0, WORLD_W);
      }
      if (m.x < -10) m.x = WORLD_W + 10;
      if (m.x > WORLD_W + 10) m.x = -10;
    }
  }

  draw(ctx, opts = {}) {
    const { camX = 0, dim = 0, flash = 0 } = opts;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    if (this.img) {
      const iw = this.img.width;
      const ih = this.img.height;
      const scale = Math.max(WORLD_W / iw, WORLD_H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (WORLD_W - dw) / 2 - camX * 0.01;
      const dy = (WORLD_H - dh) / 2;
      ctx.drawImage(this.img, dx, dy, dw, dh);
    } else {
      /* 兜底：硝烟天空 + 焦土地面 */
      const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      g.addColorStop(0, "#3a4452");
      g.addColorStop(0.55, "#6b6157");
      g.addColorStop(0.62, "#5a4632");
      g.addColorStop(1, "#3a2c1d");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    /* 烟柱（后层慢、前层快） */
    this.drawSmoke(ctx, 0.55, 0.55);
    this.drawSmoke(ctx, 1, 0.85);

    /* 飘升火星 */
    for (const m of this.embers) {
      const tw = 0.6 + 0.4 * Math.sin(this.t * 2 + m.ph);
      glowDot(ctx, m.x, m.y, m.r * 3.4, "rgba(255,150,60,0.9)", m.a * tw);
      ctx.fillStyle = "rgba(255,200,120," + m.a * tw + ")";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (dim > 0) {
      ctx.fillStyle = "rgba(20,16,10," + clamp(dim, 0, 0.85) + ")";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    if (flash > 0) {
      ctx.fillStyle = "rgba(255,120,80," + clamp(flash, 0, 0.4) + ")";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  /* 前景层：残骸剪影在坦克之前绘制 */
  drawForeground(ctx, camX = 0) {
    for (const d of this.debris) {
      const sway = Math.sin(this.t * 1.1 + d.ph);
      ctx.save();
      ctx.translate(-camX * 0.05 * d.depth, 0);
      this.drawDebris(ctx, d.x, d.y, d.s, sway * d.depth, d.seed);
      ctx.restore();
    }
  }

  drawSmoke(ctx, speedScale, alpha) {
    for (const c of this.smoke) {
      if (c.speed > 13 && speedScale < 1) continue;
      if (c.speed <= 13 && speedScale >= 1) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.globalAlpha = alpha * c.alpha;
      ctx.fillStyle = "#9a958c";
      ctx.beginPath();
      for (const p of c.puffs) {
        ctx.moveTo(p.dx + p.r, p.dy);
        ctx.arc(p.dx, p.dy, p.r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = alpha * c.alpha * 0.5;
      ctx.fillStyle = "#6f6a62";
      ctx.beginPath();
      for (const p of c.puffs) {
        ctx.moveTo(p.dx + p.r * 0.9, p.dy + p.r * 0.4);
        ctx.arc(p.dx, p.dy + p.r * 4, p.r * 0.9, 0, Math.PI);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawDebris(ctx, x, y, s, sway, seed) {
    /* 焦木残桩 + 铁丝网桩 */
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway * 0.04);
    ctx.strokeStyle = "rgba(20,16,10,0.85)";
    ctx.lineWidth = 3 * s;
    ctx.lineCap = "round";
    if (seed % 2 === 0) {
      /* 焦木 */
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(2 * s, -16 * s, -3 * s, -30 * s);
      ctx.stroke();
      ctx.lineWidth = 1.6 * s;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-1 * s + i * 1.5 * s, -6 * s - i * 6 * s);
        ctx.lineTo(4 * s + i * 1.5 * s, -10 * s - i * 6 * s);
        ctx.stroke();
      }
    } else {
      /* 铁丝网桩 + 横拉铁丝 */
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -26 * s);
      ctx.stroke();
      ctx.lineWidth = 1.2 * s;
      for (const yy of [-8 * s, -18 * s]) {
        ctx.beginPath();
        ctx.moveTo(-12 * s, yy);
        ctx.quadraticCurveTo(0, yy + 3 * s, 12 * s, yy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
