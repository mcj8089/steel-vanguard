/* =========================================================================
   Steel Vanguard — game configuration
   -------------------------------------------------------------------------
   所有可调数值集中在这里 / levels.js / locales.js。
   玩法框架对标「地面炮台拦截飞行敌人 + 降落伞补给 + 限时生存计分」，
   但世界观、敌人、数值、机制（蓄力重弹 / 连击热度 / 波次 Boss）全部原创。
   ========================================================================= */

export const GAME_CONFIG = {
  id: "steel-vanguard",
  name: "Steel Vanguard",
  subtitle: "Frontline Tank Defense",
  brand: "Pipy Games",
  brandUrl: "https://pipygames.com",
  gameUrl: "https://pipygames.com/games/steel-vanguard/",
  version: "1.0.0",
  saveKey: "steel-vanguard.save.v1",

  locale: {
    default: "en",
    supported: ["en", "zh"],
    queryParam: "lang",
    /* 语言为部署期选择，游戏内不提供切换按钮 */
    allowSwitch: false,
  },

  audio: {
    music: 0.42,
    sfx: 0.8,
    fadeSeconds: 1.0,
    bgm: {
      meadow: "assets/audio/bgm-meadow.mp3",
      boss: "assets/audio/bgm-boss.mp3",
    },
    sfxBase: "assets/audio/sfx/",
  },

  /* 世界（画布内部逻辑分辨率，等比缩放适配） */
  world: {
    width: 1280,
    height: 720,
    groundY: 640,          /* 地面线，坦克履带落在上面 */
  },

  /* 玩家先锋主战坦克 */
  player: {
    radius: 46,            /* 主体半径（碰撞） */
    moveSpeed: 340,        /* px/s 左右移动 */
    barrelLength: 86,
    fireCooldown: 0.34,    /* 普通射击间隔（秒） */
    chargeMin: 0.38,       /* 蓄力最短时间（秒） */
    chargeMax: 1.1,        /* 蓄力满时间（秒） */
    chargeSplash: 110,     /* 蓄力满时的溅射半径 */
    lives: 3,
    invulnSeconds: 1.4,    /* 受击无敌时间 */
  },

  /* 弹药：随时间缓慢回补，补给可大量恢复 */
  ammo: {
    max: 12,
    regenPerSecond: 0.55,
    shotCost: 1,
    chargedCost: 3,
    pickupRefill: 8,
  },

  scoring: {
    wasp: 100,
    hornet: 150,
    beetle: 250,
    queenHit: 60,
    queenKill: 1500,
    bombIntercept: 40,
    /* 连击热度：击杀间隔小于窗口则热度 +1，倍率 ×1 → ×5 */
    comboWindowMs: 2600,
    comboMax: 5,
    pickupScore: 200,
  },

  waves: {
    startSeconds: 90,      /* 首关初始时间 */
    timeBonusPerWave: 5,   /* 每过一波 +5s */
    bossEvery: 3,          /* 每 3 波一个 Boss */
    dropChance: 0.18,      /* 每次击杀掉落补给概率 */
    dropInterval: 9.5,     /* 空投补给间隔（秒） */
  },

  tutorial: {
    enabled: true,
    idleHintMs: 12000,
  },

  share: {
    channels: [
      "facebook", "x", "reddit", "whatsapp", "telegram",
      "linkedin", "youtube", "tiktok", "instagram",
    ],
    cardWidth: 1080,
    cardHeight: 1350,
  },

  analytics: {
    enabled: true,
    debug: false,
    endpoint: "",
    ga4MeasurementId: "",
    flushMs: 15000,
  },
};
