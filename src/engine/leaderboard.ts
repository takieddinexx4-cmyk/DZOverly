import type { NormalizedUser, StreamEvent } from './types';

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all';
export type LeaderboardMetric = 'giftValue' | 'giftCount' | 'likeCount' | 'activity';

export interface LeaderboardEntry {
  user: NormalizedUser;
  giftValue: number;
  giftCount: number;
  likeCount: number;
  activity: number;
  lastEventAt: number;
}

const DAY = 86_400_000;
export function periodStart(period: LeaderboardPeriod, now: number): number {
  if (period === 'all') return 0;
  const d = new Date(now);
  if (period === 'daily') return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (period === 'weekly') return now - 7 * DAY;
  return now - 30 * DAY;
}

/** Pure aggregation — used by the frontend fallback and mirrored by the backend. */
export function aggregateLeaderboard(
  events: StreamEvent[],
  period: LeaderboardPeriod = 'all',
  metric: LeaderboardMetric = 'giftValue',
  now: number = Date.now(),
  limit = 10,
): LeaderboardEntry[] {
  const from = periodStart(period, now);
  const map = new Map<string, LeaderboardEntry>();
  for (const ev of events) {
    // Simulated events never enter real rankings/statistics.
    if (ev.simulated || ev.timestamp < from || ev.type === 'viewerCount') continue;
    const key = `${ev.platform}:${ev.user.userId}`;
    let e = map.get(key);
    if (!e) { e = { user: ev.user, giftValue: 0, giftCount: 0, likeCount: 0, activity: 0, lastEventAt: 0 }; map.set(key, e); }
    e.user = ev.user; // freshest name/avatar wins
    e.activity += 1;
    e.lastEventAt = Math.max(e.lastEventAt, ev.timestamp);
    if (ev.type === 'like') {
      e.likeCount += ev.amount ?? 1;
    }
    if (ev.type === 'gift' || ev.type === 'superchat') {
      const count = ev.gift?.count ?? 1;
      e.giftCount += count;
      e.giftValue += ev.amount ?? (ev.gift?.coins ?? 0) * count;
    }
  }
  return [...map.values()]
    .sort((a, b) => b[metric] - a[metric] || b.lastEventAt - a.lastEventAt)
    .slice(0, limit);
}

/**
 * In-session store. Production persistence belongs to the backend
 * (server/ + PostgreSQL); this local fallback is labelled as such in UI
 * and must not be presented as durable history.
 */
export class LeaderboardStore {
  private events: StreamEvent[] = [];
  constructor(private cap = 5000) {}
  add(ev: StreamEvent): void {
    this.events.push(ev);
    if (this.events.length > this.cap) this.events.splice(0, this.events.length - this.cap);
  }
  snapshot(period: LeaderboardPeriod = 'all', metric: LeaderboardMetric = 'giftValue', limit = 10): LeaderboardEntry[] {
    return aggregateLeaderboard(this.events, period, metric, Date.now(), limit);
  }
  get size(): number { return this.events.length; }
}
