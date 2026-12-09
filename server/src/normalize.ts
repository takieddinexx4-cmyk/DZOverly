import { randomUUID } from "node:crypto";

export type Platform = "tiktok" | "twitch" | "youtube" | "kick" | "simulator" | "unknown";
export type EventType = "follow" | "gift" | "like" | "chat" | "share" | "subscribe" | "raid" | "superchat" | "member" | "viewerCount" | "join" | "custom";

/**
 * Unified stream event. Optional fields are present ONLY when the producer
 * supplied them — no invented anonymous user, gift count, or coin value.
 * `gift.coins` is the per-gift value; `giftCoins`/`amount` are the event
 * total. `simulated` is always explicit so simulated data can be kept
 * separate from real events everywhere downstream.
 */
export interface StreamEvent {
  id: string; platform: Platform; type: EventType; timestamp: number;
  simulated: boolean;
  sessionId?: string;
  rawType?: string;
  userId?: string; username?: string; displayName?: string; avatarUrl?: string;
  user: { platform: Platform; userId?: string; username?: string; displayName?: string; avatarUrl?: string };
  gift?: { giftId?: string; name?: string; count?: number; coins?: number; repeatEnd?: boolean; imageUrl?: string; giftType?: number };
  giftName?: string; giftCount?: number; giftCoins?: number; giftImageUrl?: string;
  likeCount?: number; totalLikeCount?: number; followerCount?: number;
  amount?: number; message?: string; viewerCount?: number; raw?: unknown;
}

const PLATFORMS = new Set(["tiktok", "twitch", "youtube", "kick", "simulator", "unknown"]);
const TYPES = new Set(["follow", "gift", "like", "chat", "share", "subscribe", "raid", "superchat", "member", "viewerCount", "join", "custom"]);
export const isKnownType = (v: unknown): boolean => typeof v === "string" && TYPES.has(v);
export const isKnownPlatform = (v: unknown): boolean =>
  typeof v === "string" && PLATFORMS.has(v.toLowerCase());

const obj = (v: unknown): Record<string, unknown> =>
  (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, max = 200): string | undefined => {
  if (typeof v === "number" && Number.isFinite(v)) v = String(v);
  if (typeof v !== "string") return undefined;
  const s = v.trim().slice(0, max);
  return s || undefined;
};
const num = (v: unknown, max = 1e12): number | undefined => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : undefined;
};
const platform = (v: unknown): Platform => {
  const s = typeof v === "string" ? v.toLowerCase() : "";
  return (PLATFORMS.has(s) ? s : "unknown") as Platform;
};
function timestamp(v: unknown): number {
  let n = typeof v === "string" ? Date.parse(v) : typeof v === "number" ? v : NaN;
  if (!Number.isFinite(n) || n <= 0) return Date.now();
  if (n < 1e12) n *= 1000; // seconds -> ms
  const now = Date.now();
  return n > now + 864e5 || n < Date.UTC(2000, 0, 1) ? now : Math.floor(n);
}
function avatar(v: unknown): string | undefined {
  const s = str(v, 2048);
  if (!s) return undefined;
  try { const u = new URL(s); return u.protocol === "https:" || u.protocol === "http:" ? s : undefined; }
  catch { return undefined; }
}
/** Strip @/whitespace from a username; undefined when nothing valid remains. */
export function cleanUsername(v: unknown): string | undefined {
  const s = str(v, 100)?.replace(/\s+/g, "").replace(/^@+/, "");
  return s && /^[A-Za-z0-9][A-Za-z0-9._]{0,63}$/.test(s) ? s : undefined;
}

/** Defensively normalize untrusted input. Throws only if input is not an object. */
export function normalizeEvent(input: unknown, opts: { includeRaw?: boolean } = {}): StreamEvent {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("event must be an object");
  const e = obj(input), u = obj(e.user), g = obj(e.gift);
  const plat = platform(e.platform ?? u.platform);
  const rawTypeIn = typeof e.type === "string" ? e.type : "";
  const type = (TYPES.has(rawTypeIn) ? rawTypeIn : "custom") as EventType;
  const username = cleanUsername(u.username ?? u.uniqueId ?? e.username);
  const userId = str(u.userId ?? u.id ?? e.userId, 128);
  const displayName = str(u.displayName ?? u.nickname ?? e.displayName ?? e.nickname, 100);
  const avatarUrl = avatar(u.avatarUrl ?? u.avatar ?? e.avatarUrl);
  const ev: StreamEvent = {
    id: str(e.id, 128) ?? randomUUID(),
    platform: plat, type, timestamp: timestamp(e.timestamp ?? e.ts ?? e.createdAt),
    simulated: e.simulated === true || plat === "simulator",
    user: {
      platform: platform(u.platform ?? plat),
      ...(userId ? { userId } : {}),
      ...(username ? { username } : {}),
      ...(displayName ? { displayName } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    },
    ...(userId ? { userId } : {}),
    ...(username ? { username } : {}),
    ...(displayName ? { displayName } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
  };
  const sessionId = str(e.sessionId, 128); if (sessionId) ev.sessionId = sessionId;
  const rawType = str(e.rawType, 50); if (rawType) ev.rawType = rawType;

  const giftName = str(g.name ?? e.giftName, 200);
  const giftCountRaw = num(g.count ?? g.repeatCount ?? e.giftCount, 1e6);
  const giftCount = giftCountRaw !== undefined ? Math.max(1, Math.floor(giftCountRaw)) : undefined;
  const perGiftCoins = num(g.coins ?? g.diamondCount);
  const giftImageUrl = avatar(g.imageUrl ?? e.giftImageUrl);
  const giftId = str(g.giftId ?? g.id, 128);
  if (type === "gift" || e.gift || giftName || giftCount !== undefined) {
    ev.gift = {
      ...(giftId ? { giftId } : {}),
      ...(giftName ? { name: giftName } : {}),
      ...(giftCount !== undefined ? { count: giftCount } : {}),
      ...(perGiftCoins !== undefined ? { coins: perGiftCoins } : {}),
      ...(typeof g.repeatEnd === "boolean" ? { repeatEnd: g.repeatEnd } : {}),
      ...(num(g.giftType, 100) !== undefined ? { giftType: num(g.giftType, 100) } : {}),
      ...(giftImageUrl ? { imageUrl: giftImageUrl } : {}),
    };
    if (giftName) ev.giftName = giftName;
    if (giftCount !== undefined) ev.giftCount = giftCount;
    if (giftImageUrl) ev.giftImageUrl = giftImageUrl;
  }
  // Event total coins: explicit amount/giftCoins wins; otherwise arithmetic
  // from per-gift value × count when both were actually supplied.
  const amount = num(e.amount) ?? num(e.giftCoins)
    ?? (perGiftCoins !== undefined && giftCount !== undefined ? perGiftCoins * giftCount : undefined)
    ?? num(e.likeCount, 1e9);
  if (amount !== undefined) ev.amount = amount;
  if (type === "gift" && amount !== undefined) ev.giftCoins = amount;

  const likeCount = num(e.likeCount, 1e9);
  if (likeCount !== undefined) ev.likeCount = Math.floor(likeCount);
  const totalLikeCount = num(e.totalLikeCount, 1e12);
  if (totalLikeCount !== undefined) ev.totalLikeCount = Math.floor(totalLikeCount);
  const followerCount = num(e.followerCount, 1e12);
  if (followerCount !== undefined) ev.followerCount = Math.floor(followerCount);
  const message = str(e.message ?? e.comment, 1000); if (message) ev.message = message;
  const vc = num(e.viewerCount, 1e9); if (vc !== undefined) ev.viewerCount = Math.floor(vc);
  if (opts.includeRaw && e.raw !== undefined) {
    try { if (JSON.stringify(e.raw).length <= 8192) ev.raw = e.raw; } catch { /* drop unserializable raw */ }
  }
  return ev;
}
