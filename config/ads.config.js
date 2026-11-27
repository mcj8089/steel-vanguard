/* =========================================================================
   Hive Guardians — ad slots reservation
   -------------------------------------------------------------------------
   当前无广告账号：enabled=false，游戏中不出现任何广告位，
   流程自动降级。后续接入渠道时填 slot id 即可，无需改游戏代码。
   ========================================================================= */

export const ADS_CONFIG = {
  enabled: false,
  provider: "none",
  testMode: true,
  debug: false,
  client: "",

  slots: {
    menuBanner: "",
    waveComplete: "",
    gameOver: "",
    pause: "",
    rewardedContinue: "",
  },

  channels: {
    desktop: true,
    mobile: true,
    embed: false,
  },

  interstitial: {
    enabled: true,
    everyWaves: 3,
    skipFirstWaves: 2,
    minSessionSeconds: 90,
    cooldownSeconds: 150,
    placements: ["waveComplete", "gameOver", "pause"],
  },

  banner: {
    enabled: false,
    placement: "menuBanner",
  },

  rewarded: {
    enabled: false,
    placement: "rewardedContinue",
    cooldownSeconds: 120,
  },

  consent: {
    requireConsent: false,
    consentKey: "hive-guardians.ads-consent.v1",
  },
};
