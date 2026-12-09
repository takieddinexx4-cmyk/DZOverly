import type { Platform, StreamEvent, StreamEventType } from './types';

/**
 * Provider architecture + honest capability matrix.
 * support: 'official' = platform's own API, 'third-party' = community
 * connector (may break / ToS-grey), 'unavailable' = no supported route.
 * Never claim an integration works without live testing with credentials.
 */
export type SupportLevel = 'official' | 'third-party' | 'unavailable';

export interface ProviderCapability {
  event: StreamEventType | 'roomInfo';
  support: SupportLevel;
  note: string;
}

export interface StreamProvider {
  platform: Platform;
  capabilities: ProviderCapability[];
  connect(channel: string): Promise<void>;
  disconnect(): Promise<void>;
  onEvent(fn: (ev: StreamEvent) => void): () => void;
}

export const CAPABILITY_MATRIX: Record<Exclude<Platform, 'simulator' | 'unknown'>, ProviderCapability[]> = {
  tiktok: [
    { event: 'gift', support: 'third-party', note: 'Via local-bridge + tiktok-live-connector (unofficial). No official TikTok LIVE events API for third parties.' },
    { event: 'follow', support: 'third-party', note: 'Same unofficial connector; profilePictureUrl/userId supplied when present in payload.' },
    { event: 'like', support: 'third-party', note: 'Same unofficial connector.' },
    { event: 'chat', support: 'third-party', note: 'Same unofficial connector.' },
    { event: 'share', support: 'third-party', note: 'Same unofficial connector.' },
    { event: 'roomInfo', support: 'third-party', note: 'viewerCount via roomUser when the connector emits it.' },
  ],
  twitch: [
    { event: 'follow', support: 'official', note: 'EventSub channel.follow — requires Twitch app + OAuth (channel:read / moderator scope). Not yet wired: needs credentials.' },
    { event: 'subscribe', support: 'official', note: 'EventSub channel.subscribe / subscription.gift — requires OAuth. Not yet wired.' },
    { event: 'chat', support: 'official', note: 'EventSub channel.chat.message or IRC — requires OAuth. Not yet wired.' },
    { event: 'raid', support: 'official', note: 'EventSub channel.raid. Not yet wired.' },
    { event: 'gift', support: 'official', note: 'Bits/cheer via EventSub channel.cheer. Not yet wired.' },
  ],
  youtube: [
    { event: 'chat', support: 'official', note: 'YouTube Data API liveChatMessages — requires Google OAuth + quota. Not yet wired.' },
    { event: 'superchat', support: 'official', note: 'liveChatMessages snippet type superChatEvent. Not yet wired.' },
    { event: 'member', support: 'official', note: 'newSponsorEvent in live chat. Not yet wired.' },
    { event: 'follow', support: 'unavailable', note: 'YouTube does not expose real-time new-subscriber events via API.' },
  ],
  kick: [
    { event: 'chat', support: 'third-party', note: 'No stable official public events API at time of writing; unofficial websocket routes exist and may break. Not wired.' },
    { event: 'follow', support: 'unavailable', note: 'No supported official route verified.' },
    { event: 'gift', support: 'unavailable', note: 'No supported official route verified.' },
  ],
};
