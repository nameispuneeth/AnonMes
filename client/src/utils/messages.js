export const STICKERS = ["🎉", "🌻", "🔥", "💌", "⭐"];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getMsgKey(m) {
  if (m?._id) return String(m._id);
  const ts = m?.sentAt ? new Date(m.sentAt).getTime() : 0;
  return `${ts}::${m?.message ?? ""}`;
}

export function decorateMsg(m) {
  const key = getMsgKey(m);
  const h1 = hashString(key);
  const h2 = hashString(`${key}:y`);
  const h3 = hashString(`${key}:r`);
  const h4 = hashString(`${key}:s`);
  return {
    key,
    _id: m._id ? String(m._id) : null,
    raw: {
      ...(m._id ? { _id: m._id } : {}),
      message: m.message,
      sentAt: m.sentAt,
    },
    text: m.message ?? "",
    sentAt: m.sentAt,
    seen: Boolean(m.seen),
    openedAt: m.openedAt
      ? new Date(m.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null,
    openedTs: m.openedAt ? new Date(m.openedAt).getTime() : 0,
    sticker: m.sticker && STICKERS.includes(m.sticker) ? m.sticker : STICKERS[h4 % STICKERS.length],
    x: (h1 % 10000) / 10000,
    y: (h2 % 10000) / 10000,
    r: ((h3 % 10000) / 10000) * 30 - 15,
  };
}

export function formatRelative(sentAt) {
  if (!sentAt) return "";
  const diff = (Date.now() - new Date(sentAt).getTime()) / 1000;
  if (!Number.isFinite(diff) || diff < 5) return "Just now";
  const units = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [label, secs] of units) {
    const val = Math.floor(diff / secs);
    if (val > 0) return `${val} ${val === 1 ? label : `${label}s`} ago`;
  }
  const s = Math.floor(diff);
  return `${s}s ago`;
}
