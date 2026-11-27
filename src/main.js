/* =========================================================================
   main.js — 启动与界面接线
   -------------------------------------------------------------------------
   域名锁 → 闪屏加载 → 主菜单 → 游戏（HUD 轮询 / 暂停 / 结算弹窗）
   + 设置 / 玩法说明 / 分享面板 / 引导 / toast。
   ========================================================================= */

import { GAME_CONFIG } from "../config/game.config.js";
import { LEVELS } from "../config/levels.js";
import { GameSDK } from "./sdk/sdk.js";
import { Game } from "./game/engine.js";
import { Tutorial } from "./game/tutorial.js";
import { SharePanel } from "./ui/share.js";
import { applyIcons } from "./ui/icons.js";
import { drawCannon } from "./art/defender.js";
import { drawDrop } from "./art/drops.js";
import { drawHoneyBlob, drawThornBomb } from "./art/effects.js";
import {
  $, $$, clamp, formatScore, formatTime, wait,
} from "./core/utils.js";

const sdk = new GameSDK().init();

/* --------------------------------------------------------------- 域名锁 */

function bootDomainGuard() {
  if (sdk.guard.allowed) return;
  const screen = $("#domain-screen");
  screen.hidden = false;
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("is-active"));
  const count = $("#domain-countdown");
  sdk.guard.startRedirect((left) => {
    count.textContent = sdk.t("domain.countdown", { n: left });
  });
  return true;
}

/* ---------------------------------------------------------------- toast */

const toastRoot = $("#toast-root");
function toast(text, ms = 2400) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 350);
  }, ms);
}
sdk.ui = { toast };

/* ------------------------------------------------------------- 屏幕路由 */

const screens = {
  splash: $("#screen-splash"),
  menu: $("#screen-menu"),
  game: $("#screen-game"),
};
let currentScreen = "splash";
function goto(name) {
  Object.values(screens).forEach((s) => s.classList.remove("is-active"));
  screens[name].classList.add("is-active");
  currentScreen = name;
}

/* ---------------------------------------------------------------- 弹窗 */

const modalRoot = $("#modal-root");
let openModalName = null;
function openModal(name) {
  modalRoot.classList.add("is-open");
  modalRoot.setAttribute("aria-hidden", "false");
  $$(".modal", modalRoot).forEach((m) => m.classList.toggle("is-open", m.dataset.modal === name));
  openModalName = name;
  if (name === "pause") game.pause();
}
function closeModal() {
  modalRoot.classList.remove("is-open");
  modalRoot.setAttribute("aria-hidden", "true");
  $$(".modal", modalRoot).forEach((m) => m.classList.remove("is-open"));
  if (openModalName === "pause" && currentScreen === "game" && game.state === "playing") game.resume();
  openModalName = null;
}
$("#modal-backdrop").addEventListener("click", () => {
  if (openModalName !== "confirm") closeModal();
});
$$("[data-close]", modalRoot).forEach((btn) => btn.addEventListener("click", closeModal));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && openModalName && openModalName !== "confirm") closeModal();
  if ((e.key === "p" || e.key === "P") && currentScreen === "game" && !openModalName && game.state === "playing") openModal("pause");
});

function confirmDialog(title, body, onYes) {
  $("#confirm-title").textContent = title;
  $("#confirm-body").textContent = body;
  openModal("confirm");
  const yes = $("#btn-confirm-yes");
  const no = $("#btn-confirm-no");
  const cleanup = () => {
    yes.removeEventListener("click", onOk);
    no.removeEventListener("click", onNo);
  };
  const onOk = () => { cleanup(); closeModal(); onYes(); };
  const onNo = () => { cleanup(); closeModal(); };
  yes.addEventListener("click", onOk);
  no.addEventListener("click", onNo);
}

/* ------------------------------------------------------------- 游戏实例 */

const canvas = $("#game-canvas");
const game = new Game(canvas, sdk);
window.__hive = game; /* 调试/录制脚本用 */

const tutorial = new Tutorial(game, sdk, $("#tutorial-layer"));
let sharePanel = null;

/* 游戏回调 → UI */
game.on.announce = (title, sub) => {
  const box = $("#announce");
  $("#announce-title").textContent = title;
  $("#announce-sub").textContent = sub;
  box.hidden = false;
  box.style.animation = "none";
  void box.offsetWidth; /* 重触发动画 */
  box.style.animation = "";
  clearTimeout(game._announceT);
  game._announceT = setTimeout(() => { box.hidden = true; }, 2200);
};

let whisperT = 0;
game.on.whisper = (text) => {
  const el = $("#game-whisper");
  el.textContent = text;
  el.classList.add("is-visible");
  clearTimeout(whisperT);
  whisperT = setTimeout(() => el.classList.remove("is-visible"), 2200);
};

game.on.boss = (def) => {
  const bar = $("#boss-bar");
  bar.hidden = !def;
  if (def) {
    $("#boss-phase").hidden = !def.boss.enraged;
  }
};

game.on.waveClear = (data) => {
  $("#complete-title").textContent = sdk.t("complete.title");
  $("#complete-score").textContent = formatScore(data.score);
  $("#complete-kills").textContent = data.kills;
  $("#complete-time").textContent = formatTime(data.timeLeft);
  const isBest = data.score >= sdk.save.bestScore && data.score > 0;
  $("#complete-badge").hidden = !isBest;
  drawMedal($("#complete-medal"), data.wave);
  openModal("complete");
};

game.on.gameOver = (data) => {
  $("#gameover-reason").textContent = sdk.t("gameover.reason." + data.reason);
  $("#gameover-score").textContent = formatScore(data.score);
  $("#gameover-best").textContent = formatScore(Math.max(data.best, data.score));
  openModal("gameover");
  if (data.score > sdk.save.bestScore) toast(sdk.t("toast.best"));
};

game.on.victory = (data) => {
  $("#victory-score").textContent = formatScore(data.score);
  $("#victory-kills").textContent = data.kills;
  $("#victory-waves").textContent = data.waves;
  openModal("victory");
};

/* 结算奖章：程序化绘制小太阳花 + 波次数 */
function drawMedal(el, wave) {
  el.innerHTML = "";
  const cv = document.createElement("canvas");
  cv.width = 160; cv.height = 86;
  const ctx = cv.getContext("2d");
  const cx = 80, cy = 46;
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 10 : 7;
    const len = ring === 0 ? 30 : 20;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (ring ? 0.3 : 0);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.4, -13, len * 0.9, -7, len, 0);
      ctx.bezierCurveTo(len * 0.9, 7, len * 0.4, 13, 0, 0);
      ctx.closePath();
      ctx.fillStyle = ring === 0 ? "#ffc93c" : "#ffe08a";
      ctx.fill();
      ctx.strokeStyle = "#a45c0c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fillStyle = "#5b3a17";
  ctx.fill();
  ctx.strokeStyle = "#4a2c07";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "800 20px 'Baloo 2','Segoe UI',sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(wave), cx, cy + 1);
  el.appendChild(cv);
}

/* ------------------------------------------------------------- HUD 轮询 */

const hudRefs = {
  score: $("#hud-score"),
  time: $("#hud-time"),
  timeStat: $("#hud-time-stat"),
  timeFill: $("#time-fill"),
  wave: $("#hud-wave"),
  waveName: $("#hud-wave-name"),
  waveKind: $("#hud-wave-kind"),
  hearts: $("#hud-hearts"),
  pips: $("#hud-honey-pips"),
  buffShield: $("#hud-buff-shield"),
  buffDouble: $("#hud-buff-double"),
  combo: $("#hud-combo"),
  mult: $("#hud-mult"),
  bossFill: $("#boss-hp-fill"),
  bossPhase: $("#boss-phase"),
};
let hudScoreShown = 0;
let lastHudState = "";

function buildHudStatics() {
  hudRefs.hearts.innerHTML = "";
  for (let i = 0; i < 5; i++) {
    const s = document.createElement("span");
    s.className = "hud__heart";
    s.innerHTML = '<svg viewBox="0 0 24 24"><path fill="#ff6f91" stroke="#b03050" stroke-width="1.2" d="M12 20.6C6.6 17 3.2 13.6 3.2 9.6c0-2.8 2.1-4.9 4.7-4.9 1.7 0 3.2.9 4.1 2.3a4.9 4.9 0 0 1 4.1-2.3c2.6 0 4.7 2.1 4.7 4.9 0 4-3.4 7.4-8.8 11z"/></svg>';
    hudRefs.hearts.appendChild(s);
  }
  hudRefs.pips.innerHTML = "";
  for (let i = 0; i < GAME_CONFIG.ammo.max; i++) {
    const s = document.createElement("span");
    s.className = "hud__pip";
    hudRefs.pips.appendChild(s);
  }
}

function hudTick() {
  if (currentScreen !== "game") return;
  const h = game.hudSnapshot();
  /* 分数滚动 */
  hudScoreShown += (h.score - hudScoreShown) * 0.18;
  if (Math.abs(h.score - hudScoreShown) < 1) hudScoreShown = h.score;
  hudRefs.score.textContent = formatScore(hudScoreShown);
  hudRefs.time.textContent = formatTime(h.time);
  hudRefs.timeStat.classList.toggle("is-low", h.time <= 10 && h.time > 0);
  hudRefs.timeFill.style.height = (h.timeRatio * 100).toFixed(1) + "%";
  hudRefs.wave.textContent = h.wave;
  const loc = sdk.i18n.locale === "zh" ? "zh" : "en";
  hudRefs.waveName.textContent = h.waveName[loc];
  hudRefs.waveKind.textContent = h.isBoss ? sdk.t("hud.boss") : sdk.t("hud.wave");
  hudRefs.waveKind.classList.toggle("is-boss", h.isBoss);
  /* 心 */
  [...hudRefs.hearts.children].forEach((el, i) => {
    el.classList.toggle("is-lost", i >= h.lives);
  });
  /* 蜂蜜格 */
  const full = Math.floor(h.ammo);
  [...hudRefs.pips.children].forEach((el, i) => {
    el.classList.toggle("is-full", i < full);
    el.classList.toggle("is-charging", game.player.charging && i >= full);
  });
  hudRefs.buffShield.hidden = !h.shield;
  hudRefs.buffDouble.hidden = !h.double;
  /* 连击 */
  if (h.combo >= 2) {
    hudRefs.combo.hidden = false;
    hudRefs.mult.textContent = "×" + h.combo;
    /* 重新触发弹跳 */
    if (lastHudState !== "c" + h.combo) {
      hudRefs.combo.style.animation = "none";
      void hudRefs.combo.offsetWidth;
      hudRefs.combo.style.animation = "";
    }
  } else {
    hudRefs.combo.hidden = true;
  }
  /* Boss 血条 */
  if (h.isBoss && game.bossRef) {
    hudRefs.bossFill.style.width = (h.bossHp * 100).toFixed(1) + "%";
    hudRefs.bossPhase.hidden = !h.bossEnraged;
  }
  lastHudState = "c" + h.combo;
  requestAnimationFrame(hudTick);
}

/* --------------------------------------------------------------- 菜单 */

function refreshMenu() {
  $("#menu-best").textContent = formatScore(sdk.save.bestScore);
  const cleared = sdk.save.maxWave - 1;
  $("#menu-waves").textContent = sdk.t("menu.wavesCleared", { n: cleared });
  const comb = $("#menu-comb");
  comb.innerHTML = "";
  LEVELS.forEach((lvl, i) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "menu__cell" + (lvl.waveType === "boss" ? " is-boss" : "");
    if (i + 1 < sdk.save.maxWave) cell.classList.add("is-done");
    if (i + 1 === sdk.save.maxWave) cell.classList.add("is-next");
    cell.setAttribute("aria-label", sdk.t("menu.wave", { n: i + 1, name: lvl.name[sdk.i18n.locale === "zh" ? "zh" : "en"] }));
    const unlocked = i + 1 <= sdk.save.maxWave;
    cell.disabled = !unlocked;
    cell.addEventListener("click", () => {
      if (!unlocked) return;
      startGame(i);
    });
    comb.appendChild(cell);
  });
}

function startGame(waveIndex) {
  goto("game");
  buildHudStatics();
  requestAnimationFrame(hudTick);
  game.startWave(waveIndex, waveIndex === 0);
  hudScoreShown = game.score;
  tutorial.maybeStart();
}

/* 引导事件转发 */
const _origFire = game._fire.bind(game);
game._fire = (charged) => {
  _origFire(charged);
  if (charged) {
    game._tutCharged = true;
    tutorial.onCharged();
  }
  game._tutFired = (game._tutFired || 0) + 1;
};
const _origApplyDrop = game._applyDrop.bind(game);
game._applyDrop = (d) => {
  _origApplyDrop(d);
  tutorial.onDropCaught();
};
const _origSpawnDrop = game._spawnDrop.bind(game);
game._spawnDrop = () => {
  _origSpawnDrop();
  tutorial.onDropSpawned();
};

/* ------------------------------------------------------------- 按钮接线 */

$("#btn-enter").addEventListener("click", async () => {
  await sdk.audio.unlock();
  sdk.startSession();
  sdk.audio.playSfx("uiClick");
  sdk.audio.preloadSfx(["shoot", "shootBig", "pop", "splat", "boom", "pickup", "hurt", "waveClear"]);
  sdk.audio.playMusic("meadow");
  goto("menu");
  refreshMenu();
  sdk.track("enter_menu", {});
});

$("#btn-play").addEventListener("click", () => {
  sdk.audio.playSfx("uiClick");
  startGame(sdk.save.maxWave - 1);
});

$("#btn-howto").addEventListener("click", () => { sdk.audio.playSfx("uiClick"); openModal("howto"); });
$("#btn-share-menu").addEventListener("click", () => {
  sdk.audio.playSfx("uiClick");
  if (!sharePanel) { sharePanel = new SharePanel(sdk, () => canvas); sharePanel.bind(); }
  sharePanel.open(sdk.save.bestScore || null);
  openModal("share");
});
$("#btn-settings").addEventListener("click", () => { sdk.audio.playSfx("uiClick"); openModal("settings"); });
$("#btn-pause").addEventListener("click", () => { openModal("pause"); syncPauseStats(); });
$("#btn-resume").addEventListener("click", () => closeModal());
$("#btn-restart").addEventListener("click", () => {
  closeModal();
  game.startWave(game.waveIndex, game.waveIndex === 0);
  hudScoreShown = game.score;
});
$("#btn-quit").addEventListener("click", () => {
  closeModal();
  game.stop();
  goto("menu");
  refreshMenu();
});

function syncPauseStats() {
  $("#pause-score").textContent = formatScore(game.score);
  $("#pause-wave").textContent = game.waveIndex + 1;
  $("#pause-time").textContent = formatTime(game.timeLeft);
}

/* 结算弹窗按钮 */
$("#btn-next").addEventListener("click", () => {
  closeModal();
  const next = clamp(game.waveIndex + 1, 0, LEVELS.length - 1);
  startGame(next);
});
$("#btn-complete-share").addEventListener("click", () => {
  if (!sharePanel) { sharePanel = new SharePanel(sdk, () => canvas); sharePanel.bind(); }
  sharePanel.open(game.score);
  openModal("share");
});
$("#btn-complete-menu").addEventListener("click", () => { closeModal(); game.stop(); goto("menu"); refreshMenu(); });
$("#btn-retry").addEventListener("click", () => {
  closeModal();
  startGame(game.waveIndex, true);
  hudScoreShown = game.score;
});
$("#btn-gameover-share").addEventListener("click", () => {
  if (!sharePanel) { sharePanel = new SharePanel(sdk, () => canvas); sharePanel.bind(); }
  sharePanel.open(game.score);
  openModal("share");
});
$("#btn-gameover-menu").addEventListener("click", () => { closeModal(); goto("menu"); refreshMenu(); });
$("#btn-victory-share").addEventListener("click", () => {
  if (!sharePanel) { sharePanel = new SharePanel(sdk, () => canvas); sharePanel.bind(); }
  sharePanel.open(game.score);
  openModal("share");
});
$("#btn-victory-again").addEventListener("click", () => { closeModal(); startGame(0, true); hudScoreShown = 0; });
$("#btn-victory-menu").addEventListener("click", () => { closeModal(); goto("menu"); refreshMenu(); });
$("#btn-howto-start").addEventListener("click", () => { closeModal(); startGame(sdk.save.maxWave - 1); });
$("#btn-howto-replay").addEventListener("click", () => {
  sdk.save.patch({ tutorialDone: false });
  closeModal();
  toast(sdk.t("toast.saved"));
});

/* 设置 */
function syncSettings() {
  const s = sdk.save.settings;
  $("#set-music").checked = s.music;
  $("#set-sfx").checked = s.sfx;
  $("#set-reduced").checked = s.reducedMotion;
  $("#set-music-vol").value = Math.round(s.musicVolume * 100);
  $("#set-sfx-vol").value = Math.round(s.sfxVolume * 100);
  $("#set-music-vol").style.setProperty("--val", Math.round(s.musicVolume * 100) + "%");
  $("#set-sfx-vol").style.setProperty("--val", Math.round(s.sfxVolume * 100) + "%");
  $("#btn-music").classList.toggle("is-off", !s.music);
  $("#btn-sfx").classList.toggle("is-off", !s.sfx);
  $("#btn-music-game").classList.toggle("is-off", !s.music);
  $("#btn-sfx-game").classList.toggle("is-off", !s.sfx);
}

function toggleMusic() {
  const s = sdk.save.settings;
  sdk.setAudioSettings({ music: !s.music });
  syncSettings();
  sdk.audio.playSfx("uiClick");
}
function toggleSfx() {
  const s = sdk.save.settings;
  sdk.setAudioSettings({ sfx: !s.sfx });
  syncSettings();
  sdk.audio.playSfx("uiClick");
}
["#btn-music", "#btn-music-game"].forEach((sel) => $(sel).addEventListener("click", toggleMusic));
["#btn-sfx", "#btn-sfx-game"].forEach((sel) => $(sel).addEventListener("click", toggleSfx));
$("#set-music").addEventListener("change", (e) => { sdk.setAudioSettings({ music: e.target.checked }); syncSettings(); });
$("#set-sfx").addEventListener("change", (e) => { sdk.setAudioSettings({ sfx: e.target.checked }); syncSettings(); sdk.audio.playSfx("uiClick"); });
$("#set-reduced").addEventListener("change", (e) => {
  sdk.save.setSetting("reducedMotion", e.target.checked);
  syncSettings();
});
function bindRange(sel, key) {
  const el = $(sel);
  el.addEventListener("input", () => {
    sdk.save.setSetting(key, el.value / 100);
    el.style.setProperty("--val", el.value + "%");
    sdk.audio.setSettings(sdk.save.settings);
  });
}
bindRange("#set-music-vol", "musicVolume");
bindRange("#set-sfx-vol", "sfxVolume");

$("#btn-reset").addEventListener("click", () => {
  confirmDialog(sdk.t("settings.reset"), sdk.t("settings.resetHint"), () => {
    sdk.save.resetProgress();
    syncSettings();
    refreshMenu();
    toast(sdk.t("toast.saved"));
  });
});

/* 玩法说明小图（canvas 动态示意，直接复用正式绘制函数保证风格一致） */
function drawHowtoArtsReal() {
  const t = 1.2;
  const map = {
    "howto-move": (ctx) => {
      ctx.save(); ctx.scale(0.42, 0.42); ctx.translate(64, 128);
      drawCannon(ctx, { x: 64, groundY: 150, aim: -Math.PI / 2 - 0.25, wheelPhase: 0.8, recoil: 0, charge: 0, firePulse: 0, t, shieldT: 0, hurt: 0 });
      ctx.restore();
    },
    "howto-fire": (ctx) => {
      ctx.save(); ctx.scale(0.4, 0.4); ctx.translate(60, 122);
      drawCannon(ctx, { x: 64, groundY: 150, aim: -Math.PI / 2 - 0.2, wheelPhase: 0, recoil: 0.7, charge: 0, firePulse: 0.8, t, shieldT: 0, hurt: 0 });
      ctx.restore();
      drawHoneyBlob(ctx, { x: 74, y: 34, vx: 60, vy: -140, radius: 8, charged: false, seed: 2 }, t);
    },
    "howto-charge": (ctx) => {
      drawHoneyBlob(ctx, { x: 64, y: 66, vx: 0, vy: -40, radius: 22, charged: true, seed: 4 }, t);
      drawThornBomb(ctx, { x: 100, y: 40, radius: 11, rot: 0.6, seed: 1 }, t);
    },
    "howto-drop": (ctx) => {
      drawDrop(ctx, { x: 64, y: 40, type: "nectar", color: "#ff9d3c", sway: 0.4 }, t);
    },
  };
  $$("[data-art^='howto-']").forEach((el) => {
    const key = el.getAttribute("data-art");
    if (!map[key]) return;
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    el.appendChild(cv);
    map[key](cv.getContext("2d"));
  });
}

/* --------------------------------------------------------------- 闪屏 */

function setSplashProgress(p, lineKey) {
  p = clamp(p, 0, 1);
  $("#splash-fill").style.width = (p * 100).toFixed(1) + "%";
  $("#splash-bee").style.left = (p * 100).toFixed(1) + "%";
  $("#splash-track").setAttribute("aria-valuenow", Math.round(p * 100));
  $("#splash-percent").textContent = Math.round(p * 100) + "%";
  if (lineKey) $("#splash-line").textContent = sdk.t(lineKey);
}

async function boot() {
  applyIcons(document);
  buildLogoPetals();
  document.querySelectorAll("[data-i18n]").forEach(() => sdk.i18n.apply(document));
  $("#settings-lang").textContent = sdk.t("settings.langNote") + " (" + sdk.i18n.locale + ")";

  if (bootDomainGuard()) return;

  setSplashProgress(0.08, "splash.loading");
  await wait(150);
  setSplashProgress(0.3);
  await game.bg.load();
  setSplashProgress(0.62, "splash.warmup");
  drawHowtoArtsReal();
  /* 预热一段渲染，避免进游戏第一帧卡顿 */
  game._render(0.016);
  await wait(220);
  setSplashProgress(0.86);
  await wait(240);
  setSplashProgress(1);
  $("#btn-enter").disabled = false;

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && currentScreen === "game" && game.state === "playing" && !openModalName) {
      openModal("pause");
      syncPauseStats();
    }
  });
}

/* Logo 花瓣：向 .logo__petals 注入 SVG 花瓣形状 */
function buildLogoPetals() {
  $$("svg.logo__sunflower").forEach((svg) => {
    const g = svg.querySelector(".logo__petals");
    if (!g || g.childElementCount) return;
    let petals = "";
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const x1 = 48 + Math.cos(a) * 20;
      const y1 = 48 + Math.sin(a) * 20;
      const x2 = 48 + Math.cos(a) * 44;
      const y2 = 48 + Math.sin(a) * 44;
      const px = Math.cos(a + Math.PI / 2) * 9;
      const py = Math.sin(a + Math.PI / 2) * 9;
      petals += '<path d="M' + x1.toFixed(1) + " " + y1.toFixed(1) +
        " Q" + (x2 - px).toFixed(1) + " " + (y2 - py).toFixed(1) + " " + x2.toFixed(1) + " " + y2.toFixed(1) +
        " Q" + (x2 + px).toFixed(1) + " " + (y2 + py).toFixed(1) + " " + x1.toFixed(1) + " " + y1.toFixed(1) + '"/>';
    }
    g.innerHTML = petals;
  });
}

/* 主菜单飘浮花粉 */
function seedMenuPollen() {
  const box = $("#menu-pollen");
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("i");
    s.style.left = (Math.random() * 100) + "%";
    s.style.animationDuration = (7 + Math.random() * 9) + "s";
    s.style.animationDelay = (-Math.random() * 12) + "s";
    const sc = 0.6 + Math.random() * 0.9;
    s.style.transform = "scale(" + sc + ")";
    box.appendChild(s);
  }
}

boot();
seedMenuPollen();
