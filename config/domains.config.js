/* =========================================================================
   Steel Vanguard — domain lock
   -------------------------------------------------------------------------
   仅允许本地开发与 Pipy Games 官方域名运行；
   其他域名展示 3 秒提示后跳转 https://pipygames.com。
   ========================================================================= */

export const DOMAINS_CONFIG = {
  enabled: true,
  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "::1",
    "pipygames.com",
    "www.pipygames.com",
  ],
  allowedProtocols: ["http:", "https:", "file:"],
  allowFileProtocol: true,
  redirectUrl: "https://pipygames.com",
  redirectDelay: 3000,
  allowSubdomainsOf: ["pipygames.com"],
};
