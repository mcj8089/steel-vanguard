/* =========================================================================
   Steel Vanguard — wave / level definitions
   -------------------------------------------------------------------------
   波次完全原创：每波定义刷怪表（类型 / 权重 / 间隔 / 高度带）、
   敌人属性覆盖与 Boss 血量。waveType: "normal" | "boss"
   敌人代号（内部 key，沿用引擎约定，仅作美术/文案映射）：
     wasp   = 侦察无人机（recon drone，一击即坠）
     hornet = 武装直升机 / 炮艇机（gunship，可投弹）
     beetle = 重型轰炸机（heavy bomber，三连导弹）
     queen  = 攻城飞艇 Boss·凯斯勒（siege airship）
   补给代号：
     nectar  = 炮弹（弹药）   double = 双倍火力
     shield  = 能量护盾       jelly  = 维修包（装甲）
     sunseed = 续时（加时）   pollen = 积分星
   ========================================================================= */

export const ENEMY_TYPES = {
  wasp: {
    hp: 1, score: 100, speed: [130, 190], size: 34,
    fire: null,
  },
  hornet: {
    hp: 2, score: 150, speed: [95, 145], size: 40,
    fire: { kind: "bomb", interval: [2.6, 4.2], bombSpeed: 190 },
  },
  beetle: {
    hp: 4, score: 250, speed: [55, 85], size: 48,
    fire: { kind: "spike", interval: [2.2, 3.4], bombSpeed: 240, burst: 3 },
  },
  queen: {
    hp: 26, score: 1500, speed: [70, 70], size: 96,
    fire: { kind: "bomb", interval: [1.6, 2.4], bombSpeed: 210 },
    boss: true,
  },
};

export const LEVELS = [
  {
    id: 1, waveType: "normal", name: { en: "Recon Sweep", zh: "侦察清扫" },
    duration: 90,
    spawn: {
      table: [["wasp", 1]],
      interval: [1.6, 2.3],
    },
    drops: ["nectar", "shield", "jelly", "pollen"],
  },
  {
    id: 2, waveType: "normal", name: { en: "Gunship Raid", zh: "炮艇机突袭" },
    duration: 95,
    spawn: {
      table: [["wasp", 3], ["hornet", 2]],
      interval: [1.4, 2.0],
    },
    drops: ["nectar", "shield", "jelly", "sunseed"],
  },
  {
    id: 3, waveType: "boss", name: { en: "Warlord Kessler", zh: "指挥官·凯斯勒" },
    duration: 120,
    spawn: { table: [["wasp", 1]], interval: [4.5, 6.0] },
    boss: { type: "queen", hp: 26, adds: 2 },
    drops: ["nectar", "shield", "jelly", "double"],
  },
  {
    id: 4, waveType: "normal", name: { en: "Dust Offensive", zh: "沙尘攻势" },
    duration: 100,
    spawn: {
      table: [["wasp", 3], ["hornet", 3]],
      interval: [1.1, 1.7],
    },
    drops: ["nectar", "shield", "sunseed", "double"],
  },
  {
    id: 5, waveType: "normal", name: { en: "Bomber Wing", zh: "轰炸机编队" },
    duration: 105,
    spawn: {
      table: [["wasp", 3], ["hornet", 3], ["beetle", 2]],
      interval: [1.1, 1.6],
    },
    drops: ["nectar", "shield", "jelly", "double"],
  },
  {
    id: 6, waveType: "boss", name: { en: "Kessler Returns", zh: "凯斯勒再临" },
    duration: 130,
    spawn: { table: [["hornet", 1]], interval: [4.0, 5.5] },
    boss: { type: "queen", hp: 40, adds: 3 },
    drops: ["nectar", "shield", "jelly", "double"],
  },
  {
    id: 7, waveType: "normal", name: { en: "Storm of Steel", zh: "钢铁风暴" },
    duration: 110,
    spawn: {
      table: [["wasp", 4], ["hornet", 4], ["beetle", 2]],
      interval: [0.9, 1.4],
    },
    drops: ["nectar", "shield", "sunseed", "double", "pollen"],
  },
  {
    id: 8, waveType: "normal", name: { en: "The Final Push", zh: "最后突击" },
    duration: 115,
    spawn: {
      table: [["wasp", 4], ["hornet", 4], ["beetle", 3]],
      interval: [0.8, 1.25],
    },
    drops: ["nectar", "shield", "jelly", "double", "sunseed"],
  },
  {
    id: 9, waveType: "boss", name: { en: "Kessler Unleashed", zh: "凯斯勒·狂怒" },
    duration: 150,
    spawn: { table: [["beetle", 1]], interval: [4.5, 6.0] },
    boss: { type: "queen", hp: 62, adds: 3, enraged: true },
    drops: ["nectar", "shield", "jelly", "double", "sunseed"],
  },
];

/* 补给品种定义（降落伞吊着补给箱） */
export const DROPS = {
  nectar:  { color: "#ff9d3c", kind: "ammo",   score: 200 },
  double:  { color: "#ffd23f", kind: "double", score: 200 },
  shield:  { color: "#7ec4ff", kind: "shield", score: 200 },
  jelly:   { color: "#ff6f91", kind: "life",   score: 200 },
  sunseed: { color: "#ffe066", kind: "time",   score: 200 },
  pollen:  { color: "#c58cff", kind: "score",  score: 800 },
};
