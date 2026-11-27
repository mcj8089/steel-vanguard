/* =========================================================================
   drops.js — 空投补给箱
   -------------------------------------------------------------------------
   上方军用降落伞（分块伞衣 + 伞绳），垂下吊索，吊着一只类型色金属补给箱，
   箱面绘对应符号（炮弹=弹药 / ×2=双倍 / 盾=护盾 / 十字=维修 / 时钟=续时 /
   星=积分）。整体为钟摆摆动。
   ========================================================================= */

import {
  fillLin, fillRad, stroke, ellipsePath, dropPath, specHighlight,
  glowDot, starPath, shadeColor,
} from "./painter.js";

const GLYPHS = {
  nectar: "shells",
  double: "x2",
  shield: "shield",
  jelly: "cross",
  sunseed: "clock",
  pollen: "star",
};

function parachute(ctx, x, y, r, t, accent) {
  /* 伞衣：分块圆顶 */
  ctx.save();
  ctx.translate(x, y);
  fillLin(ctx, -r, -r * 0.5, r, r * 0.4, [[0, "#e8e2d6"], [0.5, "#cfc6b4"], [1, "#a89e88"]], () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, Math.PI * 2);
    ctx.lineTo(r, r * 0.12);
    ctx.quadraticCurveTo(0, r * 0.5, -r, r * 0.12);
    ctx.closePath();
    ctx.fill();
  });
  stroke(ctx, "#7c7060", 2);
  /* 伞衣分块 */
  ctx.strokeStyle = "rgba(90,80,64,0.6)";
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(i * r * 0.42, -r * 0.92);
    ctx.stroke();
  }
  /* 顶饰 */
  fillRad(ctx, 0, -r * 0.02, 1, r * 0.16, [[0, accent], [1, shadeColor(accent, -40)]], () => {
    ctx.beginPath();
    ctx.arc(0, -r * 0.02, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawGlyph(ctx, kind, r) {
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.strokeStyle = "rgba(20,26,32,0.85)";
  ctx.fillStyle = "rgba(20,26,32,0.85)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (GLYPHS[kind] || "shells") {
    case "shells": {
      for (const dx of [-r * 0.35, r * 0.35]) {
        fillLin(ctx, dx - r * 0.22, -r * 0.3, dx + r * 0.22, r * 0.4, [[0, "#ffd24a"], [1, "#c8860f"]], () => {
          ellipsePath(ctx, dx, r * 0.06, r * 0.24, r * 0.34);
          ctx.fill();
        });
        stroke(ctx, "#5b4212", 1.4);
      }
      break;
    }
    case "x2":
      ctx.font = "800 " + r * 0.95 + "px 'Baloo 2', 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("×2", 0, r * 0.06);
      break;
    case "shield": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(r * 0.42, -r * 0.28);
      ctx.lineTo(r * 0.42, r * 0.12);
      ctx.quadraticCurveTo(r * 0.42, r * 0.5, 0, r * 0.6);
      ctx.quadraticCurveTo(-r * 0.42, r * 0.5, -r * 0.42, r * 0.12);
      ctx.lineTo(-r * 0.42, -r * 0.28);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "cross": {
      rrPathSafe(ctx, -r * 0.16, -r * 0.5, r * 0.32, r * 1.0, r * 0.1);
      ctx.fill();
      rrPathSafe(ctx, -r * 0.5, -r * 0.16, r * 1.0, r * 0.32, r * 0.1);
      ctx.fill();
      break;
    }
    case "clock": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 0.3);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.22, r * 0.1);
      ctx.stroke();
      break;
    }
    case "star":
      starPath(ctx, 0, 0, r * 0.5, r * 0.22, 5);
      ctx.fill();
      break;
  }
}

function rrPathSafe(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * 绘制一个补给箱
 * @param {object} d {x, y, type, color, sway}
 */
export function drawDrop(ctx, d, t) {
  const color = d.color;
  const dark = shadeColor(color, -70);
  const swing = Math.sin(d.sway) * 0.2;
  const R = 30;
  const ropeLen = 50;

  ctx.save();
  ctx.translate(d.x, d.y);

  /* 降落伞 */
  parachute(ctx, 0, 0, R, t, color);

  /* 伞绳（钟摆偏转） */
  ctx.save();
  ctx.translate(0, R * 0.1);
  ctx.rotate(swing);
  ctx.strokeStyle = "rgba(230,224,210,0.95)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const bx = (i - 2) * (R * 0.34);
    ctx.beginPath();
    ctx.moveTo(bx, 2);
    ctx.quadraticCurveTo(bx * 0.45, ropeLen * 0.55, 0, ropeLen);
    ctx.stroke();
  }

  /* 补给箱 */
  ctx.translate(0, ropeLen + 4);
  const bob = Math.sin(t * 2.4 + d.sway * 2) * 0.04;
  ctx.scale(1 + bob, 1 - bob);
  glowDot(ctx, 0, 0, 30, color, 0.5);
  /* 箱体 */
  ctx.save();
  fillLin(ctx, -16, -14, 16, 14, [[0, shadeColor(color, 50)], [0.5, color], [1, dark]], () => {
    rrPathSafe(ctx, -16, -14, 32, 28, 5);
    ctx.fill();
  });
  stroke(ctx, dark, 2.2);
  ctx.restore();
  /* 箱体加固边 + 铆钉 */
  ctx.save();
  rrPathSafe(ctx, -16, -14, 32, 28, 5);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(-14, -12, 28, 24);
  ctx.fillStyle = "rgba(20,26,32,0.5)";
  for (const cx of [-12, 12]) for (const cy of [-10, 10]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  /* 内部符号 */
  ctx.save();
  ctx.translate(0, 1);
  drawGlyph(ctx, d.type, 15);
  ctx.restore();
  specHighlight(ctx, -6, -9, 4, 6, -0.4, 0.85);
  ctx.restore();

  ctx.restore();
}
