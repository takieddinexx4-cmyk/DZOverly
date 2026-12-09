'use strict';
/**
 * Supporter aggregation from REAL unified events only.
 * - simulated events are never counted here (kept separate by design);
 * - anonymous events (no userId and no username) are never attributed;
 * - gift streak steps (gift.repeatEnd === false) are not counted — only
 *   the final repeatEnd event carries the cumulative count, so counting
 *   every step would double-count;
 * - duplicate event ids are counted once;
 * - periods: session (since resetSession) | daily | weekly | monthly | all
 *   (UTC calendar periods; daily buckets survive for the process lifetime).
 * In-memory only: historical totals are lost when the bridge restarts.
 * Durable history belongs to server/ (PostgreSQL when configured).
 */
const PERIODS = ['session', 'daily', 'weekly', 'monthly', 'all'];

function periodStart(period, now = Date.now()) {
  const d = new Date(now);
  if (period === 'all' || period === 'session') return 0;
  if (period === 'monthly') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (period === 'daily') return day;
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return day - dow * 864e5;
}

class Supporters {
  constructor({ dedupeCapacity = 10000 } = {}) {
    this.dedupeCapacity = Math.max(100, dedupeCapacity);
    this.seenIds = new Set();
    this.buckets = new Map(); // `${day}|${userKey}` -> entry
    this.session = new Map(); // userKey -> entry
    this.sessionStartedAt = Date.now();
  }

  resetSession() {
    this.session.clear();
    this.sessionStartedAt = Date.now();
  }

  /** Returns { counted, reason? } — reason: simulated|anonymous|duplicate|streak-pending|envelope */
  addEvent(ev) {
    if (!ev || typeof ev !== 'object') return { counted: false, reason: 'invalid' };
    if (ev.simulated === true) return { counted: false, reason: 'simulated' };
    const userId = ev.userId || ev.user?.userId;
    const username = ev.username || ev.user?.username;
    if (!userId && !username) return { counted: false, reason: 'anonymous' };
    if (ev.id) {
      if (this.seenIds.has(ev.id)) return { counted: false, reason: 'duplicate' };
      this.seenIds.add(ev.id);
      if (this.seenIds.size > this.dedupeCapacity) {
        // Drop oldest half (Set preserves insertion order).
        let n = Math.floor(this.dedupeCapacity / 2);
        for (const id of this.seenIds) { if (n-- <= 0) break; this.seenIds.delete(id); }
      }
    }
    if (ev.type === 'gift' && ev.gift?.repeatEnd === false) {
      return { counted: false, reason: 'streak-pending' };
    }
    if (ev.rawType === 'envelope') return { counted: false, reason: 'envelope' };

    const ts = typeof ev.timestamp === 'number' ? ev.timestamp : Date.now();
    const day = Math.floor(ts / 864e5) * 864e5;
    const userKey = `tiktok:${userId || username}`;
    const apply = (map, key) => {
      let e = map.get(key);
      if (!e) {
        e = {
          platform: 'tiktok', userId: userId || username, username: username || '',
          coins: 0, giftCount: 0, eventCount: 0, follows: 0, likes: 0,
          shares: 0, chats: 0, lastEventAt: 0,
        };
        map.set(key, e);
      }
      if (username) e.username = username;
      const displayName = ev.displayName || ev.user?.displayName;
      if (displayName) e.displayName = displayName;
      const avatarUrl = ev.avatarUrl || ev.user?.avatarUrl;
      if (avatarUrl) e.avatarUrl = avatarUrl;
      e.eventCount++;
      if (ev.type === 'gift') {
        const coins = ev.amount ?? ev.giftCoins
          ?? (ev.gift?.coins !== undefined && ev.gift?.count !== undefined
            ? ev.gift.coins * ev.gift.count : undefined);
        if (coins !== undefined) e.coins += coins;
        const gc = ev.giftCount ?? ev.gift?.count;
        if (gc !== undefined) e.giftCount += gc;
      }
      if (ev.type === 'follow') e.follows++;
      if (ev.type === 'like') e.likes += ev.likeCount ?? ev.amount ?? 0;
      if (ev.type === 'share') e.shares++;
      if (ev.type === 'chat') e.chats++;
      e.lastEventAt = Math.max(e.lastEventAt, ts);
      return e;
    };
    apply(this.session, userKey);
    apply(this.buckets, `${day}|${userKey}`);
    if (this.buckets.size > 200000) {
      const cutoff = Date.now() - 400 * 864e5;
      for (const k of this.buckets.keys()) {
        if (Number(k.split('|')[0]) < cutoff) this.buckets.delete(k);
      }
    }
    return { counted: true };
  }

  leaderboard(period = 'session', metric = 'coins', limit = 20, now = Date.now()) {
    const p = PERIODS.includes(period) ? period : 'session';
    const val = (e) => (metric === 'giftCount' ? e.giftCount
      : metric === 'count' || metric === 'eventCount' ? e.eventCount
        : metric === 'likes' ? e.likes : e.coins);
    let entries;
    if (p === 'session') {
      entries = [...this.session.values()].map((e) => ({ ...e }));
    } else {
      const start = periodStart(p, now);
      const byUser = new Map();
      for (const [key, b] of this.buckets) {
        const day = Number(key.split('|')[0]);
        if (day < start) continue;
        const userKey = key.slice(key.indexOf('|') + 1);
        let e = byUser.get(userKey);
        if (!e) { e = { ...b }; byUser.set(userKey, e); continue; }
        e.coins += b.coins; e.giftCount += b.giftCount; e.eventCount += b.eventCount;
        e.follows += b.follows; e.likes += b.likes; e.shares += b.shares; e.chats += b.chats;
        if (b.lastEventAt >= e.lastEventAt) {
          e.lastEventAt = b.lastEventAt; e.username = b.username;
          if (b.displayName) e.displayName = b.displayName;
          if (b.avatarUrl) e.avatarUrl = b.avatarUrl;
        }
      }
      entries = [...byUser.values()];
    }
    return entries
      .filter((e) => val(e) > 0)
      .sort((a, b) => val(b) - val(a) || b.coins - a.coins || b.lastEventAt - a.lastEventAt)
      .slice(0, Math.max(1, Math.min(100, limit)));
  }
}

module.exports = { Supporters, periodStart, PERIODS };
