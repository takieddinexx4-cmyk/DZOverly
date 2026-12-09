import type { LibraryWidgetSettings } from '../widget-library/types';
import { WIDGET_REGISTRY } from '../widget-library/registry';
import {
  cleanUsername,
  mixedContentWarning,
  normalizeBridgeUrl,
  validateUsername,
} from '../connection/connectionCore';

/**
 * Central OBS / TikTok Studio URL builder — the ONLY place overlay links
 * are constructed. Every link is a standalone HashRouter URL (works on
 * static hosting, survives reload, needs no dashboard):
 *   <origin><path>#/widgets/lib/<dz-id>?uid=…&user=…&<settings>[&bridge=…]
 *   <origin><path>#/widgets/<classic-type>?uid=…&user=…[&bridge=…]
 *   <origin><path>#/scene?id=…&uid=…&user=…[&bridge=…]
 * `bridge=` is carried ONLY when a bridge URL was configured explicitly
 * (settings / env / caller) — never silently defaulted to localhost.
 */

export type ObsParams = Record<string, string | number | undefined | null>;

export interface ObsLinkOptions {
  /** Explicit bridge URL; null/undefined = use configured one, if any. */
  bridgeUrl?: string | null;
  /** Override site base (tests / custom domain). */
  baseUrl?: string;
}

const RESERVED = new Set(['uid', 'user', 'bridge']);

/** Classic (pre-library) widget route types that ObsWidgetView renders. */
export const CLASSIC_WIDGET_TYPES = [
  'like', 'like-combo', 'follow', 'gift', 'gift-spotlight', 'share',
  'total-followers', 'goal-heart', 'goal-follow', 'goal-likes',
  'top-3', 'top-likes', 'top-gifters', 'top-combined', 'fireworks',
  'coin-jar', 'heart-fountain', 'screen', 'comments', 'social',
  'support-link', 'music', 'timer', 'wheel', 'tts',
] as const;

export const LIBRARY_WIDGET_IDS: string[] = WIDGET_REGISTRY.map((w) => w.id);

/** Friendly link kinds → route. Covers ranking/likes/gifts/… aliases. */
export const OBS_LINK_KINDS: Record<string, { path: string; label: string }> = {
  overlay: { path: '/widgets/lib/dz01-ice-dragon-follow', label: 'Follow overlay (DZ-01)' },
  scene: { path: '/scene', label: 'Scene' },
  ranking: { path: '/widgets/lib/dz06-live-ranking-bars', label: 'Live ranking (DZ-06)' },
  supporters: { path: '/widgets/lib/dz05-diamond-podium-top-supporters', label: 'Top supporters (DZ-05)' },
  likes: { path: '/widgets/lib/dz17-like-alert', label: 'Like alert (DZ-17)' },
  'likes-goal': { path: '/widgets/lib/dz08-heart-me-goal', label: 'Heart Me / likes goal (DZ-08)' },
  gifts: { path: '/widgets/lib/dz02-royal-gold-gift', label: 'Gift alert (DZ-02)' },
  'gift-goal': { path: '/widgets/lib/dz07-gift-goal', label: 'Gift goal (DZ-07)' },
  followers: { path: '/widgets/lib/dz09-total-followers', label: 'Followers counter (DZ-09)' },
  comments: { path: '/widgets/lib/dz12-comment-highlight', label: 'Comment highlight (DZ-12)' },
  goals: { path: '/widgets/lib/dz07-gift-goal', label: 'Goals (DZ-07)' },
  welcome: { path: '/widgets/lib/dz03-fantasy-castle-welcome', label: 'Welcome (DZ-03)' },
  vip: { path: '/widgets/lib/dz04-royal-throne-vip', label: 'VIP (DZ-04)' },
  social: { path: '/widgets/lib/dz10-social-accounts-card', label: 'Social card (DZ-10)' },
  timer: { path: '/widgets/lib/dz11-live-timer', label: 'Live timer (DZ-11)' },
  gaming: { path: '/widgets/lib/dz13-gaming-hud', label: 'Gaming HUD (DZ-13)' },
  join: { path: '/widgets/lib/dz14-phoenix-join', label: 'Join alert (DZ-14)' },
  member: { path: '/widgets/lib/dz15-royal-gold-member', label: 'Member alert (DZ-15)' },
  'follower-alert': { path: '/widgets/lib/dz16-pink-love-follower', label: 'Follower alert (DZ-16)' },
};

let configuredBridgeUrl: string | null = null;

/** Called by the app when the user configures a bridge in settings. */
export function setExplicitBridgeUrlForLinks(url: string | null | undefined): void {
  configuredBridgeUrl = normalizeBridgeUrl(url);
}

export function getExplicitBridgeUrlForLinks(): string | null {
  return configuredBridgeUrl;
}

function siteBase(override?: string): string {
  if (override) return override.replace(/#.*$/, '');
  return typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://dzoverly.online/';
}

export function buildObsUrl(opts: {
  /** Hash route without '#', e.g. '/widgets/like' or '/scene'. */
  path: string;
  uid: string;
  username?: string;
  params?: ObsParams;
} & ObsLinkOptions): string {
  const params = new URLSearchParams();
  if (opts.uid) params.set('uid', opts.uid);
  const user = cleanUsername(opts.username);
  if (user) params.set('user', user);
  if (opts.params) {
    for (const [k, v] of Object.entries(opts.params)) {
      if (v === undefined || v === null || RESERVED.has(k)) continue;
      params.set(k, String(v));
    }
  }
  const bridge = opts.bridgeUrl === undefined
    ? configuredBridgeUrl
    : normalizeBridgeUrl(opts.bridgeUrl);
  if (bridge) params.set('bridge', bridge);
  const path = opts.path.startsWith('/') ? opts.path : `/${opts.path}`;
  return `${siteBase(opts.baseUrl)}#${path}?${params.toString()}`;
}

/** Classic widget link: #/widgets/<type>?uid=…&user=… */
export function buildObsWidgetUrl(
  widgetType: string,
  uid: string,
  tiktokUsername: string,
  extraParams?: ObsParams,
  opts?: ObsLinkOptions,
): string {
  return buildObsUrl({
    path: `/widgets/${widgetType}`,
    uid,
    username: tiktokUsername,
    params: extraParams,
    ...opts,
  });
}

/** Scene link: #/scene?id=…&uid=…&user=… */
export function buildObsSceneUrl(
  sceneId: string,
  uid: string,
  tiktokUsername: string,
  opts?: ObsLinkOptions & { params?: ObsParams },
): string {
  return buildObsUrl({
    path: '/scene',
    uid,
    username: tiktokUsername,
    params: { id: sceneId, ...(opts?.params ?? {}) },
    bridgeUrl: opts?.bridgeUrl,
    baseUrl: opts?.baseUrl,
  });
}

/** Friendly-kind link (ranking/likes/gifts/followers/supporters/…). */
export function buildObsKindUrl(
  kind: string,
  uid: string,
  tiktokUsername: string,
  extraParams?: ObsParams,
  opts?: ObsLinkOptions,
): string {
  const def = OBS_LINK_KINDS[kind];
  if (!def) throw new Error(`Unknown OBS link kind: ${kind}`);
  return buildObsUrl({
    path: def.path,
    uid,
    username: tiktokUsername,
    params: extraParams,
    ...opts,
  });
}


/**
 * Library-widget settings that travel in the OBS URL (so they apply in a
 * separate OBS/TikTok Studio browser profile without localStorage).
 * Shared by the library copy button and the Studio — identical links.
 */
export function librarySettingsParams(
  widgetId: string,
  s: LibraryWidgetSettings,
): ObsParams {
  const params: ObsParams = {
    fs: s.fontSize,
    tx: s.textOffsetXPct,
    ty: s.textOffsetYPct,
    ta: s.textAlign,
    metric: s.leaderboardMetric ?? 'giftValue',
    value: s.value,
    target: s.target,
  };
  switch (widgetId) {
    case 'dz10-social-accounts-card':
      params.name = s.title;
      params.follow = s.subtitle;
      params.handle = s.username;
      params.socials = s.socialAccounts || '';
      break;
    case 'dz11-live-timer':
      params.badge = s.title;
      params.label = s.subtitle;
      break;
    case 'dz12-comment-highlight':
      params.label = s.title;
      params.waiting = s.subtitle;
      break;
    case 'dz13-gaming-hud':
      params.name = s.title;
      params.handle = s.username;
      params.game = s.gameTitle || '';
      params.status = s.streamStatus || '';
      break;
    case 'dz14-phoenix-join':
      params.join = s.subtitle;
      break;
    case 'dz15-royal-gold-member':
      params.member = s.title;
      params.thanks = s.subtitle;
      break;
    case 'dz16-pink-love-follower':
      params.follow = s.subtitle;
      break;
    case 'dz17-like-alert':
      params.like = s.subtitle;
      break;
  }
  return params;
}


/** DZ library link: #/widgets/lib/<id>?uid=…&user=…&<settings> */
export function buildObsLibraryUrl(
  widgetId: string,
  uid: string,
  tiktokUsername: string,
  settings: LibraryWidgetSettings,
  opts?: ObsLinkOptions,
): string {
  return buildObsUrl({
    path: `/widgets/lib/${widgetId}`,
    uid,
    username: tiktokUsername,
    params: librarySettingsParams(widgetId, settings),
    ...opts,
  });
}

export interface ParsedObsUrl {
  url: string;
  base: string;
  route: string;
  kind: 'library' | 'classic' | 'scene' | 'unknown';
  widgetId: string | null;
  uid: string | null;
  username: string | null;
  bridgeUrl: string | null;
  params: Record<string, string>;
}

export function parseObsUrl(url: string): ParsedObsUrl | null {
  if (!url || typeof url !== 'string') return null;
  const hashIdx = url.indexOf('#');
  if (hashIdx < 0) return null;
  const base = url.slice(0, hashIdx);
  const hash = url.slice(hashIdx + 1);
  const qIdx = hash.indexOf('?');
  const route = qIdx >= 0 ? hash.slice(0, qIdx) : hash;
  const params = Object.fromEntries(new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx + 1) : ''));
  let kind: ParsedObsUrl['kind'] = 'unknown';
  let widgetId: string | null = null;
  const lib = route.match(/^\/widgets\/lib\/([^/]+)$/);
  const classic = route.match(/^\/widgets\/([^/]+)$/);
  if (lib) { kind = 'library'; widgetId = decodeURIComponent(lib[1]); }
  else if (classic) { kind = 'classic'; widgetId = decodeURIComponent(classic[1]); }
  else if (route === '/scene') { kind = 'scene'; widgetId = params.id ?? null; }
  return {
    url,
    base,
    route,
    kind,
    widgetId,
    uid: params.uid ?? null,
    username: params.user ? cleanUsername(params.user) : null,
    bridgeUrl: normalizeBridgeUrl(params.bridge),
    params,
  };
}

export interface ObsUrlValidation {
  ok: boolean;
  errors: string[];
  warnings: string[];
  parsed: ParsedObsUrl | null;
}

/** Validate a link: route exists, uid/username present & sane, bridge sane. */
export function validateObsUrl(
  url: string,
  opts: { requireUsername?: boolean; requireUid?: boolean; pageProtocol?: string; language?: string } = {},
): ObsUrlValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = parseObsUrl(url);
  if (!parsed) {
    return { ok: false, errors: ['Not a DZOverlay hash link (missing #/route).'], warnings, parsed: null };
  }
  try {
    const u = new URL(parsed.base || url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') errors.push(`Unsupported protocol: ${u.protocol}`);
  } catch {
    errors.push('Link base is not a valid URL.');
  }
  if (parsed.kind === 'unknown') errors.push(`Unknown route: ${parsed.route}`);
  if (parsed.kind === 'library' && parsed.widgetId && !LIBRARY_WIDGET_IDS.includes(parsed.widgetId)) {
    errors.push(`Unknown library widget: ${parsed.widgetId} (expected DZ-01…DZ-17).`);
  }
  if (parsed.kind === 'classic' && parsed.widgetId && !(CLASSIC_WIDGET_TYPES as readonly string[]).includes(parsed.widgetId)) {
    errors.push(`Unknown classic widget type: ${parsed.widgetId}.`);
  }
  if (parsed.kind === 'scene' && !parsed.params.id) warnings.push('Scene link has no id — the default scene will load.');
  if ((opts.requireUid ?? true) && !parsed.uid) errors.push('Missing uid parameter.');
  if (!parsed.username) {
    if (opts.requireUsername) errors.push('Missing user (TikTok username) — no live events will arrive.');
    else warnings.push('No TikTok username in link — no live events will arrive.');
  } else {
    const v = validateUsername(parsed.username);
    if (!v.ok) errors.push(`Invalid TikTok username in link (${v.error}).`);
  }
  if (parsed.params.bridge && !parsed.bridgeUrl) errors.push('Invalid bridge URL in link.');
  if (!parsed.bridgeUrl) {
    warnings.push(
      opts.language === 'ar'
        ? 'لا bridge= في الرابط: لن يتصل تلقائيًا بـ localhost من موقع عام. اضبط عنوان جسر مستضاف HTTPS في الإعدادات ثم انسخ الرابط مجددًا.'
        : opts.language === 'fr'
          ? "Aucun bridge= dans le lien : pas de connexion automatique à localhost depuis un site public. Définissez l'adresse HTTPS d'un pont hébergé dans les réglages puis recopiez le lien."
          : 'No bridge= in link: on a public origin the overlay will not auto-connect to localhost. Configure the bridge in settings and re-copy the link.',
    );
  } else {
    const mixed = mixedContentWarning(opts.pageProtocol ?? (typeof window !== 'undefined' ? window.location.protocol : undefined), parsed.bridgeUrl, opts.language);
    if (mixed) warnings.push(mixed);
  }
  return { ok: errors.length === 0, errors, warnings, parsed };
}

/** Route-only check (does this hash route exist in the app?). */
export function checkObsRoute(url: string): { ok: boolean; route: string | null; error?: string } {
  const v = validateObsUrl(url, { requireUsername: false, requireUid: false });
  const routeErrors = v.errors.filter((e) => e.startsWith('Unknown') || e.startsWith('Not a'));
  return { ok: routeErrors.length === 0, route: v.parsed?.route ?? null, error: routeErrors[0] };
}

export interface ObsUrlTestResult extends ObsUrlValidation {
  bridgeChecked: boolean;
  bridgeOk: boolean | null;
  bridgeDetail: string | null;
}

/**
 * Test a link: validate it, and when it carries a bridge URL, probe
 * GET {bridge}/health. This proves reachability only — never that
 * TikTok is connected or live.
 */
export async function testObsUrl(url: string, timeoutMs = 3500, language?: string): Promise<ObsUrlTestResult> {
  const validation = validateObsUrl(url, { language });
  const bridgeUrl = validation.parsed?.bridgeUrl ?? null;
  if (!bridgeUrl) {
    return {
      ...validation, bridgeChecked: false, bridgeOk: null,
      bridgeDetail: language === 'ar'
        ? 'لا bridge= في الرابط لفحصه.'
        : language === 'fr' ? 'Aucun bridge= à tester.' : 'No bridge= in link to probe.',
    };
  }
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(`${bridgeUrl}/health`, { signal: ctrl?.signal });
    return {
      ...validation,
      bridgeChecked: true,
      bridgeOk: res.ok,
      bridgeDetail: `GET ${bridgeUrl}/health → HTTP ${res.status}`,
    };
  } catch (e) {
    return {
      ...validation,
      bridgeChecked: true,
      bridgeOk: false,
      bridgeDetail: language === 'ar'
        ? `فشل GET ${bridgeUrl}/health: ${e instanceof Error ? e.message : String(e)}`
        : language === 'fr'
          ? `Échec GET ${bridgeUrl}/health : ${e instanceof Error ? e.message : String(e)}`
          : `GET ${bridgeUrl}/health failed: ${e instanceof Error ? e.message : String(e)}`,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Copy with clipboard API + textarea fallback. Returns success honestly. */
export async function copyObsUrl(url: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return { ok: true };
    }
    throw new Error('clipboard_unavailable');
  } catch {
    try {
      if (typeof document === 'undefined') return { ok: false, error: 'clipboard_unavailable' };
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? { ok: true } : { ok: false, error: 'copy_rejected' };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
}

/** Open the standalone overlay preview in a new tab. */
export function openObsPreview(url: string): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  return win !== null;
}

export function obsLinkMissingUsername(url: string): boolean {
  return !parseObsUrl(url)?.username;
}

/** Shared warning shown wherever a link is copied without a username. */
export function missingUsernameWarning(language: string): string {
  return language === 'ar'
    ? '⚠️ نُسخ الرابط. اضبط اسم مستخدم TikTok لتصل الأحداث الحية.'
    : language === 'fr'
      ? '⚠️ Lien copié. Définissez votre nom TikTok pour les événements en direct.'
      : '⚠️ Copied. Set your TikTok username for live events.';
}
