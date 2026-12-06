const PALETTES = [
  { bg1: "#0f766e", bg2: "#14b8a6", text: "#ffffff" }, // Teal
  { bg1: "#be185d", bg2: "#f43f5e", text: "#ffffff" }, // Rose
  { bg1: "#b45309", bg2: "#f59e0b", text: "#ffffff" }, // Gold
  { bg1: "#4338ca", bg2: "#6366f1", text: "#ffffff" }, // Indigo
  { bg1: "#0369a1", bg2: "#0ea5e9", text: "#ffffff" }, // Sky
  { bg1: "#7e22ce", bg2: "#a855f7", text: "#ffffff" }, // Purple
];

/**
 * Generates a crisp inline SVG data-URI avatar that works reliably offline/online
 * with no external CDN dependency until a salon uploads real staff photos.
 */
export function buildTempAvatar(name: string, index = 0): string {
  const clean = (name || "M").trim();
  const initial = clean.charAt(0).toUpperCase();
  const p = PALETTES[Math.abs(index) % PALETTES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="160" height="160" rx="36" fill="url(#g)"/>
  <circle cx="80" cy="60" r="24" fill="rgba(255,255,255,0.22)"/>
  <path d="M36 142c4-24 22-36 44-36s40 12 44 36" fill="rgba(255,255,255,0.18)"/>
  <text x="80" y="96" font-family="Tahoma, Arial, sans-serif" font-size="56" font-weight="bold" fill="${p.text}" text-anchor="middle">${initial}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const AVATAR_PRESETS = [
  buildTempAvatar("أدمن", 0),
  buildTempAvatar("استقبال", 1),
  buildTempAvatar("تجميل", 2),
  buildTempAvatar("كابتن", 3),
  buildTempAvatar("سبا", 4),
  buildTempAvatar("VIP", 5),
];
