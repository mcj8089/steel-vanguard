/* =========================================================================
   带版本号的本地存档
   -------------------------------------------------------------------------
   键：cfg.saveKey。加载时做字段合并，后续加新字段不会丢旧档。
   仅存游戏进度与分享用昵称，无个人数据。
   ========================================================================= */

import { clamp } from "./utils.js";

function defaults(cfg) {
  return {
    version: 1,
    maxWave: 1,
    bestScore: 0,
    bestWave: 0,
    tutorialDone: false,
    nickname: "",
    settings: {
      music: true,
      sfx: true,
      musicVolume: cfg.audio.music,
      sfxVolume: cfg.audio.sfx,
      reducedMotion: false,
    },
    stats: {
      sessions: 0,
      wavesCleared: 0,
      kills: 0,
      deaths: 0,
      dropsCaught: 0,
      shares: 0,
      bossesDefeated: 0,
      chargedShots: 0,
    },
  };
}

function isObject(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function merge(base, incoming) {
  if (!isObject(incoming)) return base;
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  Object.keys(incoming).forEach((key) => {
    const b = out[key];
    const v = incoming[key];
    if (isObject(b) && isObject(v)) out[key] = merge(b, v);
    else if (v !== undefined) out[key] = v;
  });
  return out;
}

export class SaveStore {
  constructor(cfg) {
    this.cfg = cfg;
    this.available = true;
    this.data = this.load();
  }

  load() {
    const fresh = defaults(this.cfg);
    try {
      const raw = window.localStorage.getItem(this.cfg.saveKey);
      if (!raw) return fresh;
      const parsed = JSON.parse(raw);
      if (!isObject(parsed)) return fresh;
      const merged = merge(fresh, parsed);
      merged.version = 1;
      const max = this.cfg.waveCount || 9;
      merged.maxWave = clamp(Number(merged.maxWave) || 1, 1, max);
      merged.bestScore = Math.max(0, Number(merged.bestScore) || 0);
      merged.bestWave = Math.max(0, Number(merged.bestWave) || 0);
      return merged;
    } catch (err) {
      this.available = false;
      return fresh;
    }
  }

  save() {
    try {
      if (this.available) {
        window.localStorage.setItem(this.cfg.saveKey, JSON.stringify(this.data));
      }
    } catch (err) {
      this.available = false;
    }
    return this.data;
  }

  patch(partial, persist = true) {
    this.data = merge(this.data, partial);
    if (persist) this.save();
    return this.data;
  }

  get settings() {
    return this.data.settings;
  }

  get stats() {
    return this.data.stats;
  }

  get bestScore() {
    return this.data.bestScore;
  }

  get maxWave() {
    return this.data.maxWave;
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  registerSession() {
    this.data.stats.sessions += 1;
    this.save();
  }

  /* 一波守卫成功：解锁下一波并记录最佳 */
  registerWaveCleared(wave, score) {
    const max = this.cfg.waveCount || 9;
    this.data.stats.wavesCleared += 1;
    this.data.bestScore = Math.max(this.data.bestScore, Math.round(score));
    this.data.bestWave = Math.max(this.data.bestWave, wave);
    this.data.maxWave = clamp(Math.max(this.data.maxWave, Math.min(max, wave + 1)), 1, max);
    this.save();
  }

  /* 一局结束：记分数与统计 */
  registerRunEnd(score, kills) {
    this.data.bestScore = Math.max(this.data.bestScore, Math.round(score));
    this.data.stats.kills += kills;
    this.save();
  }

  registerFailure() {
    this.data.stats.deaths += 1;
    this.save();
  }

  registerKill(count = 1) {
    this.data.stats.kills += count;
    this.save();
  }

  registerBossDefeat() {
    this.data.stats.bossesDefeated += 1;
    this.save();
  }

  registerDrop() {
    this.data.stats.dropsCaught += 1;
    this.save();
  }

  registerShare() {
    this.data.stats.shares += 1;
    this.save();
  }

  markTutorialDone() {
    this.data.tutorialDone = true;
    this.save();
  }

  resetProgress() {
    const settings = this.data.settings;
    const nickname = this.data.nickname;
    this.data = defaults(this.cfg);
    this.data.settings = settings;
    this.data.nickname = nickname;
    this.save();
    return this.data;
  }
}
