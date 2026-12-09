import { randomUUID } from "node:crypto";
import type { StreamEvent } from "./normalize";

export type Period = "session" | "daily" | "weekly" | "monthly" | "all";
export type Metric = "coins" | "giftCount" | "count" | "likes";
export interface LeaderboardEntry {
  platform: string; userId: string; username: string; displayName?: string; avatarUrl?: string;
  coins: number; giftCount: number; eventCount: number; follows: number; likes: number;
  shares: number; chats: number; lastEventAt: number;
}
export interface ListFilter { type?: string; platform?: string; simulated?: boolean }

/**
 * Persistence boundary. Implementations:
 *  - InMemoryStore: always available, data lost on restart.
 *  - PostgresStore (./postgres): durable when DATABASE_URL is configured.
 * addEvent resolves true only when the event was newly stored — a duplicate
 * id resolves false and must not be re-broadcast or re-counted.
 */
export interface Store {
  readonly kind: string;
  readonly sessionId: string;
  addEvent(ev: StreamEvent): Promise<boolean>;
  listEvents(limit: number, filter?: ListFilter): Promise<StreamEvent[]>;
  leaderboard(period: Period, metric: Metric, limit: number, now?: number): Promise<LeaderboardEntry[]>;
  size(): Promise<number>;
  startSession(): Promise<string>;
}

export function periodStart(period: Period, now = Date.now()): number {
  const d = new Date(now);
  if (period === "all" || period === "session") return 0;
  if (period === "monthly") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (period === "daily") return day;
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0 (UTC weeks)
  return day - dow * 864e5;
}

/**
 * Whether/how an event counts toward supporter totals. Simulated events,
 * anonymous events, envelope pool values, and gift-streak steps
 * (repeatEnd === false; the final event carries the cumulative count)
 * never count. Shared by both store implementations.
 */
export function supporterDelta(ev: StreamEvent): {
  userKey: string; coins: number; giftCount: number; follows: number;
  likes: number; shares: number; chats: number;
} | null {
  if (ev.simulated) return null;
  if (ev.type === "viewerCount") return null;
  if (ev.rawType === "envelope") return null;
  if (ev.type === "gift" && ev.gift?.repeatEnd === false) return null;
  const userId = ev.userId ?? ev.user.userId;
  const username = ev.username ?? ev.user.username;
  if (!userId && !username) return null; // never attribute anonymous actions
  const coins = ev.type === "gift"
    ? ev.amount ?? ev.giftCoins
      ?? (ev.gift?.coins !== undefined && ev.gift?.count !== undefined
        ? ev.gift.coins * ev.gift.count : 0)
    : 0;
  return {
    userKey: `${ev.platform}:${userId ?? username}`,
    coins,
    giftCount: ev.type === "gift" ? ev.giftCount ?? ev.gift?.count ?? 0 : 0,
    follows: ev.type === "follow" || ev.type === "subscribe" ? 1 : 0,
    likes: ev.type === "like" ? ev.likeCount ?? ev.amount ?? 0 : 0,
    shares: ev.type === "share" ? 1 : 0,
    chats: ev.type === "chat" ? 1 : 0,
  };
}

interface Bucket extends LeaderboardEntry { day: number }

export class InMemoryStore implements Store {
  readonly kind = "memory";
  sessionId = randomUUID();
  private events: StreamEvent[] = [];
  private seenIds = new Set<string>();
  // Daily supporter buckets survive ring-buffer eviction, so monthly/all-time
  // leaderboards stay correct for the life of the process (lost on restart).
  private buckets = new Map<string, Bucket>();
  private session = new Map<string, LeaderboardEntry>();
  constructor(private capacity = 5000) { this.capacity = Math.max(10, capacity); }

  async startSession(): Promise<string> {
    this.sessionId = randomUUID();
    this.session.clear();
    return this.sessionId;
  }

  async addEvent(ev: StreamEvent): Promise<boolean> {
    if (this.seenIds.has(ev.id)) return false;
    this.seenIds.add(ev.id);
    if (this.seenIds.size > 100_000) {
      let n = 50_000;
      for (const id of this.seenIds) { if (n-- <= 0) break; this.seenIds.delete(id); }
    }
    if (!ev.sessionId) ev.sessionId = this.sessionId;
    this.events.push(ev);
    if (this.events.length > this.capacity) this.events.splice(0, this.events.length - this.capacity);

    const delta = supporterDelta(ev);
    if (!delta) return true;
    const day = Math.floor(ev.timestamp / 864e5) * 864e5;
    const apply = (map: Map<string, LeaderboardEntry>, key: string): void => {
      let b = map.get(key);
      if (!b) {
        b = {
          platform: ev.platform, userId: ev.userId ?? ev.user.userId ?? ev.username ?? "",
          username: ev.username ?? ev.user.username ?? "",
          coins: 0, giftCount: 0, eventCount: 0, follows: 0, likes: 0,
          shares: 0, chats: 0, lastEventAt: 0,
        };
        map.set(key, b);
      }
      if (ev.userId ?? ev.user.userId) b.userId = ev.userId ?? ev.user.userId ?? b.userId;
      if (ev.username) b.username = ev.username;
      if (ev.displayName) b.displayName = ev.displayName;
      if (ev.avatarUrl) b.avatarUrl = ev.avatarUrl;
      b.eventCount++;
      b.coins += delta.coins; b.giftCount += delta.giftCount;
      b.follows += delta.follows; b.likes += delta.likes;
      b.shares += delta.shares; b.chats += delta.chats;
      b.lastEventAt = Math.max(b.lastEventAt, ev.timestamp);
    };
    if (ev.sessionId === this.sessionId) apply(this.session, delta.userKey);
    const bucketKey = `${day}|${delta.userKey}`;
    if (!this.buckets.has(bucketKey)) {
      this.buckets.set(bucketKey, {
        day, platform: ev.platform, userId: "", username: "", coins: 0, giftCount: 0,
        eventCount: 0, follows: 0, likes: 0, shares: 0, chats: 0, lastEventAt: 0,
      });
    }
    apply(this.buckets as Map<string, LeaderboardEntry>, bucketKey);
    if (this.buckets.size > 200_000) {
      const cutoff = Date.now() - 400 * 864e5;
      for (const [k, v] of this.buckets) if (v.day < cutoff) this.buckets.delete(k);
    }
    return true;
  }

  async listEvents(limit: number, filter: ListFilter = {}): Promise<StreamEvent[]> {
    const out: StreamEvent[] = [];
    for (let i = this.events.length - 1; i >= 0 && out.length < limit; i--) {
      const e = this.events[i];
      if (filter.type && e.type !== filter.type) continue;
      if (filter.platform && e.platform !== filter.platform) continue;
      if (filter.simulated !== undefined && e.simulated !== filter.simulated) continue;
      out.push(e);
    }
    return out;
  }

  async leaderboard(period: Period, metric: Metric, limit: number, now = Date.now()): Promise<LeaderboardEntry[]> {
    const val = (e: LeaderboardEntry): number =>
      metric === "coins" ? e.coins : metric === "giftCount" ? e.giftCount
        : metric === "likes" ? e.likes : e.eventCount;
    let entries: LeaderboardEntry[];
    if (period === "session") {
      entries = [...this.session.values()].map((e) => ({ ...e }));
    } else {
      const start = periodStart(period, now);
      const byUser = new Map<string, LeaderboardEntry>();
      for (const b of this.buckets.values()) {
        if (b.day < start) continue;
        const key = `${b.platform}:${b.userId || b.username}`;
        let e = byUser.get(key);
        if (!e) { e = { ...b }; delete (e as Partial<Bucket>).day; byUser.set(key, e); continue; }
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
      .slice(0, limit);
  }

  async size(): Promise<number> { return this.events.length; }
}
