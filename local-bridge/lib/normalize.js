'use strict';
/**
 * Pure normalization helpers for the DZOverlay local bridge.
 * No I/O, no timers — unit-testable with synthetic payloads.
 *
 * Unified stream event (optional fields present ONLY when TikTok supplied
 * them; nothing is invented — an anonymous like carries no user fields):
 *   { id, platform:'tiktok', type, timestamp, simulated:false,
 *     userId?, username?, displayName?, avatarUrl?, message?, amount?,
 *     giftName?, giftCount?, giftCoins?, giftImageUrl?, likeCount?,
 *     totalLikeCount?, followerCount?, viewerCount?,
 *     user?: { platform, userId?, username?, displayName?, avatarUrl? },
 *     gift?: { giftId?, name?, count?, coins?, repeatEnd?, imageUrl?, giftType? },
 *     rawType? }
 * Semantics: gift.coins = per-gift coin value; giftCoins = amount =
 * total coins for this event (coins × count) when both are known.
 * Types: like | follow | gift | chat | share | join | member
 * (TikTok `member` is emitted as `join` with rawType:'member';
 *  `envelope` is emitted as `gift` with rawType:'envelope' and NO coin
 *  attribution, because the envelope pool value is not the sender's gift.)
 */
const num = (v) => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

function firstUrl(...candidates) {
  for (const c of candidates) {
    if (typeof c === 'string' && /^https?:\/\//i.test(c)) return c;
    if (Array.isArray(c)) { const u = firstUrl(...c); if (u) return u; }
    if (c && typeof c === 'object') {
      const u = firstUrl(c.urlList, c.url_list, c.urls, c.url);
      if (u) return u;
    }
  }
  return undefined;
}

/** Strip @/whitespace, then validate. Returns '' when invalid. */
function validateUsername(input) {
  if (typeof input !== 'string' && typeof input !== 'number') return '';
  const cleaned = String(input).replace(/\s+/g, '').replace(/^@+/, '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._]{0,63}$/.test(cleaned)) return '';
  if (cleaned.endsWith('.') || cleaned.includes('..')) return '';
  return cleaned;
}

function userFields(d) {
  const u = (d && typeof d.user === 'object' && d.user) || d || {};
  const username = str(u.uniqueId) || str(u.username);
  const cleanUsername = username ? username.replace(/^@+/, '') : undefined;
  const displayName = str(u.nickname) || str(u.displayName);
  const rawId = u.userId ?? u.secUid ?? u.id;
  const userId = rawId !== undefined && rawId !== null && String(rawId) !== ''
    ? String(rawId) : undefined;
  const avatarUrl = firstUrl(
    u.avatarUrl, u.profilePictureUrl, u.profilePictureUrls,
    u.avatarThumb, u.avatarMedium, u.avatarLarge, u.avatar, u.profilePicture,
  );
  const out = {};
  if (userId) out.userId = userId;
  if (cleanUsername) out.username = cleanUsername;
  if (displayName) out.displayName = displayName;
  if (avatarUrl) out.avatarUrl = avatarUrl;
  return out;
}

let eventSeq = 0;
function eventId(data, timestamp) {
  const msgId = data?.common?.msgId ?? data?.msgId ?? data?.common?.messageId;
  if (msgId !== undefined && msgId !== null && String(msgId) !== '' && String(msgId) !== '0') {
    return `tiktok-${String(msgId)}`;
  }
  return `tiktok-${timestamp.toString(36)}-${(++eventSeq).toString(36)}`;
}

function eventTimestamp(data) {
  const raw = num(data?.common?.createTime) ?? num(data?.createTime);
  if (raw !== undefined && raw > 0) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const now = Date.now();
    if (ms <= now + 60_000 && ms >= now - 7 * 864e5) return Math.floor(ms);
  }
  return Date.now();
}

const TYPE_MAP = {
  like: 'like', follow: 'follow', gift: 'gift', chat: 'chat',
  share: 'share', join: 'join', member: 'join', envelope: 'gift',
};

function buildEvent(rawType, d) {
  const data = d && typeof d === 'object' ? d : {};
  const type = TYPE_MAP[rawType] || 'chat';
  const timestamp = eventTimestamp(data);
  const user = userFields(data);
  const ev = {
    id: eventId(data, timestamp),
    platform: 'tiktok',
    type,
    timestamp,
    simulated: false,
    ...user,
  };
  if (Object.keys(user).length) ev.user = { platform: 'tiktok', ...user };
  if (rawType === 'member' || rawType === 'envelope') ev.rawType = rawType;
  // Legacy nickname alias only when a real display name exists.
  if (user.displayName) ev.nickname = user.displayName;

  if (type === 'like') {
    const likeCount = num(data.likeCount);
    if (likeCount !== undefined) { ev.likeCount = likeCount; ev.amount = likeCount; }
    const total = num(data.totalLikeCount);
    if (total !== undefined) ev.totalLikeCount = total;
  }
  if (type === 'chat') {
    const message = str(data.comment) || str(data.message);
    if (message) ev.message = message.slice(0, 1000);
  }
  if (type === 'join') {
    const vc = num(data.memberCount) ?? num(data.viewerCount);
    if (vc !== undefined) ev.viewerCount = Math.floor(vc);
  }
  const followerCount = num(data.user?.followInfo?.followerCount)
    ?? num(data.followInfo?.followerCount) ?? num(data.followerCount);
  if (followerCount !== undefined) ev.followerCount = Math.floor(followerCount);

  if (type === 'gift') {
    const details = data.giftDetails || {};
    const extended = data.extendedGiftInfo || {};
    const nested = data.gift || {};
    const isEnvelope = rawType === 'envelope';
    const countRaw = num(data.repeatCount) ?? num(nested.count);
    const count = countRaw !== undefined ? Math.max(1, Math.floor(countRaw)) : undefined;
    // Envelope pool value (envelopeInfo.diamondCount) is deliberately NOT
    // attributed to the sender as gift coins.
    const coins = isEnvelope ? undefined
      : num(data.diamondCount) ?? num(details.diamondCount)
        ?? num(extended.diamondCount) ?? num(extended.cost) ?? num(nested.coins);
    const giftId = data.giftId ?? nested.giftId ?? nested.id;
    const name = str(data.giftName) || str(details.giftName)
      || str(extended.name) || str(nested.name);
    const imageUrl = firstUrl(
      data.giftPictureUrl, details.giftImage, extended.image, extended.icon, nested.imageUrl,
    );
    const repeatEnd = typeof data.repeatEnd === 'boolean' ? data.repeatEnd
      : typeof nested.repeatEnd === 'boolean' ? nested.repeatEnd : undefined;
    const giftType = num(data.giftType) ?? num(details.giftType) ?? num(nested.giftType);
    ev.gift = {
      ...(giftId !== undefined && giftId !== null && String(giftId) !== ''
        ? { giftId: String(giftId) } : {}),
      ...(name ? { name } : {}),
      ...(count !== undefined ? { count } : {}),
      ...(coins !== undefined ? { coins } : {}),
      ...(repeatEnd !== undefined ? { repeatEnd } : {}),
      ...(giftType !== undefined ? { giftType } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    };
    if (name) ev.giftName = name;
    if (count !== undefined) ev.giftCount = count;
    if (imageUrl) ev.giftImageUrl = imageUrl;
    if (coins !== undefined && count !== undefined) {
      ev.amount = coins * count;
      ev.giftCoins = ev.amount; // total coins for this event
    }
  }
  return ev;
}

/** Viewer count from a roomUser/member payload, or undefined. */
function viewerCountFrom(d) {
  const vc = num(d?.viewerCount) ?? num(d?.memberCount) ?? num(d?.totalUser);
  return vc !== undefined ? Math.floor(vc) : undefined;
}

function sanitizeMessage(err) {
  const raw = err instanceof Error ? err.message : String(err ?? 'unknown error');
  return raw
    .replace(/https?:\/\/\S+/g, (u) => u.split('?')[0])
    .replace(/\b(token|session|cookie|key|secret)=[^\s&]+/gi, '$1=[redacted]')
    .slice(0, 300);
}

/**
 * Classify a connector error. Codes:
 * OFFLINE | AUTH | RATE_LIMITED | INVALID_USERNAME | CONNECTION_ERROR
 */
function classifyError(err) {
  const name = err?.name || err?.constructor?.name || '';
  const message = sanitizeMessage(err?.exception || err?.info || err);
  const hay = `${name} ${message}`;
  let code = 'CONNECTION_ERROR';
  if (/UserOffline|offline|not live|isn'?t live|no live|user.*not.*live/i.test(hay)) code = 'OFFLINE';
  else if (/RateLimit|rate.?limit|too many requests|\b429\b/i.test(hay)) code = 'RATE_LIMITED';
  else if (/InvalidUniqueId|invalid.*(username|unique ?id)|user not found|account.*not.*found/i.test(hay)) code = 'INVALID_USERNAME';
  else if (/AuthenticatedWebSocket|SignAPI|SignatureMissingTokens|PremiumFeature|unauthorized|forbidden|\b401\b|\b403\b|auth/i.test(hay)) code = 'AUTH';
  return {
    code,
    message,
    // AUTH / INVALID_USERNAME need a config or input fix; retrying blindly
    // only hammers the sign service.
    retryable: code === 'OFFLINE' || code === 'RATE_LIMITED' || code === 'CONNECTION_ERROR',
  };
}

module.exports = {
  buildEvent, validateUsername, classifyError, sanitizeMessage,
  viewerCountFrom, firstUrl,
};
