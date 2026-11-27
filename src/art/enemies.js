/* =========================================================================
   enemies.js — 敌方空中突击单位（玩家单位的对位敌人）
   -------------------------------------------------------------------------
   四种原创敌人：侦察无人机（快速脆弱）、武装直升机（投弹 + 侧旋翼）、
   重型轰炸机（装甲厚实、散射弹幕）、攻城飞艇（Boss，巨型艇身 + 螺旋桨
   + 指挥舰桥 + 狂暴红芒）。每只含：金属机身渐变 / 座舱 / 旋翼或螺旋桨（随
   wingPhase 旋转）/ 受击闪白 / 朝向翻转。禁止纯几何占位。
   ========================================================================= */

import {
  fillLin, fillRad, stroke, ellipsePath, rrPath,
  specHighlight, glowDot, shadeColor, starPath,
} from "./painter.js";

function hurtOverlay(ctx, r, hurt) {
  if (hurt <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,255,255," + Math.min(0.85, hurt * 2.4) + ")";
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* 旋转旋翼 / 螺旋桨（半透明高速圆盘 + 三片模糊桨叶） */
function rotor(ctx, x, y, r, phase, tint = "rgba(210,225,238,0.5)") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  /* 高速圆盘 */
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(225,235,245,0.18)";
  ctx.fill();
  stroke(ctx, "rgba(150,175,200,0.5)", 1.4);
  /* 桨叶 */
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / 3);
    fillLin(ctx, -r * 0.2, -2.4, r, 2.4, [[0, "rgba(70,85,100,0.85)"], [1, "rgba(40,52,64,0.9)"]], () => {
      ellipsePath(ctx, r * 0.5, 0, r * 0.5, 2.4);
      ctx.fill();
    });
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = "#2a323c";
  ctx.fill();
  ctx.restore();
}

/* 座舱玻璃 */
function canopy(ctx, x, y, rx, ry, tint = "#9fe8ff") {
  fillRad(ctx, x - rx * 0.3, y - ry * 0.3, 1, rx, [[0, "#eaffff"], [0.5, tint], [1, shadeColor(tint, -70)]], () => {
    ellipsePath(ctx, x, y, rx, ry);
    ctx.fill();
  });
  stroke(ctx, "rgba(30,46,58,0.8)", 1.6);
  specHighlight(ctx, x - rx * 0.35, y - ry * 0.4, rx * 0.3, ry * 0.2, -0.5, 0.8);
}

/* --- 侦察无人机 -------------------------------------------------------- */
export function drawWasp(ctx, e, t) {
  const spin = e.wingPhase * 1.6;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.dir < 0) ctx.scale(-1, 1);
  const s = e.size / 34;

  glowDot(ctx, 0, 0, 30 * s, "rgba(120,220,255,0.3)", 0.5);

  /* 四旋翼臂 */
  for (const [ax, ay] of [[-18, -10], [18, -10], [-18, 10], [18, 10]]) {
    ctx.save();
    ctx.translate(ax * s, ay * s);
    fillLin(ctx, -3 * s, -2 * s, 3 * s, 2 * s, [[0, "#4a5562"], [1, "#2c343f"]], () => {
      rrPath(ctx, -2.6 * s, -2 * s, 5.2 * s, 4 * s, 2 * s);
      ctx.fill();
    });
    stroke(ctx, "#1c232b", 1.2);
    rotor(ctx, 0, 0, 12 * s, spin, "rgba(200,225,245,0.5)");
    ctx.restore();
  }
  /* 中心机身 */
  fillRad(ctx, 0, 0, 2, 15 * s, [[0, "#cfd8e0"], [0.5, "#7c899a"], [1, "#454e5a"]], () => {
    ctx.beginPath();
    ctx.moveTo(0, -14 * s);
    ctx.quadraticCurveTo(13 * s, -8 * s, 11 * s, 8 * s);
    ctx.quadraticCurveTo(0, 16 * s, -11 * s, 8 * s);
    ctx.quadraticCurveTo(-13 * s, -8 * s, 0, -14 * s);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.2);
  /* 侦察镜头眼 */
  fillRad(ctx, 4 * s, 2 * s, 1, 6 * s, [[0, "#eaffff"], [0.5, "#36c7ff"], [1, "#0a4f7a"]], () => {
    ctx.beginPath();
    ctx.arc(4 * s, 1 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
  });
  stroke(ctx, "#08384f", 1.6);
  glowDot(ctx, 4 * s, 1 * s, 4 * s, "rgba(80,220,255," + (0.5 + 0.3 * Math.sin(t * 6 + e.seed)) + ")", 0.9);
  /* 告警小灯 */
  ctx.fillStyle = "#ff5a3c";
  ctx.beginPath();
  ctx.arc(-6 * s, -8 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
  specHighlight(ctx, -4 * s, -6 * s, 3 * s, 2 * s, -0.5, 0.6);

  hurtOverlay(ctx, 24 * s, e.hurt || 0);
  ctx.restore();
}

/* --- 武装直升机（投弹兵）----------------------------------------------- */
export function drawHornet(ctx, e, t) {
  const spin = e.wingPhase * 1.3;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.dir < 0) ctx.scale(-1, 1);
  const s = e.size / 40;

  glowDot(ctx, 0, 0, 38 * s, "rgba(255,150,60,0.3)", 0.5);

  /* 主旋翼（顶部） */
  rotor(ctx, 0, -20 * s, 30 * s, spin, "rgba(225,215,235,0.5)");
  /* 尾梁 */
  fillLin(ctx, -20 * s, -2 * s, -42 * s, -6 * s, [[0, "#7c899a"], [1, "#454e5a"]], () => {
    ctx.beginPath();
    ctx.moveTo(-18 * s, -6 * s);
    ctx.lineTo(-40 * s, -10 * s);
    ctx.lineTo(-40 * s, 0);
    ctx.lineTo(-18 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 1.8);
  rotor(ctx, -40 * s, -8 * s, 9 * s, spin * 1.4, "rgba(225,215,235,0.5)");

  /* 机身（水滴形） */
  fillLin(ctx, -18 * s, -8 * s, 18 * s, 12 * s, [[0, "#dfe6ee"], [0.5, "#8d99a8"], [1, "#5d6978"]], () => {
    ctx.beginPath();
    ctx.moveTo(-22 * s, -2 * s);
    ctx.quadraticCurveTo(-10 * s, -16 * s, 16 * s, -10 * s);
    ctx.quadraticCurveTo(26 * s, -4 * s, 20 * s, 10 * s);
    ctx.quadraticCurveTo(0, 18 * s, -20 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.4);
  /* 装甲分块 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-22 * s, -2 * s);
  ctx.quadraticCurveTo(-10 * s, -16 * s, 16 * s, -10 * s);
  ctx.quadraticCurveTo(26 * s, -4 * s, 20 * s, 10 * s);
  ctx.quadraticCurveTo(0, 18 * s, -20 * s, 10 * s);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = "rgba(40,48,58,0.4)";
  ctx.lineWidth = 1.3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9 * s, -16 * s);
    ctx.lineTo(i * 9 * s, 18 * s);
    ctx.stroke();
  }
  ctx.restore();
  /* 座舱 */
  canopy(ctx, 10 * s, -3 * s, 9 * s, 7 * s, "#9fe8ff");
  /* 武器吊舱（挂载炸弹） */
  if (e.bombReady) {
    ctx.save();
    ctx.translate(-2 * s, 16 * s);
    const pulse = 1 + 0.05 * Math.sin(t * 7);
    ctx.scale(pulse, pulse);
    fillLin(ctx, -6 * s, -8 * s, 6 * s, 8 * s, [[0, "#6a7686"], [0.5, "#454e5a"], [1, "#2c343f"]], () => {
      rrPath(ctx, -6 * s, -8 * s, 12 * s, 16 * s, 4 * s);
      ctx.fill();
    });
    stroke(ctx, "#1c232b", 1.8);
    glowDot(ctx, 0, 0, 7 * s, "rgba(255,90,40," + (0.4 + 0.3 * Math.sin(t * 9)) + ")", 1);
    specHighlight(ctx, -2 * s, -4 * s, 2 * s, 1.6 * s, -0.5, 0.6);
    ctx.restore();
  }
  specHighlight(ctx, -6 * s, -8 * s, 5 * s, 3 * s, -0.5, 0.5);

  hurtOverlay(ctx, 28 * s, e.hurt || 0);
  ctx.restore();
}

/* --- 重型轰炸机 -------------------------------------------------------- */
export function drawBeetle(ctx, e, t) {
  const spin = e.wingPhase * 0.9;
  ctx.save();
  ctx.translate(e.x, e.y + Math.sin(t * 2.1 + (e.seed || 0)) * 3);
  if (e.dir < 0) ctx.scale(-1, 1);
  const s = e.size / 48;

  glowDot(ctx, 0, 0, 46 * s, "rgba(180,180,200,0.3)", 0.5);

  /* 双引擎螺旋桨 */
  rotor(ctx, -26 * s, -2 * s, 14 * s, spin, "rgba(220,225,235,0.45)");
  rotor(ctx, 26 * s, -2 * s, 14 * s, -spin, "rgba(220,225,235,0.45)");
  /* 机翼 */
  fillLin(ctx, -30 * s, -4 * s, 30 * s, 6 * s, [[0, "#7c899a"], [1, "#454e5a"]], () => {
    ctx.beginPath();
    ctx.moveTo(-34 * s, -3 * s);
    ctx.lineTo(34 * s, -3 * s);
    ctx.lineTo(30 * s, 9 * s);
    ctx.lineTo(-30 * s, 9 * s);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2);
  /* 厚实装甲机身 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-24 * s, -10 * s);
  ctx.quadraticCurveTo(0, -22 * s, 24 * s, -10 * s);
  ctx.quadraticCurveTo(30 * s, 0, 22 * s, 14 * s);
  ctx.quadraticCurveTo(0, 24 * s, -22 * s, 14 * s);
  ctx.quadraticCurveTo(-30 * s, 0, -24 * s, -10 * s);
  ctx.closePath();
  fillLin(ctx, -20 * s, -18 * s, 20 * s, 18 * s, [[0, "#cfd8e0"], [0.45, "#7c899a"], [0.8, "#5d6978"], [1, "#3a4350"]], () => ctx.fill());
  ctx.clip();
  /* 装甲铆钉环 */
  ctx.strokeStyle = "rgba(40,48,58,0.55)";
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 11 * s, -20 * s);
    ctx.lineTo(i * 11 * s, 20 * s);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.ellipse(-8 * s, -8 * s, 12 * s, 5 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  stroke(ctx, "#2c343f", 2.6);
  /* 座舱 */
  canopy(ctx, 8 * s, -2 * s, 8 * s, 6 * s, "#b6f0ff");
  /* 炸弹舱开口 */
  ctx.save();
  ctx.fillStyle = "#222a33";
  rrPath(ctx, -10 * s, 10 * s, 20 * s, 7 * s, 3 * s);
  ctx.fill();
  stroke(ctx, "#1c232b", 1.4);
  ctx.restore();
  /* 背部尖刺装甲 */
  ctx.fillStyle = "#5d6978";
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 10 * s - 3 * s, -16 * s);
    ctx.lineTo(i * 10 * s, -24 * s);
    ctx.lineTo(i * 10 * s + 3 * s, -16 * s);
    ctx.closePath();
    ctx.fill();
  }
  specHighlight(ctx, -6 * s, -8 * s, 4 * s, 3 * s, -0.5, 0.6);

  hurtOverlay(ctx, 30 * s, e.hurt || 0);
  ctx.restore();
}

/* --- 攻城飞艇（Boss）--------------------------------------------------- */
export function drawQueen(ctx, e, t) {
  const spin = e.wingPhase * 0.6;
  const enraged = e.enraged;
  ctx.save();
  ctx.translate(e.x, e.y + Math.sin(t * 1.6) * 5);
  if (e.dir < 0) ctx.scale(-1, 1);
  const s = e.size / 96;

  glowDot(ctx, 0, 4 * s, 92 * s, enraged ? "rgba(255,80,60,0.4)" : "rgba(150,170,200,0.38)", 0.65);

  /* 尾鳍 */
  fillLin(ctx, -52 * s, -6 * s, -40 * s, 22 * s, [[0, "#7c899a"], [1, "#454e5a"]], () => {
    ctx.beginPath();
    ctx.moveTo(-50 * s, -8 * s);
    ctx.lineTo(-30 * s, -2 * s);
    ctx.lineTo(-34 * s, 22 * s);
    ctx.lineTo(-52 * s, 14 * s);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2);

  /* 艇身（巨型雪茄形） */
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 50 * s, 26 * s, 0, 0, Math.PI * 2);
  fillLin(ctx, -46 * s, -22 * s, 46 * s, 20 * s, [[0, enraged ? "#e8b0a0" : "#dde4ec"], [0.45, enraged ? "#b56a55" : "#9aa6b4"], [0.8, enraged ? "#7a3a2c" : "#5d6978"], [1, enraged ? "#4a2018" : "#39424f"]], () => ctx.fill());
  ctx.clip();
  /* 艇身纵向骨架 */
  ctx.strokeStyle = enraged ? "rgba(70,30,20,0.5)" : "rgba(40,48,58,0.5)";
  ctx.lineWidth = 2 * s;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12 * s, -26 * s);
    ctx.lineTo(i * 12 * s, 26 * s);
    ctx.stroke();
  }
  ctx.fillStyle = enraged ? "rgba(255,120,90,0.3)" : "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(-16 * s, -10 * s, 20 * s, 7 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  stroke(ctx, "#2c343f", 3);

  /* 侧螺旋桨 */
  rotor(ctx, -44 * s, 18 * s, 16 * s, spin, "rgba(220,225,235,0.45)");
  rotor(ctx, 44 * s, 18 * s, 16 * s, -spin, "rgba(220,225,235,0.45)");

  /* 吊舱（指挥舰桥） */
  fillLin(ctx, -22 * s, 22 * s, 22 * s, 40 * s, [[0, "#cfd8e0"], [0.5, "#7c899a"], [1, "#454e5a"]], () => {
    rrPath(ctx, -22 * s, 22 * s, 44 * s, 20 * s, 8 * s);
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.6);
  canopy(ctx, 0, 30 * s, 14 * s, 7 * s, enraged ? "#ffd0c0" : "#b6f0ff");
  /* 吊舱铆钉 */
  ctx.fillStyle = "#3a4350";
  for (const cx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.arc(cx * s, 38 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  /* 指挥徽记（王冠 → 尖刺司令徽） */
  ctx.save();
  ctx.translate(0, -30 * s);
  ctx.fillStyle = ACCENTSafe(enraged);
  starPath(ctx, 0, 0, 12 * s, 5 * s, 5);
  ctx.fill();
  stroke(ctx, "#9c6a10", 2);
  ctx.restore();

  /* 两侧副炮 */
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(sd * 40 * s, 6 * s);
    fillLin(ctx, -4 * s, -3 * s, 4 * s, 12 * s, [[0, "#6a7686"], [1, "#2c343f"]], () => {
      rrPath(ctx, -4 * s, -3 * s, 8 * s, 16 * s, 3 * s);
      ctx.fill();
    });
    stroke(ctx, "#1c232b", 1.6);
    glowDot(ctx, 0, 12 * s, 5 * s, "rgba(255,90,40," + (0.4 + 0.3 * Math.sin(t * 8)) + ")", 1);
    ctx.restore();
  }

  if (enraged) {
    glowDot(ctx, 0, 0, 50 * s, "rgba(255,70,60,0.6)", 1);
  }

  hurtOverlay(ctx, 62 * s, e.hurt || 0);
  ctx.restore();
}

function ACCENTSafe(enraged) {
  return enraged ? "#ff5a3c" : "#ffb020";
}

/* 敌人绘制分发 */
export function drawEnemy(ctx, e, t) {
  switch (e.type) {
    case "wasp": return drawWasp(ctx, e, t);
    case "hornet": return drawHornet(ctx, e, t);
    case "beetle": return drawBeetle(ctx, e, t);
    case "queen": return drawQueen(ctx, e, t);
    default: return drawWasp(ctx, e, t);
  }
}
