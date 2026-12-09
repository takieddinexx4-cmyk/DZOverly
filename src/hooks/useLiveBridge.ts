import { useEffect, useRef } from 'react';
import { connectionManager } from '../connection/connectionManager';
import {
  isBusyState,
  isTikTokConnected,
  normalizeBridgeUrl,
  type ConnectionSnapshot,
  type ConnectionState,
} from '../connection/connectionCore';
import type { BroadcastEventPayload } from '../utils/broadcast';
import { useAppStore } from '../store/useAppStore';

/**
 * Live event source backed by the central Connection Manager: one shared
 * bridge socket per tab, dedupe/coalescing in the EventManager, real and
 * simulated events labelled and counted separately.
 *
 * `connected` is true ONLY in TIKTOK_CONNECTED (reported by the bridge's
 * connection_status) — a reachable bridge/socket is not "connected".
 * Auto-connection follows the bridge rules: an explicit bridge (OBS
 * `bridge=` param, settings, VITE_BRIDGE_URL) or a local origin; a
 * public page never auto-connects to localhost.
 */
export interface LiveBridgeStatus {
  connected: boolean;
  connecting: boolean;
  state: ConnectionState;
  bridgeUrl: string;
  bridgeOnline: boolean;
  socketConnected: boolean;
  username: string;
  isLive: boolean | null;
  connectedAt: number | null;
  lastEventType?: string;
  lastEventAt?: number;
  eventsReceived: number;
  eventsProcessed: number;
  simulatedEvents: number;
  reconnectAttempts: number;
  viewers: number | null;
  totalLikes: number | null;
  error?: string;
  detail?: string | null;
  snapshot: ConnectionSnapshot;
}

export function toLiveBridgeStatus(s: ConnectionSnapshot): LiveBridgeStatus {
  return {
    connected: isTikTokConnected(s),
    connecting: isBusyState(s.state),
    state: s.state,
    bridgeUrl: s.bridgeUrl,
    bridgeOnline: s.bridgeOnline,
    socketConnected: s.socketConnected,
    username: s.username,
    isLive: s.isLive,
    connectedAt: s.connectedAt,
    lastEventType: s.lastEventType ?? undefined,
    lastEventAt: s.lastEventAt ?? undefined,
    eventsReceived: s.eventsReceived,
    eventsProcessed: s.eventsProcessed,
    simulatedEvents: s.simulatedEvents,
    reconnectAttempts: s.reconnectAttempts,
    viewers: s.viewers,
    totalLikes: s.totalLikes,
    error: s.errors.length ? s.errors[s.errors.length - 1].message : undefined,
    detail: s.detail,
    snapshot: s,
  };
}

/** Explicit bridge carried in the OBS link hash query (`bridge=…`). */
export function bridgeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const q = hash.indexOf('?');
  if (q < 0) return null;
  const params = new URLSearchParams(hash.slice(q + 1));
  return normalizeBridgeUrl(params.get('bridge'));
}

export function useLiveBridge(
  tiktokUsername: string,
  onEvent: (event: BroadcastEventPayload) => void,
  onStatus?: (status: LiveBridgeStatus) => void,
  enabled = true,
  opts?: { bridgeUrl?: string | null; autoConnect?: boolean },
): void {
  const cbRef = useRef(onEvent);
  cbRef.current = onEvent;
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;
  const bridgeOpt = opts?.bridgeUrl;
  const autoConnect = opts?.autoConnect ?? true;
  // Explicitly saved bridge (settings) — reactive, so saving a hosted
  // HTTPS bridge re-targets auto-connection without a reload.
  const settingsBridgeUrl = useAppStore((s) => s.bridgeUrl);

  useEffect(() => {
    if (!enabled) {
      statusRef.current?.(toLiveBridgeStatus(connectionManager.getSnapshot()));
      return;
    }
    const unsubEvents = connectionManager.onEvent((e) => cbRef.current(e.payload));
    const unsubSnap = connectionManager.subscribe((s) => statusRef.current?.(toLiveBridgeStatus(s)));
    let release: (() => void) | null = null;
    if (autoConnect && tiktokUsername) {
      // Priority: caller → OBS link bridge= → explicitly saved settings
      // bridge. With none of these, resolveBridge blocks the localhost
      // default on a public origin (local origin keeps the default).
      const fromLink = normalizeBridgeUrl(bridgeOpt) ?? bridgeFromLocation();
      const bridgeUrl = fromLink ?? normalizeBridgeUrl(settingsBridgeUrl);
      release = connectionManager.acquire(tiktokUsername, {
        bridgeUrl,
        bridgeSource: fromLink ? 'obs-param' : bridgeUrl ? 'settings' : undefined,
        autoRetry: true,
      });
    }
    return () => {
      unsubEvents();
      unsubSnap();
      release?.();
    };
  }, [tiktokUsername, enabled, bridgeOpt, autoConnect, settingsBridgeUrl]);
}
