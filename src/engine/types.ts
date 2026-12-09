/**
 * DZOverlay normalized stream-event model.
 * Every provider (TikTok bridge, Twitch, YouTube, simulator, legacy
 * BroadcastChannel payloads) is converted to this shape before it reaches
 * any overlay, so widgets never depend on a platform's raw payload and
 * never hardcode a viewer's name/avatar.
 */
export type Platform = 'tiktok' | 'twitch' | 'youtube' | 'kick' | 'simulator' | 'unknown';

export type StreamEventType =
  | 'follow' | 'gift' | 'like' | 'chat' | 'share' | 'join'
  | 'subscribe' | 'raid' | 'superchat' | 'member' | 'viewerCount' | 'custom';

export interface NormalizedUser {
  platform: Platform;
  /** Stable platform user id when the provider supplies one. */
  userId: string;
  /** Handle without '@' when known. */
  username: string;
  /** Human display name (nickname); falls back to username. */
  displayName: string;
  /** Real profile-picture URL from the platform, if supplied & valid. */
  avatarUrl?: string;
}

export interface GiftInfo {
  giftId?: string;
  name?: string;
  /** Repeat/streak count reported by the platform. */
  count: number;
  /** Coin/diamond value per gift when known. */
  coins?: number;
  /** false while a TikTok gift streak is still repeating. */
  repeatEnd?: boolean;
  imageUrl?: string;
}

export interface StreamEvent {
  id: string;
  platform: Platform;
  type: StreamEventType;
  timestamp: number;
  /** True only for simulator/test events — must be labelled in UI. */
  simulated?: boolean;
  user: NormalizedUser;
  gift?: GiftInfo;
  /** Generic magnitude: like count, coins total, raid viewers, … */
  amount?: number;
  message?: string;
  viewerCount?: number;
  /** Likes in this event (contract: likeCount), when supplied. */
  likeCount?: number;
  /** Running total likes for the room (contract: totalLikeCount). */
  totalLikeCount?: number;
  /** Real total follower count when the provider supplies one; never invented. */
  followerCount?: number;
  /** Dedupe key for gift streaks (user+gift). */
  streakKey?: string;
  raw?: unknown;
}

/** Higher runs first in the EventManager queue. */
export const EVENT_PRIORITY: Record<StreamEventType, number> = {
  gift: 100, superchat: 95, raid: 90, subscribe: 85, member: 80,
  follow: 70, share: 60, join: 50, custom: 40, chat: 30, like: 20, viewerCount: 10,
};

let seq = 0;
export function makeEventId(prefix = 'ev'): string {
  seq = (seq + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));
const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/** Extract a user from the many field spellings providers use. Defensive: never throws. */
export function normalizeUser(raw: Record<string, unknown> | null | undefined, platform: Platform): NormalizedUser {
  const r = raw ?? {};
  const nested = (typeof r.user === 'object' && r.user !== null ? r.user : {}) as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const k of keys) { const v = str(r[k]) || str(nested[k]); if (v) return v; }
    return '';
  };
  const username = pick('username', 'uniqueId', 'login', 'handle').replace(/^@+/, '');
  const displayName = pick('displayName', 'nickname', 'name', 'display_name') || username || 'Viewer';
  const avatarUrl = pick('avatarUrl', 'profilePictureUrl', 'profile_picture_url', 'avatar', 'pictureUrl') || undefined;
  return {
    platform,
    userId: pick('userId', 'user_id', 'id', 'secUid') || username || 'unknown',
    username,
    displayName,
    avatarUrl,
  };
}

const TYPE_ALIASES: Record<string, StreamEventType> = {
  follow: 'follow', gift: 'gift', like: 'like', chat: 'chat', comment: 'chat',
  share: 'share', join: 'join', member: 'member', subscribe: 'subscribe', sub: 'subscribe',
  raid: 'raid', superchat: 'superchat', roomuser: 'viewerCount', viewercount: 'viewerCount',
  viewer_count: 'viewerCount', room_user: 'viewerCount', social: 'custom',
  envelope: 'gift', goal: 'custom', action: 'custom', fireworks: 'custom',
};

/**
 * Normalize any incoming payload: new normalized events pass through
 * (validated), legacy `{type, username, nickname, amount, giftName, message}`
 * payloads and bridge payloads are upgraded. Returns null for junk.
 */
export function normalizeEvent(input: unknown, platformHint: Platform = 'unknown'): StreamEvent | null {
  if (!input || typeof input !== 'object') return null;
  const r = input as Record<string, unknown>;
  const rawType = str(r.type).toLowerCase();
  const type = TYPE_ALIASES[rawType];
  if (!type) return null;
  const rawPlatform = str(r.platform).toLowerCase();
  const platform: Platform = (['tiktok', 'twitch', 'youtube', 'kick', 'simulator'] as string[]).includes(rawPlatform)
    ? (rawPlatform as Platform)
    : platformHint;
  const user = normalizeUser(r, platform);
  const giftRaw = (typeof r.gift === 'object' && r.gift !== null ? r.gift : {}) as Record<string, unknown>;
  const giftName = str(r.giftName) || str(giftRaw.name) || undefined;
  const count = num(r.repeatCount) ?? num(giftRaw.count) ?? num(r.giftCount) ?? 1;
  // Contract fields: giftCoins is the TOTAL coin value of the gift event;
  // diamondCount/coins are per-gift. amount is the generic magnitude.
  const giftCoinsTotal = num(r.giftCoins);
  const coins = num(r.diamondCount) ?? num(r.coins) ?? num(giftRaw.coins)
    ?? (giftCoinsTotal !== undefined && count > 0 ? giftCoinsTotal / count : undefined);
  const amount = num(r.amount)
    ?? (type === 'gift' ? giftCoinsTotal ?? (coins !== undefined ? coins * count : undefined) : undefined)
    ?? num(r.likeCount) ?? num(r.viewers) ?? num(r.viewerCount);
  const ev: StreamEvent = {
    id: str(r.id) || str(r.eventId) || makeEventId(platform),
    platform,
    type,
    timestamp: num(r.timestamp) ?? (typeof r.timestamp === 'string' && Number.isFinite(Date.parse(r.timestamp)) ? Date.parse(r.timestamp) : Date.now()),
    simulated: r.simulated === true || platform === 'simulator' || undefined,
    user,
    amount,
    message: str(r.message) || str(r.comment) || undefined,
    viewerCount: num(r.viewerCount) ?? num(r.viewers),
    likeCount: num(r.likeCount) ?? (type === 'like' ? num(r.amount) : undefined),
    totalLikeCount: num(r.totalLikeCount) ?? num(r.totalLikes),
    followerCount: num(r.followerCount) ?? num(r.followCount),
    raw: r.raw ?? undefined,
  };
  if (type === 'gift' || giftName) {
    ev.gift = {
      giftId: str(r.giftId) || str(giftRaw.giftId) || undefined,
      name: giftName,
      count: Math.max(1, Math.floor(count)),
      coins,
      repeatEnd: typeof r.repeatEnd === 'boolean' ? r.repeatEnd
        : typeof giftRaw.repeatEnd === 'boolean' ? giftRaw.repeatEnd : undefined,
      imageUrl: str(r.giftImageUrl) || str(giftRaw.imageUrl) || undefined,
    };
    ev.streakKey = `${platform}:${user.userId}:${ev.gift.giftId || giftName || 'gift'}`;
  }
  return ev;
}
