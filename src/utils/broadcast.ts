export interface BroadcastEventPayload {
  type: 'like' | 'follow' | 'gift' | 'chat' | 'share' | 'fireworks' | 'goal' | 'social' | 'action';
  widgetId?: string;
  username?: string;
  nickname?: string;
  amount?: number;
  giftName?: string;
  message?: string;
  timestamp: number;
}

const CHANNEL_NAME = 'dzoverlay-events';

export function broadcastOverlayEvent(payload: Omit<BroadcastEventPayload, 'timestamp'>): void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ ...payload, timestamp: Date.now() });
    channel.close();
  } catch {
    // Ignore if BroadcastChannel is blocked
  }
}
