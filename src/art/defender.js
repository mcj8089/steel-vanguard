/* =========================================================================
   defender.js — Vanguard 主战坦克（玩家单位）
   -------------------------------------------------------------------------
   组成：双履带 + 负重轮（随移动滚动）、焊接钢板车体（首上斜面 + 侧裙板）、
   铆钉与星徽、圆形焊接炮塔 + 可旋转滑膛炮管（随瞄准角旋转，后坐回缩）、
   炮口制退器、蓄力辉光、双倍火力金光、受击闪红、护盾能量环。
   全部以多重渐变 + 高光 + 描边逐笔绘制，禁止纯几何占位。
   ========================================================================= */

import {
  fillLin, fillRad, stroke, ellipsePath, rrPath,
  specHighlight, glowDot, shadeColor, starPath, groundShadow,
} from "./painter.js";

const STEEL = ["#dfe6ee", "#aeb9c6", "#7c899a", "#525d6c"];
const HULL = ["#c2ccd6", "#8d99a8", "#5d6978", "#3a4350"];
const DARK = ["#4a5562", "#333d49", "#222a33"];
const ACCENT = "#ffb020";

/* 履带轮 */
function drawRoadwheel(ctx, x, y, r, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  fillRad(ctx, -r * 0.3, -r * 0.3, 1, r, [[0, STEEL[0]], [0.55, STEEL[2]], [1, STEEL[3]]], () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  });
  stroke(ctx, "#2a323c", 2);
  fillRad(ctx, 0, 0, 0.5, r * 0.42, [[0, "#6a7686"], [1, "#39424f"]], () => {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  });
  stroke(ctx, "#222a33", 1.5);
  ctx.strokeStyle = "#222a33";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

/* 护盾能量环 */
function drawShieldRing(ctx, r, t, shieldT) {
  const fade = Math.min(1, shieldT * 2);
  ctx.save();
  ctx.globalAlpha = fade * 0.95;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = t * 1.1 + (Math.PI * 2 * i) / n;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r * 0.82;
    const seg = rrPathLocal(ctx, px - 7, py - 3, 14, 6, 3);
    ctx.fillStyle = i % 2 ? "rgba(120,200,255,0.85)" : "rgba(180,230,255,0.7)";
    ctx.fill();
    stroke(ctx, "rgba(70,150,210,0.8)", 1.2);
  }
  ctx.globalAlpha = fade * 0.4;
  glowDot(ctx, 0, -8, r * 0.95, "rgba(130,205,255,0.85)", 1);
  ctx.restore();
}

function rrPathLocal(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  return ctx;
}

/**
 * 绘制 Vanguard 坦克整机
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} s {x, groundY, aim, wheelPhase, recoil, charge, firePulse, t, shieldT, hurt, doubleT}
 */
export function drawCannon(ctx, s) {
  const { x, groundY, aim, wheelPhase, recoil, charge, firePulse, t, shieldT = 0, hurt = 0, doubleT = 0 } = s;
  const baseY = groundY;

  /* 地面阴影 */
  groundShadow(ctx, x, baseY + 4, 72, 13, 0.34);

  /* 护盾（最外层） */
  if (shieldT > 0) drawShieldRing(ctx, 78, t, shieldT);

  const wy = baseY - 18; /* 履带中心 */

  /* 履带（前后两块 + 裙板） */
  ctx.save();
  fillLin(ctx, x - 58, wy - 14, x - 58, wy + 18, [[0, DARK[0]], [0.5, DARK[1]], [1, DARK[2]]], () => {
    rrPath(ctx, x - 58, wy - 14, 116, 30, 14);
    ctx.fill();
  });
  stroke(ctx, "#1c232b", 3);
  /* 履带花纹 */
  ctx.save();
  rrPath(ctx, x - 58, wy - 14, 116, 30, 14);
  ctx.clip();
  ctx.strokeStyle = "rgba(20,26,32,0.7)";
  ctx.lineWidth = 3;
  const pstep = 13;
  const shift = (wheelPhase * 24) % pstep;
  for (let bx = x - 64 + shift; bx < x + 60; bx += pstep) {
    ctx.beginPath();
    ctx.moveTo(bx, wy - 14);
    ctx.lineTo(bx, wy + 16);
    ctx.stroke();
  }
  ctx.restore();
  /* 负重轮 */
  for (const wx of [x - 40, x - 14, x + 14, x + 40]) {
    drawRoadwheel(ctx, wx, wy + 2, 11, wheelPhase + (wx < x ? 0.3 : 0));
  }
  ctx.restore();

  /* 车体（首上斜面 + 侧裙） */
  ctx.save();
  fillLin(ctx, x - 52, wy - 8, x - 52, wy - 40, [[0, HULL[0]], [0.5, HULL[2]], [1, HULL[3]]], () => {
    ctx.beginPath();
    ctx.moveTo(x - 52, wy + 2);
    ctx.lineTo(x - 52, wy - 16);
    ctx.lineTo(x - 30, wy - 34);
    ctx.lineTo(x + 30, wy - 34);
    ctx.lineTo(x + 52, wy - 16);
    ctx.lineTo(x + 52, wy + 2);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.6);
  /* 首上附加装甲板 */
  fillLin(ctx, x - 30, wy - 34, x + 30, wy - 34, [[0, "#dfe6ee"], [0.5, "#9aa6b4"], [1, "#6c7886"]], () => {
    ctx.beginPath();
    ctx.moveTo(x - 26, wy - 34);
    ctx.lineTo(x + 26, wy - 34);
    ctx.lineTo(x + 30, wy - 22);
    ctx.lineTo(x - 30, wy - 22);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#414b58", 1.8);
  /* 侧裙板垂直线条 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 52, wy - 16);
  ctx.lineTo(x - 30, wy - 34);
  ctx.lineTo(x + 30, wy - 34);
  ctx.lineTo(x + 52, wy - 16);
  ctx.lineTo(x + 52, wy + 2);
  ctx.lineTo(x - 52, wy + 2);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = "rgba(40,48,58,0.5)";
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 18, wy - 34);
    ctx.lineTo(x + i * 18, wy + 2);
    ctx.stroke();
  }
  ctx.restore();
  /* 铆钉 */
  ctx.fillStyle = "#3a4350";
  for (const rx of [x - 44, x - 22, x + 22, x + 44]) {
    for (const ry of [wy - 28, wy - 12]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(230,238,245,0.6)";
      ctx.beginPath();
      ctx.arc(rx - 0.7, ry - 0.7, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a4350";
    }
  }
  /* 车体星徽 */
  ctx.save();
  ctx.translate(x, wy - 22);
  starPath(ctx, 0, 0, 9, 4, 5);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  stroke(ctx, "#9c6a10", 1.4);
  ctx.restore();
  /* 车体顶高光 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 30, wy - 34);
  ctx.lineTo(x + 30, wy - 34);
  ctx.lineTo(x + 26, wy - 26);
  ctx.lineTo(x - 26, wy - 26);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fill();
  ctx.restore();

  /* 尾部排气管 + 烟 */
  ctx.save();
  fillLin(ctx, x + 46, wy - 30, x + 54, wy - 8, [[0, "#8a949f"], [1, "#454e5a"]], () => {
    rrPath(ctx, x + 46, wy - 30, 9, 22, 4);
    ctx.fill();
  });
  stroke(ctx, "#333c47", 1.6);
  ctx.restore();

  /* 炮塔（焊接圆顶 + 舱盖） */
  const pivotX = x;
  const pivotY = wy - 44;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  if (hurt > 0) ctx.globalAlpha = 0.9;
  fillRad(ctx, -6, -10, 6, 40, [[0, STEEL[0]], [0.5, STEEL[2]], [1, STEEL[3]]], () => {
    ctx.beginPath();
    ctx.moveTo(-34, 6);
    ctx.quadraticCurveTo(-40, -28, 0, -34);
    ctx.quadraticCurveTo(40, -28, 34, 6);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.6);
  /* 炮塔焊接纹理 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-34, 6);
  ctx.quadraticCurveTo(-40, -28, 0, -34);
  ctx.quadraticCurveTo(40, -28, 34, 6);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = "rgba(40,48,58,0.45)";
  ctx.lineWidth = 1.3;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 11, -34);
    ctx.lineTo(i * 11 + 4, 6);
    ctx.stroke();
  }
  ctx.restore();
  /* 舱盖 */
  fillRad(ctx, -14, -10, 1, 13, [[0, "#7c899a"], [1, "#454e5a"]], () => {
    ctx.beginPath();
    ctx.arc(-14, -10, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 1.8);
  specHighlight(ctx, -18, -16, 4, 3, -0.5, 0.6);

  /* 炮管（随瞄准角旋转，后坐回缩） */
  ctx.save();
  ctx.rotate(aim);
  const back = -recoil * 10;
  ctx.translate(back, 0);
  const L = 90;
  /* 炮管本体 */
  fillLin(ctx, 0, -11, 0, 11, [[0, STEEL[0]], [0.45, STEEL[2]], [0.6, shadeColor(STEEL[3], 14)], [1, STEEL[3]]], () => {
    rrPath(ctx, -4, -11, L + 8, 22, 10);
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.4);
  /* 热护套环 */
  for (const bx of [22, 50, 74]) {
    fillLin(ctx, bx, -12, bx, 12, [[0, "#5a6573"], [0.5, "#9aa6b4"], [1, "#3a4350"]], () => {
      rrPath(ctx, bx, -12.5, 8, 25, 4);
      ctx.fill();
    });
    stroke(ctx, "#2c343f", 1.4);
  }
  /* 炮口制退器 */
  fillRad(ctx, L + 4, 0, 2, 14, [[0, "#cfd8e0"], [0.6, "#7c899a"], [1, "#454e5a"]], () => {
    ellipsePath(ctx, L + 4, 0, 8, 14);
    ctx.fill();
  });
  stroke(ctx, "#2c343f", 2.2);
  /* 制退器开槽 */
  ctx.strokeStyle = "#2c343f";
  ctx.lineWidth = 2;
  for (const oy of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(L, oy);
    ctx.lineTo(L + 9, oy);
    ctx.stroke();
  }
  /* 管身高光 */
  ctx.save();
  rrPath(ctx, -4, -11, L + 8, 22, 10);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  rrPath(ctx, 0, -8, L, 5, 3);
  ctx.fill();
  ctx.restore();
  /* 炮口蓄力辉光 */
  if (charge > 0 || firePulse > 0) {
    const grow = Math.max(charge, firePulse);
    const r = 5 + grow * 16;
    glowDot(ctx, L + 12, 0, r * 2.6, "rgba(255,176,32,0.6)", 0.92);
    fillRad(ctx, L + 12, 0, 1, r, [[0, "#fff3c4"], [0.55, "#ffb020"], [1, "#d9801a"]], () => {
      ctx.beginPath();
      ctx.arc(L + 12, 0, r, 0, Math.PI * 2);
      ctx.fill();
    });
    stroke(ctx, "rgba(150,90,10,0.9)", 2);
    if (charge > 0.9) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(L + 7, -r * 0.35, r * 0.2, 0, Math.PI * 2);
      ctx.arc(L + 16, r * 0.3, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.restore();

  /* 受击闪红 */
  if (hurt > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(255,60,40," + hurt * 0.5 + ")";
    ctx.beginPath();
    ctx.arc(x, groundY - 40, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }

  /* 双倍火力金光 */
  if (doubleT > 0) {
    glowDot(ctx, x, pivotY, 66, "rgba(255,176,32,0.5)", 0.4 + 0.2 * Math.sin(t * 6));
  }
}
