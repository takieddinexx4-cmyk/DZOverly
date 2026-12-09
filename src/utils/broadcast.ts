import { normalizeEvent, type StreamEvent } from '../engine/types';

/**
 * Legacy payload shape kept for backward compatibility with existing pages.
 * New code should use `streamEvent` (normalized, with real avatar/userId).
 */
export interface BroadcastEventPayload {
  type: 'like' | 'follow' | 'gift' | 'chat' | 'share' | 'fireworks' | 'goal' | 'social' | 'action';
  widgetId?: string;
  username?: string;
  nickname?: string;
  amount?: number;
  giftName?: string;
  giftCount?: number;
  giftCoins?: number;
  giftImageUrl?: string;
  message?: string;
  timestamp: number;
  platform?: string;
  userId?: string;
  displayName?: string;
  avatarUrl?: string;
  followerCount?: number;
  likeCount?: number;
  totalLikeCount?: number;
  viewerCount?: number;
  simulated?: boolean;
  streamEvent?: StreamEvent;
}

const CHANNEL_NAME = 'dzoverlay-events';

/** Upgrade any incoming payload to a normalized StreamEvent (or null). */
export function toStreamEvent(payload: unknown): StreamEvent | null {
  if (payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    if (p.streamEvent) return normalizeEvent(p.streamEvent);
  }
  return normalizeEvent(payload, 'tiktok');
}

export function broadcastOverlayEvent(
  payload: Omit<BroadcastEventPayload, 'timestamp'> & { timestamp?: number },
): void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    const full: BroadcastEventPayload = { ...payload, timestamp: payload.timestamp ?? Date.now() };
    if (!full.streamEvent) full.streamEvent = toStreamEvent(full) ?? undefined;
    channel.postMessage(full);
    channel.close();
  } catch {
    // Ignore if BroadcastChannel is blocked
  }
}

/** Broadcast a normalized event (simulator / engine) to OBS views. */
export function broadcastStreamEvent(ev: StreamEvent, widgetId?: string): void {
  const legacy = ['like', 'follow', 'gift', 'chat', 'share'];
  broadcastOverlayEvent({
    type: legacy.includes(ev.type) ? (ev.type as BroadcastEventPayload['type']) : 'action',
    widgetId,
    username: ev.user.username,
    nickname: ev.user.displayName,
    displayName: ev.user.displayName,
    userId: ev.user.userId,
    avatarUrl: ev.user.avatarUrl,
    platform: ev.platform,
    simulated: ev.simulated,
    amount: ev.amount,
    giftName: ev.gift?.name,
    giftCount: ev.gift?.count,
    giftCoins: ev.amount ?? (ev.gift?.coins !== undefined ? ev.gift.coins * (ev.gift.count ?? 1) : undefined),
    giftImageUrl: ev.gift?.imageUrl,
    followerCount: ev.followerCount,
    likeCount: ev.likeCount,
    totalLikeCount: ev.totalLikeCount,
    viewerCount: ev.viewerCount,
    message: ev.message,
    timestamp: ev.timestamp,
    streamEvent: ev,
  });
}
