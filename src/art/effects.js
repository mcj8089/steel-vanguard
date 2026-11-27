/* =========================================================================
   effects.js — 弹体绘制与粒子特效系统
   -------------------------------------------------------------------------
   弹体：坦克炮弹（普通 / 蓄力重弹，带拖尾与高光）、敌方等离子炮弹、敌方
   飞弹。特征粒子：命中溅射（火星 + 烟）、爆炸碎片（金属破片 + 烟团 + 冲击环
   + 火花）、炮口烟、拾取光环、连击闪星、飘分数字。
   ========================================================================= */

import { rand, clamp, lerp } from "../core/utils.js";
import {
  fillLin, fillRad, stroke, ellipsePath, dropPath, specHighlight,
  glowDot, starPath, petalPath, shadeColor, rrPath,
} from "./painter.js";

/* ------------------------------------------------------------ 弹体绘制 */

export function drawHoneyBlob(ctx, b, t) {
  /* 玩家坦克炮弹 */
  ctx.save();
  ctx.translate(b.x, b.y);
  const r = b.radius;
  const sq = 1 + Math.sin(t * 14 + b.seed) * 0.06;
  const tl = clamp(Math.hypot(b.vx, b.vy) / 60, 0, 1) * r * 2.6;
  if (tl > 4) {
    ctx.save();
    ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI);
    fillLin(ctx, 0, 0, tl, 0, [[0, "rgba(255,200,90,0.6)"], [1, "rgba(255,200,90,0)"]], () => {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.quadraticCurveTo(tl, 0, 0, r * 0.5);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }
  if (b.charged) glowDot(ctx, 0, 0, r * 2.8, "rgba(255,176,32,0.65)", 0.95);
  /* 弹体本体（金属壳 + 红头） */
  ctx.save();
  ctx.scale(sq, 1 / sq);
  ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
  fillLin(ctx, -r * 0.7, -r * 1.3, r * 0.7, r * 1.3, [[0, "#e6ebf0"], [0.5, "#aeb9c6"], [1, "#5d6978"]], () => {
    ctx.beginPath();
    ctx.moveTo(0, r * 1.3);
    ctx.quadraticCurveTo(r * 0.8, r * 0.6, r * 0.62, -r * 0.5);
    ctx.lineTo(r * 0.4, -r * 1.15);
    ctx.lineTo(-r * 0.4, -r * 1.15);
    ctx.lineTo(-r * 0.62, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.8, r * 0.6, 0, r * 1.3);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 1.8);
  /* 弹头红带 */
  ctx.save();
  rrPath(ctx, -r * 0.62, -r * 1.18, r * 1.24, r * 0.5, r * 0.2);
  ctx.clip();
  ctx.fillStyle = "#e5484d";
  ctx.fillRect(-r, -r * 1.3, r * 2, r * 0.55);
  ctx.restore();
  specHighlight(ctx, -r * 0.3, -r * 0.2, r * 0.22, r * 0.5, -0.6, 0.8);
  ctx.restore();
  ctx.restore();
}

export function drawThornBomb(ctx, b, t) {
  /* 敌方等离子炮弹 */
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot);
  const r = b.radius;
  glowDot(ctx, 0, 0, r * 2.3, "rgba(255,70,40," + (0.3 + 0.2 * Math.sin(t * 10 + b.seed)) + ")", 1);
  fillRad(ctx, -r * 0.25, -r * 0.25, 1, r, [[0, "#ffd24a"], [0.5, "#ff6a2a"], [1, "#b3260f"]], () => {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  });
  /* 能量尖刺 */
  ctx.fillStyle = "#7a1808";
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + b.seed;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.22) * r * 0.7, Math.sin(a - 0.22) * r * 0.7);
    ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
    ctx.lineTo(Math.cos(a + 0.22) * r * 0.7, Math.sin(a + 0.22) * r * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  stroke(ctx, "#4a0c04", 2);
  glowDot(ctx, 0, 0, r * 0.9, "rgba(255,170,60," + (0.5 + 0.4 * Math.sin(t * 12 + b.seed)) + ")", 1);
  specHighlight(ctx, -r * 0.3, -r * 0.35, r * 0.2, r * 0.12, -0.5, 0.7);
  ctx.restore();
}

export function drawSpike(ctx, b, t) {
  /* 敌方飞弹 */
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
  fillLin(ctx, 0, -12, 0, 12, [[0, "#ffe08a"], [0.5, "#d98a3c"], [1, "#7a3a12"]], () => {
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(5, 6);
    ctx.quadraticCurveTo(0, 12, -5, 6);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#5b4212", 1.6);
  ctx.restore();
}

/* ------------------------------------------------------------ 粒子系统 */

const POOL = [];

function spawn(props) {
  const p = Object.assign({
    x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 1, age: 0,
    size: 6, rot: 0, vr: 0, drag: 0.99, kind: "puff",
    color: "#ffd23f", color2: null, alpha: 1, data: null,
  }, props);
  POOL.push(p);
  return p;
}

export function clearParticles() {
  POOL.length = 0;
}

/* 命中溅射（火星 + 烟） */
export function honeySplash(x, y, big = false) {
  const n = big ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(60, big ? 260 : 170);
    spawn({
      kind: "honey", x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      g: 620, life: rand(0.4, 0.8), size: rand(3, big ? 9 : 6),
      color: ["#ffd24a", "#ff9a30", "#ffb84a"][i % 3],
    });
  }
  for (let i = 0; i < (big ? 6 : 3); i++) {
    spawn({
      kind: "glow", x, y, life: 0.35, size: rand(14, big ? 34 : 22),
      color: "rgba(255,200,90,0.7)", vy: -10,
    });
  }
}

/* 爆炸：烟团 + 金属破片 + 火花（不含翅膀） */
export function bugBurst(x, y, color, big = false) {
  for (let i = 0; i < (big ? 10 : 6); i++) {
    spawn({
      kind: "puff", x: x + rand(-6, 6), y: y + rand(-6, 6),
      vx: rand(-70, 70), vy: rand(-90, 10), g: -40,
      life: rand(0.4, 0.75), size: rand(8, 16), color: "rgba(80,72,64,0.75)",
      drag: 0.94,
    });
  }
  for (let i = 0; i < (big ? 14 : 8); i++) {
    const a = rand(0, Math.PI * 2);
    spawn({
      kind: "shard", x, y,
      vx: Math.cos(a) * rand(90, 260), vy: Math.sin(a) * rand(90, 260) - 40,
      g: 520, life: rand(0.5, 0.95), size: rand(3, 7),
      rot: rand(0, 6.3), vr: rand(-10, 10),
      color: i % 2 ? color : "#5d6978",
    });
  }
  for (let i = 0; i < 6; i++) {
    spawn({
      kind: "spark", x, y,
      vx: rand(-180, 180), vy: rand(-180, 60), g: 320,
      life: rand(0.25, 0.55), size: rand(2, 3.6), color: "#fff0c0",
    });
  }
}

/* 爆炸（地面/空中）：火光 + 冲击环 + 烟 + 火花 */
export function bombBlast(x, y) {
  spawn({ kind: "ring", x, y, life: 0.4, size: 12, growth: 320, color: "rgba(255,150,50,0.85)" });
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + rand(-0.3, 0.3);
    spawn({
      kind: "fire", x, y,
      vx: Math.cos(a) * rand(90, 200), vy: Math.sin(a) * rand(90, 200) - 40,
      life: rand(0.3, 0.55), size: rand(12, 22), drag: 0.9,
    });
  }
  for (let i = 0; i < 8; i++) {
    spawn({
      kind: "puff", x: x + rand(-8, 8), y: y + rand(-8, 8),
      vx: rand(-60, 60), vy: rand(-100, -20), g: -60,
      life: rand(0.6, 1.1), size: rand(12, 24), color: "rgba(70,64,58,0.7)",
      drag: 0.95,
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = rand(0, Math.PI * 2);
    spawn({
      kind: "spark", x, y,
      vx: Math.cos(a) * rand(150, 340), vy: Math.sin(a) * rand(150, 340) - 60,
      g: 420, life: rand(0.3, 0.6), size: rand(2, 4),
      color: i % 2 ? "#ffb347" : "#fff0c0",
    });
  }
}

/* 炮口烟 */
export function muzzlePuff(x, y, aim) {
  for (let i = 0; i < 6; i++) {
    const a = aim + rand(-0.5, 0.5);
    spawn({
      kind: "puff", x, y,
      vx: Math.cos(a) * rand(60, 150), vy: Math.sin(a) * rand(60, 150),
      life: rand(0.25, 0.5), size: rand(6, 13), color: "rgba(220,215,205,0.6)",
      drag: 0.9,
    });
  }
  spawn({ kind: "flash", x, y, aim, life: 0.12, size: rand(20, 30), color: "rgba(255,210,120,0.9)" });
}

/* 补给拾取：光环 + 火花 + 星屑 */
export function pickupBurst(x, y, color) {
  spawn({ kind: "ring", x, y, life: 0.45, size: 8, growth: 260, color: "rgba(255,255,255,0.8)" });
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + rand(-0.2, 0.2);
    spawn({
      kind: "spark", x, y,
      vx: Math.cos(a) * rand(70, 160), vy: Math.sin(a) * rand(70, 160) - 60,
      g: 300, life: rand(0.5, 0.9), size: rand(2, 3.4), color,
    });
  }
  for (let i = 0; i < 6; i++) {
    spawn({
      kind: "starbit", x, y,
      vx: rand(-120, 120), vy: rand(-150, -30), g: 240,
      life: rand(0.5, 0.9), size: rand(4, 7), rot: rand(0, 6.3), vr: rand(-6, 6), color,
    });
  }
}

/* 连击闪星 */
export function goldSparkle(x, y) {
  spawn({
    kind: "spark", x: x + rand(-40, 40), y: y + rand(-50, 10),
    vx: rand(-20, 20), vy: rand(-70, -30), g: -20,
    life: rand(0.5, 0.9), size: rand(1.6, 3), color: "#ffe08a",
  });
}

/* 飘分数字 */
export function scorePopup(x, y, text, color = "#fff", big = false) {
  spawn({
    kind: "score", x, y, vy: -64, life: 0.95,
    color, data: text, size: big ? 30 : 20, drag: 0.985,
  });
}

/* 更新与绘制所有粒子 */
export function updateParticles(dt) {
  for (let i = POOL.length - 1; i >= 0; i--) {
    const p = POOL[i];
    p.age += dt;
    if (p.age >= p.life) {
      POOL.splice(i, 1);
      continue;
    }
    p.vy += (p.g || 0) * dt;
    if (p.drag) {
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.vr) p.rot += p.vr * dt;
    if (p.growth) p.size += p.growth * dt;
  }
}

export function drawParticles(ctx, t) {
  for (const p of POOL) {
    const k = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.4, 0, 1) * (p.alpha || 1);
    switch (p.kind) {
      case "puff": {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.6 + 0.6 * (1 - k)), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "glow":
        glowDot(ctx, p.x, p.y, p.size * (0.6 + 0.8 * (1 - k)), p.color, 1);
        break;
      case "flash": {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.aim || 0);
        glowDot(ctx, 0, 0, p.size * (0.8 + (1 - k)), p.color, 1);
        ctx.restore();
        break;
      }
      case "honey": {
        const sq = clamp(Math.abs(p.vy) / 300, 0, 0.5);
        ctx.translate(p.x, p.y);
        ctx.scale(1 - sq * 0.4, 1 + sq);
        fillRad(ctx, 0, 0, 0.5, p.size, [[0, "#fff0b0"], [0.6, p.color], [1, shadeColor(p.color, -60)]], () => {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.5 + 0.5 * k), 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case "shard": {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        rrPath(ctx, -p.size / 2, -p.size / 4, p.size, p.size / 2, p.size / 4);
        ctx.fill();
        break;
      }
      case "wing": {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + Math.sin(t * 20) * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(p.size, -p.size * 0.8, p.size * 1.6, -p.size * 0.2, p.size * 1.2, p.size * 0.3);
        ctx.bezierCurveTo(p.size * 0.7, p.size * 0.55, p.size * 0.2, p.size * 0.35, 0, 0);
        ctx.fillStyle = "rgba(230,245,255,0.8)";
        ctx.fill();
        stroke(ctx, "rgba(150,190,215,0.7)", 1);
        break;
      }
      case "fire": {
        glowDot(ctx, p.x, p.y, p.size * (0.7 + (1 - k)), "rgba(255," + Math.round(120 + 100 * k) + ",40,0.85)", 1);
        break;
      }
      case "spark": {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        break;
      }
      case "ring": {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 + 4 * k;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case "starbit": {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        starPath(ctx, 0, 0, p.size, p.size * 0.42, 5);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      }
      case "petal": {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        petalPath(ctx, 0, 0, p.size, p.size * 0.44, 0);
        ctx.fillStyle = p.color;
        ctx.fill();
        stroke(ctx, "rgba(60,34,4,0.4)", 1);
        break;
      }
      case "score": {
        ctx.font = "800 " + p.size + "px 'Baloo 2', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(20,14,4,0.9)";
        ctx.strokeText(p.data, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.data, p.x, p.y);
        break;
      }
    }
    ctx.restore();
  }
}

export function particleCount() {
  return POOL.length;
}
