import { io, type Socket } from 'socket.io-client';
import {
  aggregateRealStats,
  bridgeSocketTarget,
  cleanUsername,
  initialSnapshot,
  isBusyState,
  isTikTokConnected,
  legacyStatusToState,
  normalizeBridgeUrl,
  reduceConnection,
  resolveBridge,
  validateUsername,
  type BridgeResolution,
  type ConnectionSnapshot,
  type RealSessionStats,
} from './connectionCore';
import { EventManager } from '../engine/eventManager';
import type { StreamEvent } from '../engine/types';
import { toStreamEvent, type BroadcastEventPayload } from '../utils/broadcast';

/**
 * Central Connection Manager (singleton per tab).
 *
 * One socket, one TikTok target, one snapshot shared by the dashboard,
 * Live Room, Diagnostics and every OBS widget in this tab — instead of
 * each widget opening its own bridge connection. Flow:
 *   clean username → GET {bridge}/health → Socket.IO connect →
 *   emit connect_tiktok {username} → wait for connection_status.
 * "Connected" is reported only on TIKTOK_CONNECTED.
 *
 * Real and simulated events are kept apart: aggregates, counters and
 * rankings use real events only; simulated events are delivered to
 * listeners (labelled) and counted separately.
 */

export interface ManagerEvent {
  payload: BroadcastEventPayload;
  streamEvent: StreamEvent | null;
  simulated: boolean;
  source: 'bridge' | 'broadcast-channel';
}

type SnapshotListener = (s: ConnectionSnapshot) => void;
type EventListener = (e: ManagerEvent) => void;

export interface ConnectOptions {
  /** Explicit bridge URL (settings / env / OBS `bridge=` param). */
  bridgeUrl?: string | null;
  bridgeSource?: 'settings' | 'env' | 'obs-param';
  /** True when the user pressed Connect (allows the localhost default). */
  userInitiated?: boolean;
  /** Keep retrying the health check (OBS sources must recover alone). */
  autoRetry?: boolean;
}

const envBridgeUrl = (): string | null => {
  try {
    const v = (import.meta.env?.VITE_BRIDGE_URL as string | undefined)?.trim();
    return v ? normalizeBridgeUrl(v) : null;
  } catch {
    return null;
  }
};

async function fetchJson(url: string, init?: RequestInit, timeoutMs = 3500): Promise<{ ok: boolean; status: number; body: unknown; error?: string }> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(url, { ...init, signal: ctrl?.signal });
    let body: unknown = null;
    try { body = await res.json(); } catch { body = null; }
    return { ok: res.ok, status: res.status, body };
  } catch (e) {
    return { ok: false, status: 0, body: null, error: e instanceof Error ? e.message : String(e) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function checkBridgeHealth(bridgeUrl: string): Promise<{ ok: boolean; status: number; body: unknown; error?: string; latencyMs: number }> {
  const started = Date.now();
  const r = await fetchJson(`${bridgeUrl.replace(/\/+$/, '')}/health`);
  return { ...r, latencyMs: Date.now() - started };
}

export async function fetchBridgeEndpoint(
  bridgeUrl: string,
  path: '/health' | '/status' | '/api/connection' | '/api/diagnostics',
): Promise<{ ok: boolean; status: number; body: unknown; error?: string; latencyMs: number }> {
  const started = Date.now();
  const r = await fetchJson(`${bridgeUrl.replace(/\/+$/, '')}${path}`);
  return { ...r, latencyMs: Date.now() - started };
}

class ConnectionManager {
  private snapshot: ConnectionSnapshot = initialSnapshot();
  private snapshotListeners = new Set<SnapshotListener>();
  private eventListeners = new Set<EventListener>();
  private socket: Socket | null = null;
  private channel: BroadcastChannel | null = null;
  private eventManager = new EventManager();
  private rawById = new Map<string, BroadcastEventPayload>();
  private sourceById = new Map<string, ManagerEvent['source']>();
  private realEvents: StreamEvent[] = [];
  private simulatedEvents: StreamEvent[] = [];
  private consumers = 0;
  private manual = false;
  private connectingKey: string | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelay = 5000;
  private lastConnect: { username: string; opts: ConnectOptions } | null = null;
  private disposed = false;

  constructor() {
    this.eventManager.subscribe((ev) => this.deliverProcessed(ev));
    this.openBroadcastChannel();
  }

  getSnapshot(): ConnectionSnapshot {
    return this.snapshot;
  }

  get consumerCount(): number {
    return this.consumers;
  }

  get connected(): boolean {
    return isTikTokConnected(this.snapshot);
  }

  subscribe(fn: SnapshotListener): () => void {
    this.snapshotListeners.add(fn);
    fn(this.snapshot);
    return () => this.snapshotListeners.delete(fn);
  }

  onEvent(fn: EventListener): () => void {
    this.eventListeners.add(fn);
    return () => this.eventListeners.delete(fn);
  }

  /** Real events of this session (simulated are never included). */
  getRealEvents(): StreamEvent[] {
    return [...this.realEvents];
  }

  getSimulatedEvents(): StreamEvent[] {
    return [...this.simulatedEvents];
  }

  getRealStats(): RealSessionStats {
    return aggregateRealStats(this.realEvents);
  }

  private setSnapshot(next: ConnectionSnapshot): void {
    this.snapshot = next;
    for (const fn of [...this.snapshotListeners]) {
      try { fn(next); } catch { /* listener isolation */ }
    }
  }

  private dispatch(action: Parameters<typeof reduceConnection>[1]): void {
    this.setSnapshot(reduceConnection(this.snapshot, action));
  }

  private openBroadcastChannel(): void {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window) || this.channel) return;
    try {
      this.channel = new BroadcastChannel('dzoverlay-events');
      this.channel.onmessage = (msg) => {
        if (msg.data) this.ingest(msg.data, 'broadcast-channel');
      };
    } catch {
      this.channel = null;
    }
  }

  resolveFor(opts: ConnectOptions): BridgeResolution {
    const explicit = normalizeBridgeUrl(opts.bridgeUrl) ?? envBridgeUrl();
    return resolveBridge({
      explicitUrl: explicit,
      explicitSource: opts.bridgeUrl ? opts.bridgeSource ?? 'settings' : 'env',
      origin: typeof window !== 'undefined' ? window.location.origin : null,
      userInitiated: opts.userInitiated,
    });
  }

  /**
   * Connect (idempotent): same username+bridge while busy or connected
   * returns the current snapshot instead of opening a second connection.
   */
  async connect(rawUsername: string, opts: ConnectOptions = {}): Promise<ConnectionSnapshot> {
    const check = validateUsername(rawUsername);
    if (!check.ok) {
      this.dispatch({
        type: 'error',
        state: 'CONNECTION_ERROR',
        message: check.error === 'username_required' ? 'Enter a TikTok username first.' : `Invalid TikTok username: ${check.error}`,
        code: check.error,
      });
      return this.snapshot;
    }
    const username = check.username;
    const bridge = this.resolveFor(opts);
    if (!bridge.autoAllowed) {
      this.setSnapshot({
        ...this.snapshot,
        username,
        bridgeUrl: bridge.url,
        bridgeExplicit: false,
        state: 'DISCONNECTED',
        detail: bridge.detail,
        updatedAt: Date.now(),
      });
      return this.snapshot;
    }
    const key = `${bridge.url}|${username}`;
    if (this.connectingKey === key && (isBusyState(this.snapshot.state) || this.connected)) {
      return this.snapshot;
    }
    if (opts.userInitiated) this.manual = true;
    this.lastConnect = { username, opts };
    this.connectingKey = key;
    this.clearRetry();
    if (this.snapshot.username !== username) {
      this.realEvents = [];
      this.simulatedEvents = [];
    }
    this.dispatch({
      type: 'connect_requested',
      username,
      bridgeUrl: bridge.url,
      bridgeExplicit: bridge.explicit,
    });

    const health = await checkBridgeHealth(bridge.url);
    if (this.connectingKey !== key) return this.snapshot; // superseded / disconnected
    if (!health.ok) {
      this.connectingKey = null;
      // Short technical detail only; the UI renders the concise
      // localized BRIDGE_OFFLINE explanation (see localizeConnectionDetail).
      this.dispatch({
        type: 'bridge_health_failed',
        message:
          `Bridge offline at ${bridge.url} (GET /health ${health.status || 'unreachable'}${health.error ? `: ${health.error}` : ''}).`,
      });
      if (opts.autoRetry && !this.disposed) this.scheduleRetry();
      return this.snapshot;
    }
    this.dispatch({ type: 'bridge_health_ok' });
    this.openSocket(bridge.url, username);
    return this.snapshot;
  }

  private scheduleRetry(): void {
    this.clearRetry();
    const delay = this.retryDelay;
    this.retryDelay = Math.min(this.retryDelay * 1.6, 30000);
    this.retryTimer = setTimeout(() => {
      if (this.lastConnect && !this.disposed) {
        void this.connect(this.lastConnect.username, { ...this.lastConnect.opts, autoRetry: true });
      }
    }, delay);
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private openSocket(bridgeUrl: string, username: string): void {
    if (this.socket && this.snapshot.bridgeUrl === bridgeUrl) {
      if (this.socket.connected) {
        this.socket.emit('connect_tiktok', { username });
        this.dispatch({ type: 'socket_connected' });
        this.dispatch({ type: 'connect_requested', username, bridgeUrl, bridgeExplicit: this.snapshot.bridgeExplicit });
      } else {
        this.socket.connect();
      }
      return;
    }
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    // Bridge under a path (https://dzoverly.online/widget): connect to
    // the origin with path /widget/socket.io/, not as a namespace.
    const target = bridgeSocketTarget(bridgeUrl);
    const socket = io(target.origin, {
      path: target.path,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
      timeout: 5000,
    });
    this.socket = socket;
    socket.on('connect', () => {
      this.retryDelay = 5000;
      this.dispatch({ type: 'socket_connected' });
      // Ask the bridge for the TikTok room, then WAIT for connection_status.
      socket.emit('connect_tiktok', { username: cleanUsername(this.snapshot.username || username) });
      if (!this.connected) {
        this.dispatch({
          type: 'connect_requested',
          username: this.snapshot.username || username,
          bridgeUrl,
          bridgeExplicit: this.snapshot.bridgeExplicit,
        });
      }
    });
    socket.on('disconnect', (reason: string) => {
      const willReconnect = reason !== 'io client disconnect';
      this.dispatch({ type: 'socket_disconnected', message: `Socket disconnected (${reason}).`, willReconnect });
    });
    socket.on('connect_error', (err: Error) => {
      this.dispatch({
        type: 'socket_disconnected',
        message: `Bridge socket error: ${err?.message || 'connect_error'}`,
        willReconnect: true,
      });
    });
    socket.on('connection_status', (payload: unknown) => {
      if (payload && typeof payload === 'object') {
        this.dispatch({ type: 'connection_status', payload: payload as Record<string, unknown> });
      }
    });
    // Legacy bridge event name, mapped onto the contract states.
    socket.on('bridge_status', (payload: unknown) => {
      if (!payload || typeof payload !== 'object') return;
      const p = payload as { status?: string; state?: string; message?: string; error?: string; username?: string };
      // Prefer the bridge's real contract state when present: the legacy
      // status collapses RECONNECTING/CONNECTION_ERROR-pending into
      // 'connecting', which made the UI show CONNECTING forever.
      const state = (p.state ? legacyStatusToState(p.state) ?? (p.state as never) : null)
        ?? (p.status ? legacyStatusToState(p.status) : null);
      if (state) {
        this.dispatch({
          type: 'connection_status',
          payload: { state, username: p.username, message: p.message, error: p.error },
        });
      }
    });
    socket.on('stream_event', (payload: unknown) => this.ingest(payload, 'bridge'));
    socket.on('tiktok_event', (payload: unknown) => this.ingest(payload, 'bridge'));
  }

  /**
   * Disconnect for real: tell the bridge (socket + REST, best effort),
   * close the socket, stop retries. `notifyBridge:false` is for OBS
   * widgets unmounting — they must not kill the dashboard's connection.
   */
  async disconnect(opts: { notifyBridge?: boolean } = {}): Promise<ConnectionSnapshot> {
    const notify = opts.notifyBridge ?? true;
    this.manual = false;
    this.connectingKey = null;
    this.clearRetry();
    const bridgeUrl = this.snapshot.bridgeUrl;
    if (notify) {
      try { this.socket?.emit('disconnect_tiktok'); } catch { /* socket may be down */ }
      if (bridgeUrl) {
        await fetchJson(`${bridgeUrl}/api/disconnect`, { method: 'POST' }, 2500).catch(() => null);
      }
    }
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.dispatch({ type: 'disconnect_requested' });
    return this.snapshot;
  }

  /** Reconnect: REST hint (best effort) + fresh health/socket cycle. */
  async reconnect(): Promise<ConnectionSnapshot> {
    const username = this.snapshot.username || this.lastConnect?.username || '';
    if (!username) {
      this.dispatch({ type: 'error', state: 'CONNECTION_ERROR', message: 'Enter a TikTok username first.', code: 'username_required' });
      return this.snapshot;
    }
    this.dispatch({ type: 'reconnect_requested' });
    const bridgeUrl = this.snapshot.bridgeUrl;
    if (bridgeUrl) {
      await fetchJson(`${bridgeUrl}/api/reconnect`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username }),
      }, 2500).catch(() => null);
    }
    this.connectingKey = null;
    return this.connect(username, {
      ...(this.lastConnect?.opts ?? {}),
      bridgeUrl: this.snapshot.bridgeExplicit ? bridgeUrl : this.lastConnect?.opts.bridgeUrl,
      userInitiated: true,
      autoRetry: this.lastConnect?.opts.autoRetry,
    });
  }

  /**
   * Refcounted consumer (OBS widget / TTS page). Auto-connects only when
   * the bridge resolution allows it; releasing the last consumer closes
   * the socket locally without notifying the bridge, unless the user
   * connected manually from the dashboard.
   */
  acquire(username: string, opts: ConnectOptions = {}): () => void {
    this.consumers += 1;
    if (username) void this.connect(username, { autoRetry: true, ...opts });
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.consumers = Math.max(0, this.consumers - 1);
      if (this.consumers === 0 && !this.manual) {
        void this.disconnect({ notifyBridge: false });
      }
    };
  }

  private ingest(payload: unknown, source: ManagerEvent['source']): void {
    const ev = toStreamEvent(payload);
    if (!ev) {
      // Legacy control payloads (fireworks/goal/social…) pass through
      // labelled by their own simulated flag; they never count as real
      // stream events.
      if (payload && typeof payload === 'object') {
        const p = payload as BroadcastEventPayload;
        this.emit({ payload: p, streamEvent: null, simulated: p.simulated === true, source });
      }
      return;
    }
    this.rawById.set(ev.id, payload as BroadcastEventPayload);
    this.sourceById.set(ev.id, source);
    const result = this.eventManager.push(ev);
    // The bridge emits stream_event + tiktok_event (legacy) with the same
    // id; duplicates are dropped here and never double-counted.
    if (result === 'duplicate') {
      this.rawById.delete(ev.id);
      this.sourceById.delete(ev.id);
      return;
    }
    const processed = result === 'queued' || result === 'coalesced';
    this.dispatch({
      type: 'event_received',
      eventType: ev.type,
      simulated: ev.simulated === true,
      processed,
    });
    if (result === 'queued') this.eventManager.process();
    else if (result !== 'coalesced') { this.rawById.delete(ev.id); this.sourceById.delete(ev.id); }
    // coalesced likes mutate the queued event; it is delivered on process()
    // of the original push, so also flush now to surface the merged amount.
    if (result === 'coalesced') this.eventManager.process();
  }

  private deliverProcessed(ev: StreamEvent): void {
    const raw = this.rawById.get(ev.id);
    this.rawById.delete(ev.id);
    const source = this.sourceById.get(ev.id) ?? 'bridge';
    this.sourceById.delete(ev.id);
    const simulated = ev.simulated === true;
    if (simulated) {
      this.simulatedEvents = [...this.simulatedEvents.slice(-99), ev];
    } else {
      this.realEvents = [...this.realEvents.slice(-999), ev];
      // Authoritative totals from real events update the snapshot display.
      if (typeof ev.viewerCount === 'number' || typeof ev.totalLikeCount === 'number') {
        this.setSnapshot({
          ...this.snapshot,
          viewers: ev.viewerCount ?? this.snapshot.viewers,
          totalLikes: ev.totalLikeCount ?? this.snapshot.totalLikes,
          updatedAt: Date.now(),
        });
      }
    }
    const payload: BroadcastEventPayload = {
      ...(raw ?? { type: 'action', timestamp: ev.timestamp }),
      username: ev.user.username || raw?.username,
      nickname: ev.user.displayName,
      displayName: ev.user.displayName,
      userId: ev.user.userId,
      avatarUrl: ev.user.avatarUrl,
      platform: ev.platform,
      simulated,
      amount: ev.amount ?? raw?.amount,
      giftName: ev.gift?.name ?? raw?.giftName,
      giftCount: ev.gift?.count ?? raw?.giftCount,
      giftCoins: ev.amount ?? (ev.gift?.coins !== undefined ? ev.gift.coins * (ev.gift.count ?? 1) : raw?.giftCoins),
      giftImageUrl: ev.gift?.imageUrl ?? raw?.giftImageUrl,
      followerCount: ev.followerCount ?? raw?.followerCount,
      likeCount: ev.likeCount ?? raw?.likeCount,
      totalLikeCount: ev.totalLikeCount ?? raw?.totalLikeCount,
      viewerCount: ev.viewerCount ?? raw?.viewerCount,
      message: ev.message ?? raw?.message,
      timestamp: ev.timestamp,
      streamEvent: ev,
    };
    this.emit({ payload, streamEvent: ev, simulated, source });
  }

  private emit(e: ManagerEvent): void {
    for (const fn of [...this.eventListeners]) {
      try { fn(e); } catch { /* listener isolation */ }
    }
  }
}

export const connectionManager = new ConnectionManager();
