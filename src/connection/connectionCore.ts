import type { StreamEvent } from '../engine/types';
import { aggregateLeaderboard, type LeaderboardEntry } from '../engine/leaderboard';

/**
 * Pure connection core: username/bridge validation, the connection state
 * machine, and real-only session aggregation. No window, no sockets, no
 * timers — everything here is unit-tested in tests/frontend-*.test.cjs.
 *
 * Contract (bridge, default http://localhost:4000):
 *   GET  /health /status /api/connection /api/diagnostics
 *   POST /api/connect /api/disconnect /api/reconnect
 *   Socket.IO client → connect_tiktok {username}, disconnect_tiktok
 *   Socket.IO server → connection_status {...}, stream_event {...}
 */

export const DEFAULT_BRIDGE_URL = 'http://localhost:4000';

export type ConnectionState =
  | 'DISCONNECTED'
  | 'BRIDGE_OFFLINE'
  | 'BRIDGE_CONNECTED'
  | 'CONNECTING'
  | 'TIKTOK_OFFLINE'
  | 'TIKTOK_CONNECTED'
  | 'RECONNECTING'
  | 'CONNECTION_ERROR'
  | 'AUTH_ERROR'
  | 'RATE_LIMITED';

export const CONNECTION_STATES: ConnectionState[] = [
  'DISCONNECTED', 'BRIDGE_OFFLINE', 'BRIDGE_CONNECTED', 'CONNECTING',
  'TIKTOK_OFFLINE', 'TIKTOK_CONNECTED', 'RECONNECTING', 'CONNECTION_ERROR',
  'AUTH_ERROR', 'RATE_LIMITED',
];

export interface ConnectionError {
  message: string;
  at: number;
  code?: string;
}

export interface ConnectionSnapshot {
  state: ConnectionState;
  /** Cleaned TikTok username the connection targets ('' when none). */
  username: string;
  bridgeUrl: string;
  /** True only when the bridge URL came from settings/env/OBS param/user action. */
  bridgeExplicit: boolean;
  /** Site (this page) loaded at all — always true once JS runs. */
  siteOnline: boolean;
  bridgeOnline: boolean;
  socketConnected: boolean;
  /** null = unknown / not reported by the bridge. Never invented. */
  isLive: boolean | null;
  connectedAt: number | null;
  lastEventAt: number | null;
  lastEventType: string | null;
  eventsReceived: number;
  eventsProcessed: number;
  simulatedEvents: number;
  errors: ConnectionError[];
  reconnectAttempts: number;
  viewers: number | null;
  totalLikes: number | null;
  /** Human-readable reason for the current non-connected state, if any. */
  detail: string | null;
  updatedAt: number;
}

export function initialSnapshot(bridgeUrl = DEFAULT_BRIDGE_URL, now = Date.now()): ConnectionSnapshot {
  return {
    state: 'DISCONNECTED',
    username: '',
    bridgeUrl,
    bridgeExplicit: false,
    siteOnline: true,
    bridgeOnline: false,
    socketConnected: false,
    isLive: null,
    connectedAt: null,
    lastEventAt: null,
    lastEventType: null,
    eventsReceived: 0,
    eventsProcessed: 0,
    simulatedEvents: 0,
    errors: [],
    reconnectAttempts: 0,
    viewers: null,
    totalLikes: null,
    detail: null,
    updatedAt: now,
  };
}

/** The ONLY state that may be shown as "Connected". */
export function isTikTokConnected(s: Pick<ConnectionSnapshot, 'state'>): boolean {
  return s.state === 'TIKTOK_CONNECTED';
}

export function isBusyState(state: ConnectionState): boolean {
  return state === 'CONNECTING' || state === 'RECONNECTING' || state === 'BRIDGE_CONNECTED';
}

/** Strip '@', whitespace and a pasted profile URL down to the bare handle. */
export function cleanUsername(input: string | null | undefined): string {
  let v = (input ?? '').trim();
  const urlMatch = v.match(/tiktok\.com\/@?([A-Za-z0-9._]+)/i);
  if (urlMatch) v = urlMatch[1];
  return v.replace(/^@+/, '').replace(/\s+/g, '').trim();
}

export function validateUsername(input: string | null | undefined): { ok: boolean; username: string; error?: string } {
  const username = cleanUsername(input);
  if (!username) return { ok: false, username, error: 'username_required' };
  if (username.length > 64) return { ok: false, username, error: 'username_too_long' };
  if (!/^[A-Za-z0-9._]+$/.test(username)) return { ok: false, username, error: 'username_invalid_chars' };
  return { ok: true, username };
}

/** Normalize a bridge URL: trim, drop trailing slashes, require http(s). */
export function normalizeBridgeUrl(input: string | null | undefined): string | null {
  const v = (input ?? '').trim().replace(/\/+$/, '');
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

/**
 * Split a bridge URL into the Socket.IO target: origin + socket path.
 * A bridge under a path on the main domain
 * (https://dzoverly.online/widget) must connect to the origin with
 * path '/widget/socket.io/' — passing the full URL to io() would make
 * socket.io-client treat '/widget' as a NAMESPACE and never connect.
 * A bare bridge URL keeps the default '/socket.io/'.
 */
export function bridgeSocketTarget(bridgeUrl: string): { origin: string; path: string } {
  const normalized = normalizeBridgeUrl(bridgeUrl);
  if (!normalized) return { origin: bridgeUrl, path: '/socket.io/' };
  const u = new URL(normalized);
  const base = u.pathname.replace(/\/+$/, '');
  return { origin: u.origin, path: `${base}/socket.io/` };
}

export function isLocalBridgeUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
  } catch {
    return false;
  }
}

export function isLocalOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  try {
    const h = new URL(origin).hostname.toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h === '';
  } catch {
    return false;
  }
}

export interface BridgeResolution {
  url: string;
  explicit: boolean;
  source: 'settings' | 'env' | 'obs-param' | 'user-action' | 'local-default' | 'public-default-blocked';
  /** Whether an automatic (non user-click) connection attempt is allowed. */
  autoAllowed: boolean;
  detail: string | null;
}

/**
 * Resolve which bridge to use and whether connecting automatically is
 * allowed. A public origin must never auto-connect to localhost: the
 * bridge URL has to be configured explicitly (settings, VITE_BRIDGE_URL,
 * or a `bridge=` param carried in the OBS link) or the user must press
 * Connect themselves.
 */
export function resolveBridge(opts: {
  explicitUrl?: string | null;
  explicitSource?: 'settings' | 'env' | 'obs-param';
  origin?: string | null;
  userInitiated?: boolean;
}): BridgeResolution {
  const explicit = normalizeBridgeUrl(opts.explicitUrl);
  if (explicit) {
    return { url: explicit, explicit: true, source: opts.explicitSource ?? 'settings', autoAllowed: true, detail: null };
  }
  if (opts.userInitiated) {
    return { url: DEFAULT_BRIDGE_URL, explicit: true, source: 'user-action', autoAllowed: true, detail: null };
  }
  if (isLocalOrigin(opts.origin)) {
    return { url: DEFAULT_BRIDGE_URL, explicit: false, source: 'local-default', autoAllowed: true, detail: null };
  }
  return {
    url: DEFAULT_BRIDGE_URL,
    explicit: false,
    source: 'public-default-blocked',
    autoAllowed: false,
    detail:
      'Bridge not configured: set the bridge URL in settings (it is then carried in OBS links as bridge=…) ' +
      'or press Connect in the dashboard. A public page does not auto-connect to localhost.',
  };
}

/**
 * Concise BRIDGE_OFFLINE explanation for the UI. For a localhost bridge
 * it must say plainly that localhost is the visitor's own device (not
 * the site's server) and that no bridge is running on it, then point to
 * the two fixes: a hosted HTTPS bridge address in settings, or running
 * the local bridge. Arabic is the primary UI language; en/fr mirror it.
 */
export function bridgeOfflineMessage(
  language: string | null | undefined,
  bridgeUrl?: string | null,
): string {
  const local = !bridgeUrl || isLocalBridgeUrl(bridgeUrl);
  if (language === 'ar') {
    return local
      ? 'الجسر غير متاح: localhost يعني جهازك أنت، ولا جسر يعمل عليه الآن. اضبط عنوان جسر مستضاف HTTPS في الإعدادات، أو شغّل الجسر المحلي ثم أعد المحاولة.'
      : `الجسر غير متاح عند ${bridgeUrl}. تحقق من تشغيله، أو اضبط عنوان جسر مستضاف HTTPS في الإعدادات.`;
  }
  if (language === 'fr') {
    return local
      ? "Pont injoignable : localhost désigne votre propre appareil, où aucun pont ne tourne. Définissez l'adresse HTTPS d'un pont hébergé dans les réglages, ou démarrez le pont local puis réessayez."
      : `Pont injoignable à ${bridgeUrl}. Vérifiez qu'il tourne, ou définissez l'adresse HTTPS d'un pont hébergé dans les réglages.`;
  }
  return local
    ? 'Bridge offline: localhost means your own device, and no bridge is running on it. Set a hosted HTTPS bridge address in settings, or start the local bridge and retry.'
    : `Bridge offline at ${bridgeUrl}. Check that it is running, or set a hosted HTTPS bridge address in settings.`;
}

/** Concise "no bridge configured on a public origin" explanation. */
export function bridgeNotConfiguredMessage(language: string | null | undefined): string {
  if (language === 'ar') {
    return 'لم يُضبط جسر: localhost يعني جهازك أنت، فلن يتصل الموقع العام به تلقائيًا. اضبط عنوان جسر مستضاف HTTPS في الإعدادات (سيُحمل في روابط OBS)، أو شغّل الجسر المحلي واضغط اتصال.';
  }
  if (language === 'fr') {
    return "Aucun pont configuré : localhost désigne votre propre appareil, le site public ne s'y connecte donc pas automatiquement. Définissez l'adresse HTTPS d'un pont hébergé dans les réglages (elle sera incluse dans les liens OBS), ou démarrez le pont local et cliquez Connecter.";
  }
  return 'Bridge not configured: set the bridge URL in settings (it is then carried in OBS links as bridge=…) or press Connect in the dashboard. A public page does not auto-connect to localhost.';
}

/**
 * Localize a snapshot detail for display. BRIDGE_OFFLINE and the
 * not-configured block always render as the concise localized message
 * above — never as a long English paragraph in the Arabic UI. Other
 * details (bridge-reported messages, socket reasons) pass through.
 */
export function localizeConnectionDetail(
  snap: Pick<ConnectionSnapshot, 'state' | 'detail' | 'bridgeUrl'>,
  language: string | null | undefined,
): string | null {
  if (snap.state === 'BRIDGE_OFFLINE') return bridgeOfflineMessage(language, snap.bridgeUrl);
  if (snap.detail?.startsWith('Bridge not configured:')) return bridgeNotConfiguredMessage(language);
  if (snap.detail?.startsWith('Bridge offline at ')) return bridgeOfflineMessage(language, snap.bridgeUrl);
  return snap.detail;
}

/** https page + http non-localhost bridge = mixed content the browser blocks. */
export function mixedContentWarning(
  pageProtocol: string | null | undefined,
  bridgeUrl: string,
  language?: string | null,
): string | null {
  if (pageProtocol !== 'https:') return null;
  try {
    const u = new URL(bridgeUrl);
    if (u.protocol === 'https:') return null;
    if (isLocalBridgeUrl(bridgeUrl)) {
      if (language === 'ar') {
        return 'تنبيه: صفحة HTTPS إلى جسر localhost قد يحجبها المتصفح أو OBS؛ الأفضل عنوان جسر مستضاف HTTPS.';
      }
      if (language === 'fr') {
        return "Attention : une page HTTPS vers un pont localhost peut être bloquée par le navigateur ou OBS ; préférez l'adresse HTTPS d'un pont hébergé.";
      }
      return 'HTTPS page → http://localhost bridge: allowed as potentially-trustworthy in some browsers, but Private Network Access / mixed-content policies may still block it in OBS or TikTok Studio. If events do not arrive, serve the overlay over http locally or put the bridge behind HTTPS.';
    }
    if (language === 'ar') return 'محتوى مختلط: صفحة HTTPS لا تتصل بجسر http؛ استخدم عنوان جسر HTTPS.';
    if (language === 'fr') return "Contenu mixte : une page HTTPS ne peut pas appeler un pont http ; utilisez une adresse de pont HTTPS.";
    return 'Mixed content: an HTTPS page cannot call an http:// bridge on a non-localhost host. Use an https:// bridge URL.';
  } catch {
    return null;
  }
}

const numOrNull = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const timeOrNull = (v: unknown): number | null => {
  const n = numOrNull(v);
  if (n !== null) return n > 0 ? n : null;
  if (typeof v === 'string' && v) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  return null;
};

export interface ConnectionStatusPayload {
  state?: unknown;
  username?: unknown;
  isLive?: unknown;
  connectedAt?: unknown;
  lastEventAt?: unknown;
  lastEventType?: unknown;
  eventsReceived?: unknown;
  eventsProcessed?: unknown;
  errors?: unknown;
  reconnectAttempts?: unknown;
  viewers?: unknown;
  totalLikes?: unknown;
  message?: unknown;
  error?: unknown;
  lastError?: unknown;
  nextReconnectAt?: unknown;
}

/** Map legacy bridge_status values onto contract states. */
export function legacyStatusToState(status: string): ConnectionState | null {
  switch (status.trim().toLowerCase()) {
    case 'connected': case 'live': return 'TIKTOK_CONNECTED';
    case 'connecting': return 'CONNECTING';
    case 'offline': case 'not_live': case 'notlive': return 'TIKTOK_OFFLINE';
    case 'idle': case 'disconnected': return 'DISCONNECTED';
    case 'reconnecting': return 'RECONNECTING';
    case 'error': return 'CONNECTION_ERROR';
    case 'auth_error': case 'auth': return 'AUTH_ERROR';
    case 'rate_limited': case 'rate_limit': return 'RATE_LIMITED';
    default: return null;
  }
}

function parseState(v: unknown): ConnectionState | null {
  if (typeof v !== 'string') return null;
  const up = v.trim().toUpperCase();
  if ((CONNECTION_STATES as string[]).includes(up)) return up as ConnectionState;
  return legacyStatusToState(v);
}

function parseErrors(v: unknown, now: number): ConnectionError[] {
  if (Array.isArray(v)) {
    return v
      .map((e): ConnectionError | null => {
        if (typeof e === 'string') return { message: e, at: now };
        if (e && typeof e === 'object') {
          const r = e as Record<string, unknown>;
          const message = typeof r.message === 'string' ? r.message : typeof r.error === 'string' ? r.error : '';
          if (!message) return null;
          return { message, at: timeOrNull(r.at ?? r.timestamp) ?? now, code: typeof r.code === 'string' ? r.code : undefined };
        }
        return null;
      })
      .filter((e): e is ConnectionError => e !== null)
      .slice(-10);
  }
  if (typeof v === 'string' && v) return [{ message: v, at: now }];
  return [];
}

export type ConnectionAction =
  | { type: 'connect_requested'; username: string; bridgeUrl: string; bridgeExplicit: boolean; now?: number }
  | { type: 'bridge_health_ok'; now?: number }
  | { type: 'bridge_health_failed'; message: string; now?: number }
  | { type: 'socket_connected'; now?: number }
  | { type: 'socket_disconnected'; message?: string; willReconnect?: boolean; now?: number }
  | { type: 'connection_status'; payload: ConnectionStatusPayload; now?: number }
  | { type: 'event_received'; eventType: string; simulated: boolean; processed: boolean; now?: number }
  | { type: 'disconnect_requested'; now?: number }
  | { type: 'reconnect_requested'; now?: number }
  | { type: 'blocked'; detail: string; now?: number }
  | { type: 'error'; message: string; code?: string; state?: ConnectionState; now?: number };

/**
 * State machine. Invariants:
 * - socket_connected alone ⇒ BRIDGE_CONNECTED, never "Connected".
 * - TIKTOK_CONNECTED only from a connection_status payload saying so.
 * - simulated events never move last-event fields or real counters.
 */
export function reduceConnection(prev: ConnectionSnapshot, action: ConnectionAction): ConnectionSnapshot {
  const now = action.now ?? Date.now();
  const s: ConnectionSnapshot = { ...prev, updatedAt: now };
  switch (action.type) {
    case 'connect_requested': {
      // Reconnecting to the same target while busy/connected is a no-op upstream;
      // here a fresh request always restarts from CONNECTING with clean counters
      // only when the username changed.
      const sameUser = cleanUsername(action.username) === prev.username;
      return {
        ...s,
        state: 'CONNECTING',
        username: cleanUsername(action.username),
        bridgeUrl: action.bridgeUrl,
        bridgeExplicit: action.bridgeExplicit,
        detail: null,
        ...(sameUser ? {} : {
          connectedAt: null, lastEventAt: null, lastEventType: null,
          eventsReceived: 0, eventsProcessed: 0, isLive: null,
          viewers: null, totalLikes: null,
        }),
      };
    }
    case 'bridge_health_ok':
      return { ...s, bridgeOnline: true, state: s.state === 'BRIDGE_OFFLINE' ? 'CONNECTING' : s.state };
    case 'bridge_health_failed':
      return {
        ...s, bridgeOnline: false, socketConnected: false, state: 'BRIDGE_OFFLINE',
        detail: action.message,
        errors: [...s.errors, { message: action.message, at: now }].slice(-10),
      };
    case 'socket_connected':
      return {
        ...s, bridgeOnline: true, socketConnected: true,
        // Bridge is up; TikTok is not proven yet.
        state: s.state === 'TIKTOK_CONNECTED' ? s.state : 'BRIDGE_CONNECTED',
        detail: null,
      };
    case 'socket_disconnected':
      return {
        ...s, socketConnected: false,
        state: action.willReconnect ? 'RECONNECTING' : 'BRIDGE_OFFLINE',
        bridgeOnline: action.willReconnect ? s.bridgeOnline : false,
        reconnectAttempts: action.willReconnect ? s.reconnectAttempts + 1 : s.reconnectAttempts,
        detail: action.message ?? s.detail,
      };
    case 'connection_status': {
      const p = action.payload ?? {};
      const state = parseState(p.state) ?? s.state;
      const errs = parseErrors(p.errors, now);
      const singleErr = typeof p.error === 'string' && p.error ? [{ message: p.error, at: now }] : [];
      // Bridge connection_status carries lastError {code,message,at}; the
      // legacy bridge_status repeats the same message — dedupe identical
      // messages inside a short window so the log shows it once.
      const le = p.lastError && typeof p.lastError === 'object'
        ? p.lastError as Record<string, unknown> : null;
      const lastErr = le && typeof le.message === 'string' && le.message
        ? [{ message: le.message, at: timeOrNull(le.at) ?? now,
             code: typeof le.code === 'string' ? le.code : undefined }]
        : [];
      const freshErrs = [...errs, ...singleErr, ...lastErr].filter((e) =>
        !s.errors.some((old) => old.message === e.message && Math.abs(old.at - e.at) < 5000));
      return {
        ...s,
        state,
        username: typeof p.username === 'string' && p.username ? cleanUsername(p.username) : s.username,
        bridgeOnline: state === 'BRIDGE_OFFLINE' ? false : true,
        isLive: typeof p.isLive === 'boolean' ? p.isLive : state === 'TIKTOK_CONNECTED' ? true : state === 'TIKTOK_OFFLINE' ? false : s.isLive,
        connectedAt: timeOrNull(p.connectedAt) ?? (state === 'TIKTOK_CONNECTED' ? s.connectedAt ?? now : s.connectedAt),
        lastEventAt: timeOrNull(p.lastEventAt) ?? s.lastEventAt,
        lastEventType: typeof p.lastEventType === 'string' && p.lastEventType ? p.lastEventType : s.lastEventType,
        eventsReceived: numOrNull(p.eventsReceived) ?? s.eventsReceived,
        eventsProcessed: numOrNull(p.eventsProcessed) ?? s.eventsProcessed,
        reconnectAttempts: numOrNull(p.reconnectAttempts) ?? s.reconnectAttempts,
        viewers: numOrNull(p.viewers) ?? s.viewers,
        totalLikes: numOrNull(p.totalLikes) ?? s.totalLikes,
        errors: freshErrs.length ? [...s.errors, ...freshErrs].slice(-10) : s.errors,
        detail: typeof p.message === 'string' && p.message ? p.message
          : lastErr.length && state !== 'TIKTOK_CONNECTED' ? lastErr[0].message
          : state === 'TIKTOK_CONNECTED' ? null : s.detail,
      };
    }
    case 'event_received': {
      if (action.simulated) return { ...s, simulatedEvents: s.simulatedEvents + 1 };
      return {
        ...s,
        eventsReceived: s.eventsReceived + 1,
        eventsProcessed: s.eventsProcessed + (action.processed ? 1 : 0),
        lastEventAt: action.processed ? now : s.lastEventAt,
        lastEventType: action.processed ? action.eventType : s.lastEventType,
      };
    }
    case 'disconnect_requested':
      return {
        ...s, state: 'DISCONNECTED', socketConnected: false, isLive: null,
        connectedAt: null, detail: null,
      };
    case 'reconnect_requested':
      return { ...s, state: 'RECONNECTING', reconnectAttempts: s.reconnectAttempts + 1, detail: null };
    case 'blocked':
      return { ...s, state: 'DISCONNECTED', detail: action.detail };
    case 'error':
      return {
        ...s,
        state: action.state ?? 'CONNECTION_ERROR',
        detail: action.message,
        errors: [...s.errors, { message: action.message, at: now, code: action.code }].slice(-10),
      };
    default:
      return s;
  }
}

/** Split a mixed event list; simulated events never feed real aggregates. */
export function separateEvents(events: StreamEvent[]): { real: StreamEvent[]; simulated: StreamEvent[] } {
  const real: StreamEvent[] = [];
  const simulated: StreamEvent[] = [];
  for (const ev of events) (ev.simulated ? simulated : real).push(ev);
  return { real, simulated };
}

export interface RealSessionStats {
  events: number;
  likes: number | null;
  followers: number | null;
  viewers: number | null;
  giftCoins: number;
  giftCount: number;
  follows: number;
  comments: number;
  shares: number;
  joins: number;
  supporters: LeaderboardEntry[];
  likers: LeaderboardEntry[];
  sharers: Array<{ name: string; username: string; shares: number }>;
  lastEventAt: number | null;
  lastEventType: string | null;
}

/**
 * Aggregate REAL events only (simulated input is filtered out here as a
 * second line of defence). Unknown totals stay null ⇒ UI shows
 * "Not Available" instead of inventing a number.
 */
export function aggregateRealStats(events: StreamEvent[], now = Date.now()): RealSessionStats {
  const { real } = separateEvents(events);
  let likeSum = 0;
  let sawLike = false;
  let totalLikes: number | null = null;
  let followers: number | null = null;
  let viewers: number | null = null;
  let giftCoins = 0;
  let giftCount = 0;
  let follows = 0;
  let comments = 0;
  let shares = 0;
  let joins = 0;
  let lastEventAt: number | null = null;
  let lastEventType: string | null = null;
  for (const ev of real) {
    if (lastEventAt === null || ev.timestamp >= lastEventAt) {
      lastEventAt = ev.timestamp;
      lastEventType = ev.type;
    }
    if (typeof ev.totalLikeCount === 'number') totalLikes = Math.max(totalLikes ?? 0, ev.totalLikeCount);
    if (typeof ev.followerCount === 'number') followers = ev.followerCount;
    if (typeof ev.viewerCount === 'number') viewers = ev.viewerCount;
    switch (ev.type) {
      case 'like':
        sawLike = true;
        likeSum += Math.max(0, ev.likeCount ?? ev.amount ?? 1);
        break;
      case 'gift':
      case 'superchat':
        giftCount += ev.gift?.count ?? 1;
        giftCoins += ev.amount ?? (ev.gift?.coins ?? 0) * (ev.gift?.count ?? 1);
        break;
      case 'follow': follows += 1; break;
      case 'chat': comments += 1; break;
      case 'share': shares += 1; break;
      case 'join': joins += 1; break;
      default: break;
    }
  }
  return {
    events: real.length,
    likes: totalLikes ?? (sawLike ? likeSum : null),
    followers,
    viewers,
    giftCoins,
    giftCount,
    follows,
    comments,
    shares,
    joins,
    supporters: aggregateLeaderboard(real, 'all', 'giftValue', now, 10),
    likers: aggregateLeaderboard(real, 'all', 'likeCount', now, 10),
    sharers: (() => {
      const map = new Map<string, { name: string; username: string; shares: number }>();
      for (const ev of real) {
        if (ev.type !== 'share') continue;
        const key = `${ev.platform}:${ev.user.userId}`;
        const prev = map.get(key) ?? { name: ev.user.displayName, username: ev.user.username, shares: 0 };
        prev.shares += 1;
        map.set(key, prev);
      }
      return [...map.values()].sort((a, b) => b.shares - a.shares).slice(0, 10);
    })(),
    lastEventAt,
    lastEventType,
  };
}
