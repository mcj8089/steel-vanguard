/* =========================================================================
   painter.js — 矢量卡通绘制工具库
   -------------------------------------------------------------------------
   提供贝塞尔有机形状、多段渐变、描边、绒毛、光斑等低级画笔。
   所有角色 / 场景美术都基于这些工具逐笔绘制（矢量卡通风格：
   多重渐变 + 高光 + 描边 + 细节纹理），禁止纯几何占位。
   注意：lerp/clamp 统一从 core/utils.js 引入，这里只保留内部使用。
   ========================================================================= */

function _lerp(a, b, t) {
  return a + (b - a) * t;
}

function _clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* 平滑闭合曲线：把一组点连成有机外形（Catmull-Rom → bezier） */
export function blobPath(ctx, pts, closed = true) {
  const n = pts.length;
  if (n < 3) return;
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
  }
  ctx.closePath();
}

/* 椭圆路径 */
export function ellipsePath(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

/* 圆角矩形路径 */
export function rrPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/* 水滴形路径（尖朝上） */
export function dropPath(ctx, x, y, r, stretch = 1.35) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * stretch);
  ctx.bezierCurveTo(x + r * 0.95, y - r * 0.25, x + r, y + r * 0.35, x, y + r * 0.9);
  ctx.bezierCurveTo(x - r, y + r * 0.35, x - r * 0.95, y - r * 0.25, x, y - r * stretch);
  ctx.closePath();
}

/* 花瓣形路径（沿 +x 方向长度 len，宽 wid） */
export function petalPath(ctx, x, y, len, wid, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.32, -wid * 0.72, len * 0.88, -wid * 0.5, len, 0);
  ctx.bezierCurveTo(len * 0.88, wid * 0.5, len * 0.32, wid * 0.72, 0, 0);
  ctx.closePath();
  ctx.restore();
}

/* 线性渐变填充 */
export function fillLin(ctx, x0, y0, x1, y1, stops, drawFn) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([off, col]) => g.addColorStop(off, col));
  ctx.fillStyle = g;
  drawFn();
}

/* 径向渐变填充 */
export function fillRad(ctx, x, y, r0, r1, stops, drawFn) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([off, col]) => g.addColorStop(off, col));
  ctx.fillStyle = g;
  drawFn();
}

/* 卡通描边 */
export function stroke(ctx, color, w, join = "round") {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineJoin = join;
  ctx.lineCap = "round";
  ctx.stroke();
}

/* 内高光：在已有形状内叠一层顶部柔光（需当前 path） */
export function topGloss(ctx, y0, y1, alpha = 0.5) {
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(255,255,255," + alpha + ")");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(ctx.canvas ? -1e4 : 0, y0, 2e4, y1 - y0);
  ctx.restore();
}

/* 椭圆软阴影（贴地） */
export function groundShadow(ctx, x, y, rx, ry, alpha = 0.28) {
  ctx.save();
  ellipsePath(ctx, x, y, rx, ry);
  ctx.fillStyle = "rgba(30,42,12," + alpha + ")";
  ctx.filter = "blur(2px)";
  ctx.fill();
  ctx.filter = "none";
  ctx.restore();
}

/* 绒毛：沿圆周画许多细短毛 */
export function fuzz(ctx, cx, cy, r, count, len, color, arc0 = 0, arc1 = Math.PI * 2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const a = arc0 + (arc1 - arc0) * ((i + 0.5) / count);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const wob = Math.sin(i * 12.9898) * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx + ca * r * 0.92, cy + sa * r * 0.92);
    ctx.quadraticCurveTo(
      cx + ca * (r + len * 0.5) + wob * 3, cy + sa * (r + len * 0.5),
      cx + ca * (r + len) - wob * 2, cy + sa * (r + len)
    );
    ctx.stroke();
  }
  ctx.restore();
}

/* 光点（柔和圆形光斑） */
export function glowDot(ctx, x, y, r, color, alpha = 0.8) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* 高光小椭圆（水珠感） */
export function specHighlight(ctx, x, y, rx, ry, rot = -0.5, alpha = 0.85) {
  ctx.save();
  ellipsePath(ctx, x, y, rx, ry, rot);
  ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
  ctx.fill();
  ctx.restore();
}

/* 五角星路径 */
export function starPath(ctx, x, y, rOut, rIn, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = rot + (Math.PI * i) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* 六边形路径（蜂窝） */
export function hexPath(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (Math.PI / 3) * i;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* 带纹理的条纹腹部：clip 后画弧形条纹 */
export function stripedBelly(ctx, bodyFn, stripes, colors) {
  ctx.save();
  bodyFn();
  ctx.clip();
  stripes.forEach((sy, i) => {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(0, sy, 60, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

/* 画一朵程序化小野花（前景装饰用，非几何占位：多层花瓣+花心+茎叶） */
export function drawWildflower(ctx, x, y, s, t, petalColor, coreColor, sway = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway * 0.06);
  /* 茎 */
  fillLin(ctx, 0, -34 * s, 0, 0, [[0, "#3f7d22"], [1, "#57a32e"]], () => {
    ctx.beginPath();
    ctx.moveTo(-1.6 * s, 0);
    ctx.quadraticCurveTo(2 * s, -18 * s, -0.6 * s, -34 * s);
    ctx.lineTo(1.4 * s, -34 * s);
    ctx.quadraticCurveTo(4.4 * s, -18 * s, 2.4 * s, 0);
    ctx.closePath();
    ctx.fill();
  });
  /* 叶 */
  petalPath(ctx, 0.6 * s, -16 * s, 11 * s, 4.2 * s, -1.15 + sway * 0.03);
  ctx.fillStyle = "#4c922a";
  ctx.fill();
  stroke(ctx, "#39701d", 1);
  petalPath(ctx, -0.4 * s, -22 * s, 10 * s, 4 * s, 2.0 + sway * 0.03);
  ctx.fillStyle = "#57a32e";
  ctx.fill();
  stroke(ctx, "#39701d", 1);
  /* 花瓣两圈 */
  const petals = 8;
  for (let ring = 0; ring < 2; ring++) {
    const pr = ring === 0 ? 8.6 * s : 5.6 * s;
    const rotOff = ring === 0 ? t * 0.12 : t * 0.12 + Math.PI / petals;
    for (let i = 0; i < petals; i++) {
      const a = rotOff + (Math.PI * 2 * i) / petals;
      petalPath(ctx, 0, -36 * s, pr, pr * 0.42, a);
      ctx.fillStyle = ring === 0 ? petalColor : shadeColor(petalColor, 16);
      ctx.fill();
      stroke(ctx, "rgba(60,34,4,0.35)", 1);
    }
  }
  /* 花心 */
  fillRad(ctx, 0, -36 * s, 0.5, 4.6 * s, [[0, coreColor], [0.7, shadeColor(coreColor, -24)], [1, shadeColor(coreColor, -44)]], () => {
    ctx.beginPath();
    ctx.arc(0, -36 * s, 4.6 * s, 0, Math.PI * 2);
    ctx.fill();
  });
  specHighlight(ctx, -1.5 * s, -37.6 * s, 1.6 * s, 1.0 * s, -0.5, 0.7);
  ctx.restore();
}

/* 十六进制颜色加深/提亮 */
export function shadeColor(hex, amt) {
  const h = hex.replace("#", "");
  const num = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const r = _clamp(((num >> 16) & 255) + amt, 0, 255);
  const g = _clamp(((num >> 8) & 255) + amt, 0, 255);
  const b = _clamp((num & 255) + amt, 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}
