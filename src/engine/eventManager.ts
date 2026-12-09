import { EVENT_PRIORITY, type StreamEvent } from './types';

export type PushResult = 'queued' | 'duplicate' | 'coalesced' | 'held-streak' | 'dropped';
type Listener = (ev: StreamEvent) => void;

export interface EventManagerOptions {
  maxQueue?: number;
  maxSeenIds?: number;
  /** Likes from the same user inside this window merge into one event. */
  likeCoalesceMs?: number;
  now?: () => number;
}

/**
 * Central event pipeline: dedupe → gift-streak handling → like coalescing
 * → priority queue → subscribers. Deterministic (no internal timers):
 * callers drain with process(); OBS views drain on each push, tests drain
 * explicitly. Buffering means events pushed before a subscriber attaches
 * (or during a reconnect) are not lost, up to maxQueue.
 */
export class EventManager {
  private queue: StreamEvent[] = [];
  private listeners = new Set<Listener>();
  private seen = new Map<string, number>();
  private pendingStreaks = new Map<string, StreamEvent>();
  private lastLike = new Map<string, { at: number; ev: StreamEvent }>();
  private maxQueue: number;
  private maxSeen: number;
  private likeWindow: number;
  private now: () => number;

  constructor(opts: EventManagerOptions = {}) {
    this.maxQueue = opts.maxQueue ?? 200;
    this.maxSeen = opts.maxSeenIds ?? 2000;
    this.likeWindow = opts.likeCoalesceMs ?? 1500;
    this.now = opts.now ?? Date.now;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  get pending(): number { return this.queue.length; }
  clear(): void { this.queue = []; this.pendingStreaks.clear(); this.lastLike.clear(); }

  push(ev: StreamEvent): PushResult {
    if (this.seen.has(ev.id)) return 'duplicate';
    this.seen.set(ev.id, this.now());
    while (this.seen.size > this.maxSeen) this.seen.delete(this.seen.keys().next().value as string);

    // TikTok gift streaks: intermediate repeats update the held event;
    // only the final (repeatEnd) event is queued, once, with full count.
    if (ev.type === 'gift' && ev.gift && ev.gift.repeatEnd === false && ev.streakKey) {
      this.pendingStreaks.set(ev.streakKey, ev);
      return 'held-streak';
    }
    if (ev.type === 'gift' && ev.streakKey) this.pendingStreaks.delete(ev.streakKey);

    if (ev.type === 'like' && this.likeWindow > 0) {
      const key = `${ev.platform}:${ev.user.userId}`;
      const prev = this.lastLike.get(key);
      if (prev && this.now() - prev.at < this.likeWindow && this.queue.includes(prev.ev)) {
        prev.ev.amount = (prev.ev.amount ?? 1) + (ev.amount ?? 1);
        prev.at = this.now();
        return 'coalesced';
      }
      this.lastLike.set(key, { at: this.now(), ev });
    }

    if (this.queue.length >= this.maxQueue) {
      // Drop the lowest-priority queued event if the newcomer outranks it.
      let worst = 0;
      for (let i = 1; i < this.queue.length; i++)
        if (EVENT_PRIORITY[this.queue[i].type] < EVENT_PRIORITY[this.queue[worst].type]) worst = i;
      if (EVENT_PRIORITY[ev.type] <= EVENT_PRIORITY[this.queue[worst].type]) return 'dropped';
      this.queue.splice(worst, 1);
    }
    this.queue.push(ev);
    return 'queued';
  }

  /** Flush held gift streaks (e.g. stream ended mid-streak). */
  flushStreaks(): number {
    let n = 0;
    for (const ev of this.pendingStreaks.values()) { this.queue.push(ev); n++; }
    this.pendingStreaks.clear();
    return n;
  }

  /** Emit up to `max` queued events, highest priority first (FIFO within priority). */
  process(max = Infinity): StreamEvent[] {
    const sorted = [...this.queue].sort(
      (a, b) => EVENT_PRIORITY[b.type] - EVENT_PRIORITY[a.type] || a.timestamp - b.timestamp,
    );
    const emit = sorted.slice(0, max);
    const emitSet = new Set(emit);
    this.queue = this.queue.filter((e) => !emitSet.has(e));
    for (const ev of emit) for (const fn of [...this.listeners]) {
      try { fn(ev); } catch { /* one bad widget must not break the pipeline */ }
    }
    return emit;
  }

  pushAndProcess(ev: StreamEvent): PushResult {
    const r = this.push(ev);
    if (r === 'queued') this.process();
    return r;
  }
}
