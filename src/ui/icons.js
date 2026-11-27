/* =========================================================================
   内联 SVG 图标库：UI 图标 + 海外社媒平台图标
   页面里所有 [data-icon] 元素会被注入对应 SVG。
   ========================================================================= */

const UI_ICONS = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6c0-1.2 1.3-1.9 2.3-1.3l9.2 5.9c.9.6.9 2 0 2.6l-9.2 5.9c-1 .6-2.3-.1-2.3-1.3V5.6z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.4" height="15" rx="1.6"/><rect x="13.6" y="4.5" width="4.4" height="15" rx="1.6"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="0.6" fill="currentColor"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5.4" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="18.6" r="2.8"/><path d="M8.5 10.7l7-3.9M8.5 13.3l7 3.9"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h.09a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 18.4a3.1 3.1 0 1 1-2.1-2.9V7.2c0-.8.5-1.5 1.3-1.8l7.6-2.3c1.2-.4 2.2.5 2.2 1.7v9.9a3.1 3.1 0 1 1-2.1-2.9V7.6L10.9 9v9.4z"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9.5v5c0 .6.4 1 1 1h2.6l3.9 3.2c.7.5 1.6 0 1.6-.8V6.1c0-.8-.9-1.3-1.6-.8L7.6 8.5H5c-.6 0-1 .4-1 1z"/><path d="M15.5 8.7a4.6 4.6 0 0 1 0 6.6M17.8 6.2a7.8 7.8 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2 8.2 6.4 11 11 5.3c.5-.7 1.5-.7 2 0l4.6 5.7 3.2-2.8c.8-.7 2 0 1.8 1l-1.7 8.3a2 2 0 0 1-2 1.6H5.1a2 2 0 0 1-2-1.6L1.4 9.2c-.2-1 1-1.7 1.8-1z"/><circle cx="12" cy="16.4" r="1.5" fill="#fff" opacity="0.85"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.6 2.3c.3 2.5-.6 3.9-1.9 5.4-1.1 1.3-2.4 2.9-2.4 5.2a5.7 5.7 0 0 0 11.4.3c0-2.1-1-3.6-2-4.9-.3 1-.8 1.7-1.7 2.2.4-3.5-1-6.6-3.4-8.2z"/><path d="M9.4 15.2c-.8 1-1.2 1.8-1.2 3a3.8 3.8 0 0 0 7.6.2c0-1.9-1.3-3-2.6-4.4-.4 1.5-1.4 2-2.3 2.3-.6.2-1.1-.4-1.5-1.1z" opacity="0.65"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6 4.8 5.4a1.6 1.6 0 0 0-1 1.5v5.2c0 4.5 3.1 7.8 8.2 9.3 4.9-1.5 8.2-4.8 8.2-9.3V6.9a1.6 1.6 0 0 0-1-1.5L12 2.6z"/><path d="M12 6.2v11" stroke="rgba(255,255,255,0.7)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  double: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.4 5.2 5.6 10c-.8 1-.1 2.5 1.2 2.5h7.6c1.3 0 2-1.5 1.2-2.5l-3.8-4.8a1.5 1.5 0 0 0-2.4 0z" transform="rotate(0 12 12)"/><path d="M12.6 12.4l3.8 4.8c.8 1 .1 2.5-1.2 2.5H7.6c-1.3 0-2-1.5-1.2-2.5l3.8-4.8a1.5 1.5 0 0 1 2.4 0z" opacity="0.7"/></svg>',
  hex: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2 20.5 7v10L12 21.8 3.5 17V7L12 2.2z" opacity="0.9"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="2.4"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0 4.4-4.4M12 15l-4.4-4.4"/><path d="M4.5 19.5h15"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="hg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffb3c1"/><stop offset="0.55" stop-color="#ff6f91"/><stop offset="1" stop-color="#e5486d"/></radialGradient></defs><path fill="url(#hg)" stroke="#b03050" stroke-width="1.1" d="M12 20.6C6.6 17 3.2 13.6 3.2 9.6c0-2.8 2.1-4.9 4.7-4.9 1.7 0 3.2.9 4.1 2.3a4.9 4.9 0 0 1 4.1-2.3c2.6 0 4.7 2.1 4.7 4.9 0 4-3.4 7.4-8.8 11z"/></svg>',
};

/* 社媒品牌图标（官方品牌通用形，自绘简化版） */
const BRANDS = {
  facebook: { color: "#1877f2", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#1877f2"/><path d="M13.6 21.9v-7.4h2.5l.4-2.9h-2.9v-1.9c0-.8.2-1.4 1.4-1.4h1.6V5.7c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2h-2.5v2.9h2.5v7.4a10.6 10.6 0 0 0 3.2 0z" fill="#fff"/></svg>' },
  x: { color: "#14171a", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#14171a"/><path d="M6.2 5.8h3.6l2.7 3.9 3.2-3.9h1.9l-4.2 5.1 4.6 6.6h-3.6l-2.9-4.3-3.6 4.3H6l4.6-5.6-4.4-6.1z" fill="#fff"/></svg>' },
  reddit: { color: "#ff4500", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ff4500"/><g fill="#fff"><circle cx="17.2" cy="6.6" r="1.5"/><circle cx="7.4" cy="12.4" r="1.4"/><circle cx="16.6" cy="12.4" r="1.4"/><path d="M5 13.6c0 2.9 3.1 5.1 7 5.1s7-2.2 7-5.1c0-.5-.5-.9-1-.6-1.6.9-3.7 1.4-6 1.4s-4.4-.5-6-1.4c-.5-.3-1 .1-1 .6z"/><path d="M9.6 9.6l1.1 2.6 2.6-1.1-1.1-2.6z" stroke="#fff" stroke-width="0.5"/></g></svg>' },
  whatsapp: { color: "#25d366", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#25d366"/><path d="M12 5.4a6.5 6.5 0 0 0-5.6 9.8L5.4 18.6l3.5-.9A6.5 6.5 0 1 0 12 5.4zm3.7 9.1c-.2.5-1 .9-1.4 1-.4 0-.8.2-2.8-.6a9.4 9.4 0 0 1-3.8-3.4c-.3-.5-.7-1.2-.7-1.9s.4-1 .5-1.2c.2-.2.4-.2.5-.2h.4c.2 0 .3 0 .5.4l.7 1.6c0 .2.1.3 0 .5l-.3.5-.3.4c-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.6 1 1.9 1.2.2.1.4 0 .5-.1l.7-.8c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.3s0 .5-.1.5z" fill="#fff"/></svg>' },
  telegram: { color: "#26a5e4", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#26a5e4"/><path d="M6 11.6l10.9-4.2c.5-.2 1 .1.8.9l-1.9 8.7c-.1.6-.5.7-1 .5l-2.7-2-1.3 1.3c-.2.2-.4.3-.7.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.3-.1l-6.6 4.1-2.8-.9c-.6-.2-.6-.7.1-.9z" fill="#fff"/></svg>' },
  linkedin: { color: "#0a66c2", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#0a66c2"/><path d="M8.4 10v7.2H6V10h2.4zM7.2 6.4a1.4 1.4 0 1 1 0 2.9 1.4 1.4 0 0 1 0-2.9zM17.9 13.2v4h-2.4v-3.7c0-1-.4-1.6-1.2-1.6-.7 0-1.1.5-1.2 1-.1.2-.1.4-.1.6v3.7H10.6V10H13v1c.3-.5 1-1.2 2.2-1.2 1.6 0 2.7 1 2.7 3.4z" fill="#fff"/></svg>' },
  youtube: { color: "#ff0033", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ff0033"/><path d="M18.6 8.6c-.2-.7-.7-1.2-1.4-1.4C16 6.9 12 6.9 12 6.9s-4 0-5.2.3c-.7.2-1.2.7-1.4 1.4C5.1 9.8 5.1 12 5.1 12s0 2.2.3 3.4c.2.7.7 1.2 1.4 1.4 1.2.3 5.2.3 5.2.3s4 0 5.2-.3c.7-.2 1.2-.7 1.4-1.4.3-1.2.3-3.4.3-3.4s0-2.2-.3-3.4zM10.5 14.6V9.4l4.4 2.6-4.4 2.6z" fill="#fff"/></svg>' },
  tiktok: { color: "#25f4ee", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#111"/><path d="M14.5 5.5c.3 1.9 1.5 3 3.4 3.2v2.4c-1.3 0-2.5-.4-3.4-1.1v4.9a4.6 4.6 0 1 1-4.6-4.6h.7v2.5h-.7a2.1 2.1 0 1 0 2.1 2.1V5.5h2.5z" fill="#25f4ee"/><path d="M15.2 5.5c.3 1.9 1.5 3 3.4 3.2v2.4c-1.3 0-2.5-.4-3.4-1.1" fill="#fe2c55" opacity="0.8"/></svg>' },
  instagram: { color: "#e1306c", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fd5949"/><stop offset="0.5" stop-color="#d6249f"/><stop offset="1" stop-color="#8134af"/></linearGradient></defs><circle cx="12" cy="12" r="10.5" fill="url(#igg)"/><g fill="none" stroke="#fff" stroke-width="1.7"><rect x="6.8" y="6.8" width="10.4" height="10.4" rx="3.2"/><circle cx="12" cy="12" r="2.6"/></g><circle cx="15.9" cy="8.1" r="1" fill="#fff"/></svg>' },
};

export function iconSvg(name) {
  return UI_ICONS[name] || "";
}

export function brandSvg(name) {
  return (BRANDS[name] && BRANDS[name].svg) || "";
}

export function brandColor(name) {
  return (BRANDS[name] && BRANDS[name].color) || "#f7b733";
}

/* 扫描页面内 [data-icon] 占位并注入 SVG（可重复调用） */
export function applyIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const name = el.getAttribute("data-icon");
    if (!name || el.querySelector("svg")) return;
    el.innerHTML = iconSvg(name) || el.innerHTML;
    if (!el.classList.contains("has-icon")) el.classList.add("has-icon");
  });
}
