/* =========================================================================
   share.js — 社媒分享面板与分享卡片
   -------------------------------------------------------------------------
   - 移动端优先 Web Share API（可带图）
   - 桌面端各平台官方分享 URL（Facebook / X / Reddit / WhatsApp /
     Telegram / LinkedIn）
   - TikTok / Instagram / YouTube：Canvas 实时截取游戏画面生成分享卡片
     （昵称 + Logo + 分数 + 二维码 + 站点网址），保存后去对应 App 粘贴链接
   - 每次分享触发 SDK 埋点（平台 + 结果）
   ========================================================================= */

import { GAME_CONFIG } from "../../config/game.config.js";
import { $, copyText, downloadCanvas, canvasToBlob, downloadBlob, safeNickname, formatScore } from "../core/utils.js";
import { brandSvg, brandColor } from "./icons.js";
import { QR_SIZE, QR_MATRIX } from "../core/qr-data.js";

const CARD_W = GAME_CONFIG.share.cardWidth;
const CARD_H = GAME_CONFIG.share.cardHeight;

/* 平台是否走直链分享（否则走卡片+复制链接） */
function isDirectChannel(ch) {
  return ["facebook", "x", "reddit", "whatsapp", "telegram", "linkedin"].indexOf(ch) >= 0;
}

export class SharePanel {
  constructor(sdk, getShot) {
    this.sdk = sdk;
    this.getShot = getShot; /* () => canvas：实时截取游戏画面 */
    this.nickname = sdk.save.data.nickname || "";
    this.lastScore = null;
    this.canvas = $("#share-canvas");
  }

  /* 打开面板并渲染卡片 */
  open(score) {
    this.lastScore = score !== undefined ? score : null;
    const input = $("#share-nickname");
    input.value = this.nickname;
    this.renderChannels();
    this.renderCaption();
    this.drawCard();
    this.sdk.track("share_open", {});
  }

  renderChannels() {
    const box = $("#share-channels");
    box.innerHTML = "";
    for (const ch of GAME_CONFIG.share.channels) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "share__channel";
      btn.setAttribute("aria-label", this.sdk.t("share." + ch));
      btn.innerHTML = brandSvg(ch) + "<span>" + this.sdk.t("share." + ch) + "</span>";
      btn.addEventListener("click", () => this.shareTo(ch));
      box.appendChild(btn);
    }
  }

  defaultCaption() {
    const score = this.lastScore;
    return this.sdk.t("share.defaultCaption", {
      score: score ? formatScore(score) : "★",
      url: GAME_CONFIG.gameUrl,
    });
  }

  renderCaption() {
    $("#share-caption").value = this.defaultCaption();
  }

  bind() {
    $("#share-nickname").addEventListener("input", (e) => {
      this.nickname = safeNickname(e.target.value);
      this.sdk.save.patch({ nickname: this.nickname });
      this.drawCard();
    });
    $("#btn-download-card").addEventListener("click", async () => {
      const ok = await downloadCanvas(this.canvas, "hive-guardians-share.png");
      if (ok) this.sdk.ui && this.sdk.ui.toast(this.sdk.t("share.cardSaved"));
      this.sdk.track("share", { channel: "card_download", result: ok ? "ok" : "fail" });
    });
    $("#btn-native-share").addEventListener("click", async () => {
      this.drawCard();
      const blob = await canvasToBlob(this.canvas);
      const file = blob && blob.type ? new File([blob], "hive-guardians.png", { type: "image/png" }) : null;
      const payload = {
        title: GAME_CONFIG.name,
        text: $("#share-caption").value || this.defaultCaption(),
        url: GAME_CONFIG.gameUrl,
      };
      if (file && this.sdk.canShareFile(file)) payload.files = [file];
      const result = await this.sdk.nativeShare(payload);
      if (result === "unsupported") {
        this.sdk.ui && this.sdk.ui.toast(this.sdk.t("share.note"));
      }
      this.sdk.save.registerShare();
    });
    $("#btn-copy-caption").addEventListener("click", async () => {
      const ok = await copyText($("#share-caption").value || this.defaultCaption());
      this.sdk.ui && this.sdk.ui.toast(this.sdk.t(ok ? "share.captionCopied" : "share.note"));
    });
    $("#btn-copy-link").addEventListener("click", async () => {
      const ok = await copyText(GAME_CONFIG.gameUrl);
      this.sdk.ui && this.sdk.ui.toast(this.sdk.t(ok ? "share.linkCopied" : "share.note"));
      this.sdk.save.registerShare();
    });
  }

  async shareTo(channel) {
    const text = $("#share-caption").value || this.defaultCaption();
    if (this.sdk.canNativeShare() && (navigator.userAgentData && navigator.userAgentData.mobile || /Mobi|Android|iPhone/i.test(navigator.userAgent))) {
      /* 移动端：优先原生分享面板 */
      const blob = await canvasToBlob(this.canvas);
      const file = blob && blob.type ? new File([blob], "hive-guardians.png", { type: "image/png" }) : null;
      const payload = { text, title: GAME_CONFIG.name, url: GAME_CONFIG.gameUrl };
      if (file && this.sdk.canShareFile(file)) payload.files = [file];
      const result = await this.sdk.nativeShare(payload);
      if (result === "shared") {
        this.sdk.save.registerShare();
        this.sdk.track("share", { channel, result: "native" });
        return;
      }
      if (result === "abort") return;
    }
    if (isDirectChannel(channel)) {
      const url = this.sdk.shareUrlFor(channel, text);
      const ok = this.sdk.openExternal(url);
      this.sdk.save.registerShare();
      this.sdk.track("share", { channel, result: ok ? "web" : "blocked" });
    } else {
      /* TikTok / Instagram / YouTube：提示保存卡片 + 打开对应上传页 */
      const ok = await downloadCanvas(this.canvas, "hive-guardians-share.png");
      if (ok && this.sdk.ui) this.sdk.ui.toast(this.sdk.t("share.cardSaved"));
      const target = this.sdk.cardChannelTarget(channel);
      if (target) this.sdk.openExternal(target);
      this.sdk.save.registerShare();
      this.sdk.track("share", { channel, result: ok ? "card" : "card_fail" });
    }
  }

  /* ------------------------------------------------------------- 卡片绘制 */

  drawCard() {
    const ctx = this.canvas.getContext("2d");
    const W = CARD_W, H = CARD_H;
    ctx.clearRect(0, 0, W, H);

    /* 背景：琥珀渐变 + 光斑 */
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#fff3c8");
    bg.addColorStop(0.45, "#ffd66b");
    bg.addColorStop(1, "#e8961f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) {
      const gx = Math.sin(i * 7.3) * W * 0.5 + W / 2;
      const gy = Math.cos(i * 3.1) * H * 0.5 + H / 2;
      const gr = 30 + (i % 5) * 26;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, "rgba(255,255,255,0.16)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }

    /* 蜂窝暗纹 */
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#8a4a0b";
    ctx.lineWidth = 3;
    const hr = 46;
    for (let row = -1; row < H / (hr * 0.86) + 1; row++) {
      for (let col = -1; col < W / (hr * 0.75) + 1; col++) {
        const hx = col * hr * 1.5;
        const hy = row * hr * 0.866 + (col % 2 ? hr * 0.433 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = hx + Math.cos(a) * hr;
          const py = hy + Math.sin(a) * hr;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    /* 游戏截图（带描边卡片相框） */
    const shot = this.getShot && this.getShot();
    const frameX = 70, frameY = 170, frameW = W - 140, frameH = 560;
    ctx.save();
    this._rr(ctx, frameX - 14, frameY - 14, frameW + 28, frameH + 28, 34);
    ctx.fillStyle = "rgba(58,36,16,0.9)";
    ctx.fill();
    if (shot) {
      /* cover 裁剪 */
      const sw = shot.width, sh = shot.height;
      const scale = Math.max(frameW / sw, frameH / sh);
      const dw = sw * scale, dh = sh * scale;
      ctx.save();
      this._rr(ctx, frameX, frameY, frameW, frameH, 24);
      ctx.clip();
      ctx.drawImage(shot, frameX + (frameW - dw) / 2, frameY + (frameH - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#ffe9a8";
      this._rr(ctx, frameX, frameY, frameW, frameH, 24);
      ctx.fill();
    }
    /* 相框描边 */
    this._rr(ctx, frameX - 14, frameY - 14, frameW + 28, frameH + 28, 34);
    ctx.strokeStyle = "rgba(255,236,170,0.85)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    /* Logo 区：太阳花徽章 + 标题 */
    this._sunflower(ctx, 130, 120, 52);
    ctx.fillStyle = "#4a2c07";
    ctx.font = "800 92px 'Baloo 2','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(GAME_CONFIG.name, 210, 112);
    ctx.font = "700 40px 'Nunito','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "rgba(74,44,7,0.75)";
    ctx.fillText(GAME_CONFIG.brand + " · " + GAME_CONFIG.subtitle, 212, 165);

    /* 分数条 */
    if (this.lastScore !== null) {
      const bandY = frameY + frameH - 96;
      ctx.save();
      this._rr(ctx, frameX + 24, bandY, frameW - 48, 76, 38);
      ctx.fillStyle = "rgba(46,28,8,0.82)";
      ctx.fill();
      ctx.fillStyle = "#ffd66b";
      ctx.font = "800 44px 'Baloo 2','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(this.sdk.t("hud.score"), frameX + 64, bandY + 40);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 52px 'Baloo 2','Segoe UI',sans-serif";
      ctx.fillText(formatScore(this.lastScore), frameX + frameW - 64, bandY + 42);
      ctx.restore();
    }

    /* 昵称 */
    ctx.textAlign = "center";
    ctx.fillStyle = "#4a2c07";
    ctx.font = "800 46px 'Baloo 2','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    const nick = this.nickname || (this.sdk.i18n.locale === "zh" ? "钢铁炮手" : "Steel Gunner");
    ctx.fillText("★ " + nick + " ★", W / 2, frameY + frameH + 66);

    /* 底部：二维码 + 站点 */
    const qy = H - 190;
    this._qr(ctx, 96, qy, 128);
    ctx.textAlign = "left";
    ctx.fillStyle = "#4a2c07";
    ctx.font = "900 46px 'Nunito','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillText("pipygames.com", 262, qy + 52);
    ctx.font = "700 30px 'Nunito','Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "rgba(74,44,7,0.7)";
    ctx.fillText(GAME_CONFIG.gameUrl.replace("https://", ""), 262, qy + 96);
  }

  _rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _qr(ctx, x, y, size) {
    const n = QR_SIZE;
    const cell = size / n;
    ctx.save();
    ctx.fillStyle = "#fffdf4";
    this._rr(ctx, x - 10, y - 10, size + 20, size + 20, 14);
    ctx.fill();
    ctx.fillStyle = "#2c1d0c";
    for (let r = 0; r < n; r++) {
      const row = QR_MATRIX[r];
      for (let c = 0; c < n; c++) {
        if (row[c] === "1") ctx.fillRect(x + c * cell, y + r * cell, cell + 0.4, cell + 0.4);
      }
    }
    ctx.restore();
  }

  /* 太阳花徽章（分享卡片 Logo） */
  _sunflower(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 12 : 8;
      const len = ring === 0 ? r : r * 0.68;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (ring ? 0.26 : 0);
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(len * 0.4, -r * 0.26, len * 0.9, -r * 0.16, len, 0);
        ctx.bezierCurveTo(len * 0.9, r * 0.16, len * 0.4, r * 0.26, 0, 0);
        ctx.closePath();
        ctx.fillStyle = ring === 0 ? "#ffc93c" : "#f7b733";
        ctx.fill();
        ctx.strokeStyle = "#a45c0c";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
    const core = ctx.createRadialGradient(-r * 0.15, -r * 0.2, 1, 0, 0, r * 0.52);
    core.addColorStop(0, "#a06a24");
    core.addColorStop(1, "#5b3a17");
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = core;
    ctx.fill();
    ctx.strokeStyle = "#4a2c07";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}
