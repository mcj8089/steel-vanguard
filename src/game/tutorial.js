/* =========================================================================
   tutorial.js — 新手引导
   -------------------------------------------------------------------------
   第一波内分步引导：移动 → 瞄准 → 点射 → 蓄力 → 接补给。
   每步为一个带气泡文案 + 手型点击动画的浮层，玩家完成对应动作后
   自动进入下一步；完成全部步骤后写入存档不再出现。
   ========================================================================= */

import { clamp } from "../core/utils.js";

const HAND_SVG =
  '<svg class="tutorial-tip__hand" viewBox="0 0 40 40" aria-hidden="true">' +
  '<path fill="#fff8e8" stroke="#7a521c" stroke-width="2" stroke-linejoin="round" ' +
  'd="M14 6c0-1.7 1.3-3 3-3s3 1.3 3 3v9l1-.2c.4-1 1.4-1.8 2.7-1.8.9 0 1.7.4 2.3 1 .5-.6 1.3-1 2.2-1 1.3 0 2.4.8 2.8 1.9.4-.2.9-.4 1.5-.4 1.7 0 3 1.4 3 3.1 0 0-.4 5.7-1.4 8.3-1.5 4-4.6 6.6-9.3 6.6-4.9 0-7.7-2.6-9.5-5.9L11 19.4c-.8-1.5-.2-3.3 1.3-4 .9-.4 2-.3 2.8.3L14 13.5z"/>' +
  '<circle cx="17" cy="10" r="1.6" fill="#7a521c" opacity="0.25"/></svg>';

export class Tutorial {
  constructor(game, sdk, layerEl) {
    this.game = game;
    this.sdk = sdk;
    this.layer = layerEl;
    this.active = false;
    this.step = -1;
    this.el = null;
    this._watch = null;
  }

  /* 第一波 & 未完成过引导时启动 */
  maybeStart() {
    if (this.sdk.save.data.tutorialDone) return;
    if (this.game.waveIndex !== 0) return;
    this.active = true;
    this.step = -1;
    this._next();
  }

  stop() {
    this.active = false;
    if (this._watch) { cancelAnimationFrame(this._watch); this._watch = null; }
    if (this.el) { this.el.remove(); this.el = null; }
    this.layer.hidden = true;
  }

  _show(textKey, xRatio, yRatio, withHand = true) {
    this._clear();
    this.layer.hidden = false;
    const wrap = document.createElement("div");
    wrap.className = "tutorial-tip";
    wrap.style.left = (xRatio * 100) + "%";
    wrap.style.top = (yRatio * 100) + "%";
    wrap.innerHTML =
      '<div class="tutorial-tip__bubble">' + this.sdk.t(textKey) + "</div>" +
      (withHand ? '<span class="tutorial-tip__pointer">' + HAND_SVG + "</span>" : "");
    this.layer.appendChild(wrap);
    this.el = wrap;
  }

  _clear() {
    if (this.el) { this.el.remove(); this.el = null; }
  }

  _next() {
    if (!this.active) return;
    this.step++;
    const g = this.game;
    const steps = [
      /* 0 移动 */
      {
        text: "tutorial.move",
        pos: [0.5, 0.82], hand: false,
        done: () => Math.abs(g.player.moveDir) > 0 || Math.abs(g.player.x - this._startX) > 60,
      },
      /* 1 瞄准（随移动一起看） */
      {
        text: "tutorial.aim",
        pos: [0.5, 0.36], hand: false,
        done: () => this._aimed,
      },
      /* 2 点射 */
      {
        text: "tutorial.fire",
        pos: [0.5, 0.4], hand: true,
        done: () => (g._tutFired || 0) >= 3,
      },
      /* 3 蓄力 */
      {
        text: "tutorial.charge",
        pos: [0.5, 0.4], hand: true,
        done: () => g._tutCharged,
      },
      /* 4 接补给（等空投出现） */
      {
        text: "tutorial.drop",
        pos: [0.5, 0.3], hand: false,
        done: () => g._tutDrop,
        timeout: 12000,
      },
    ];
    if (this.step >= steps.length) {
      this._finish();
      return;
    }
    const s = steps[this.step];
    this._startX = g.player.x;
    this._aimed = false;
    this._show(s.text, s.pos[0], s.pos[1], s.hand);
    let elapsed = 0;
    let last = performance.now();
    const watch = () => {
      if (!this.active || this.step !== steps.indexOf(s)) return;
      const now = performance.now();
      elapsed += now - last;
      last = now;
      /* 瞄准检测：炮管角度明显变化 */
      if (this.step === 1) {
        const dy = Math.abs(g.player.aim - this._aim0);
        if (this._aim0 === undefined) this._aim0 = g.player.aim;
        if (Math.abs(g.player.aim - this._aim0) > 0.5) this._aimed = true;
      }
      if (s.done()) {
        this._next();
        return;
      }
      if (s.timeout && elapsed > s.timeout) {
        this._next();
        return;
      }
      this._watch = requestAnimationFrame(watch);
    };
    this._watch = requestAnimationFrame(watch);
  }

  /* 引擎侧事件钩子（由 main/ui 转发） */
  onFirstKill() {
    if (this.active && this.step <= 2) {
      /* 击杀直接快进到蓄力步骤 */
      this.step = 2;
      this._next();
    }
  }

  onCharged() {
    this.game._tutCharged = true;
  }

  onDropSpawned() {
    this.game._tutDrop = false;
    if (this.active && this.step === 4) {
      /* 有补给时把提示短暂换到顶部 */
      this._show("tutorial.drop", 0.5, 0.22, false);
    }
  }

  onDropCaught() {
    this.game._tutDrop = true;
    if (this.active) this._finish();
  }

  _finish() {
    this.stop();
    this.sdk.save.markTutorialDone();
    this.sdk.track("tutorial_done", {});
  }
}
