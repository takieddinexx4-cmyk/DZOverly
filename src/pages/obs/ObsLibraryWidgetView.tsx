import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { WIDGET_REGISTRY, getResolvedWidgetSettings } from '../../widget-library/registry';
import { WidgetRenderer } from '../../widget-library/renderers/WidgetRenderer';
import { SimEventState } from '../../widget-library/types';
import { useAppStore } from '../../store/useAppStore';
import { useLiveBridge, type LiveBridgeStatus } from '../../hooks/useLiveBridge';
import { BroadcastEventPayload } from '../../utils/broadcast';
import { playAlertSound } from '../../utils/soundFx';
import { LeaderboardStore } from '../../engine/leaderboard';
import { localizeConnectionDetail } from '../../connection/connectionCore';

/**
 * OBS library widget: transparent, independent URL, driven by normalized
 * real events (real avatar + displayName). No sample/streamer substitution:
 * before the first event it shows a waiting state. Leaderboards aggregate
 * actual gift events received in this session (backend persistence is
 * separate — see docs/DEPLOYMENT.md).
 */
export const ObsLibraryWidgetView: React.FC = () => {
  const { widgetId } = useParams<{ widgetId: string }>();
  const [searchParams] = useSearchParams();
  const username = (searchParams.get('user') || '').replace(/^@+/, '');
  const librarySettings = useAppStore((s) => s.librarySettings);
  const language = useAppStore((s) => s.language);
  const found = WIDGET_REGISTRY.find((w) => w.id === widgetId);
  // Old purged ids must not silently render a different widget.
  const widget = found ?? WIDGET_REGISTRY[0];
  const baseSettings = getResolvedWidgetSettings(widget, librarySettings[widget.id]);
  // Text controls travel in the OBS URL (fs/tx/ty/ta) so they apply even in
  // a separate OBS browser profile without this browser's localStorage.
  const numParam = (key: string, lo: number, hi: number) => {
    const v = Number(searchParams.get(key));
    return searchParams.has(key) && Number.isFinite(v)
      ? Math.max(lo, Math.min(hi, v))
      : undefined;
  };
  const alignParam = searchParams.get('ta');
  const metricParam = searchParams.get('metric');
  const settings = {
    ...baseSettings,
    ...(numParam('fs', 9, 21) !== undefined ? { fontSize: numParam('fs', 9, 21) } : {}),
    ...(numParam('tx', -12, 12) !== undefined
      ? { textOffsetXPct: numParam('tx', -12, 12) }
      : {}),
    ...(numParam('ty', -18, 18) !== undefined
      ? { textOffsetYPct: numParam('ty', -18, 18) }
      : {}),
    ...(alignParam === 'center' || alignParam === 'start' || alignParam === 'end'
      ? { textAlign: alignParam as 'center' | 'start' | 'end' }
      : {}),
    ...(metricParam === 'likeCount' || metricParam === 'giftValue'
      ? { leaderboardMetric: metricParam as 'giftValue' | 'likeCount' }
      : {}),
    // Goal starting coins / target travel in the OBS URL (DZ-07).
    ...(numParam('value', 0, 100_000_000) !== undefined
      ? { value: numParam('value', 0, 100_000_000) }
      : {}),
    ...(numParam('target', 1, 100_000_000) !== undefined
      ? { target: numParam('target', 1, 100_000_000) }
      : {}),
    // DZ-10 configured social accounts travel in the OBS URL so they
    // apply in a separate OBS browser profile. ?user= is the streamer's
    // own TikTok handle (single-account fallback).
    // DZ-11 LIVE badge text / timer label travel in the OBS URL;
    // the start offset already travels as value= (seconds).
    ...(widget.id === 'dz11-live-timer'
      ? {
          ...(searchParams.has('badge') ? { title: searchParams.get('badge') || '' } : {}),
          ...(searchParams.has('label') ? { subtitle: searchParams.get('label') || '' } : {}),
        }
      : {}),
    // DZ-12 comment label / waiting text travel in the OBS URL.
    ...(widget.id === 'dz12-comment-highlight'
      ? {
          ...(searchParams.has('label') ? { title: searchParams.get('label') || '' } : {}),
          ...(searchParams.has('waiting') ? { subtitle: searchParams.get('waiting') || '' } : {}),
        }
      : {}),
    // DZ-15 member label / thanks message travel in the OBS URL.
    ...(widget.id === 'dz15-royal-gold-member'
      ? {
          ...(searchParams.has('member') ? { title: searchParams.get('member') || '' } : {}),
          ...(searchParams.has('thanks') ? { subtitle: searchParams.get('thanks') || '' } : {}),
        }
      : {}),
    // DZ-17 like message travels in the OBS URL.
    ...(widget.id === 'dz17-like-alert'
      ? { ...(searchParams.has('like') ? { subtitle: searchParams.get('like') || '' } : {}) }
      : {}),
    // DZ-16 follow message travels in the OBS URL.
    ...(widget.id === 'dz16-pink-love-follower'
      ? { ...(searchParams.has('follow') ? { subtitle: searchParams.get('follow') || '' } : {}) }
      : {}),
    // DZ-14 join message travels in the OBS URL.
    ...(widget.id === 'dz14-phoenix-join'
      ? { ...(searchParams.has('join') ? { subtitle: searchParams.get('join') || '' } : {}) }
      : {}),
    // DZ-13 configured streamer name/handle/game/status travel in the
    // OBS URL; ?user= is the streamer's own TikTok handle fallback.
    ...(widget.id === 'dz13-gaming-hud'
      ? {
          ...(searchParams.has('name') ? { title: searchParams.get('name') || '' } : {}),
          ...(searchParams.has('handle')
            ? { username: searchParams.get('handle') || '' }
            : username ? { username: `@${username.replace(/^@/, '')}` } : {}),
          ...(searchParams.has('game') ? { gameTitle: searchParams.get('game') || '' } : {}),
          ...(searchParams.has('status') ? { streamStatus: searchParams.get('status') || '' } : {}),
        }
      : {}),
    ...(widget.id === 'dz10-social-accounts-card'
      ? {
          ...(searchParams.has('name') ? { title: searchParams.get('name') || '' } : {}),
          ...(searchParams.has('follow') ? { subtitle: searchParams.get('follow') || '' } : {}),
          ...(searchParams.has('handle')
            ? { username: searchParams.get('handle') || '' }
            : username ? { username: `@${username.replace(/^@/, '')}` } : {}),
          ...(searchParams.has('socials') ? { socialAccounts: searchParams.get('socials') || '' } : {}),
        }
      : {}),
  };
  const boardRef = useRef(new LeaderboardStore());
  const hideTimer = useRef<number | undefined>(undefined);
  const [visible, setVisible] = useState(widget.category !== 'alerts');
  const [sim, setSim] = useState<SimEventState>({
    pulseKey: 1, lastUser: '', lastMessage: '', valueDelta: 0,
    teamADelta: 0, teamBDelta: 0, paused: false, live: true, leaders: [],
    giftTotal: 0, likeTotal: 0, followTotal: 0,
  });

  useEffect(() => {
    document.documentElement.classList.add('obs-transparent');
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.documentElement.classList.remove('obs-transparent');
      document.body.style.background = '';
      document.documentElement.style.background = '';
      window.clearTimeout(hideTimer.current);
    };
  }, []);

  const onLiveEvent = useCallback(
    (ev: BroadcastEventPayload) => {
      if (ev.widgetId && ev.widgetId !== widget.id) return;
      const se = ev.streamEvent;
      // DZ-14 is a join alert: only a real join/member event may show
      // its user as the joiner; other events never replace them.
      if (widget.id === 'dz14-phoenix-join') {
        const t = se?.type || ev.type;
        if (t !== 'join' && t !== 'member') return;
      }
      // DZ-15 is a member/subscriber alert: only a real subscribe/member
      // event may show its user as the royal member; other events never
      // replace them.
      if (widget.id === 'dz15-royal-gold-member') {
        const t = se?.type || ev.type;
        if (t !== 'subscribe' && t !== 'member') return;
      }
      // DZ-16 is a follower alert: only a real follow event may show
      // its user as the new follower; other events never replace them.
      if (widget.id === 'dz16-pink-love-follower') {
        const t = se?.type || ev.type;
        if (t !== 'follow') return;
      }
      // DZ-17 is a like alert: only a real like event may show its
      // sender; likes from one user are coalesced by the engine
      // EventManager (amount summed) before reaching here.
      if (widget.id === 'dz17-like-alert') {
        const t = se?.type || ev.type;
        if (t !== 'like') return;
      }
      // Simulated events never enter the real leaderboard aggregation.
      if (se && !se.simulated) boardRef.current.add(se);
      playAlertSound(settings.soundType, settings.soundEnabled);
      setVisible(true);
      window.clearTimeout(hideTimer.current);
      if (widget.category === 'alerts' && settings.displayDurationMs > 0) {
        hideTimer.current = window.setTimeout(() => setVisible(false), settings.displayDurationMs);
      }
      // DZ-07: only gift events with a real coin value feed the goal.
      const giftCoins = ev.giftCoins ?? se?.amount
        ?? (se?.gift?.coins !== undefined ? se.gift.coins * (se.gift.count ?? 1) : undefined);
      const isGift = (se?.type || ev.type) === 'gift';
      // DZ-08: real like amount + 1 per subscription/member fills the
      // heart; gifts/follows never do. Contributors rank by likeCount.
      const evType = se?.type || ev.type;
      const likeDelta = evType === 'like'
        ? Math.max(0, se?.amount ?? ev.amount ?? 1)
        : evType === 'subscribe' || evType === 'member' ? 1 : 0;
      const metric = widget.id === 'dz08-heart-me-goal'
        ? 'likeCount' : (settings.leaderboardMetric ?? 'giftValue');
      // DZ-09: real new follows increment the session count; an
      // authoritative followerCount already includes them, so it
      // resets the session count to avoid double-counting.
      const realFollowerCount = se?.followerCount ?? ev.followerCount;
      // DZ-12: only a real chat event replaces the highlighted
      // comment (author's real avatar/name/message); every other
      // event type leaves it untouched.
      const chatText = evType === 'chat' ? (se?.message || ev.message || '') : '';
      setSim((prev) => ({
        ...prev,
        comment: chatText
          ? {
              id: se?.id || `${Date.now()}`,
              displayName: se?.user.displayName || ev.displayName || ev.nickname
                || (se?.user.username || ev.username || '').replace(/^@/, ''),
              username: (se?.user.username || ev.username || '').replace(/^@/, ''),
              avatarUrl: se?.user.avatarUrl || ev.avatarUrl,
              userId: se?.user.userId || ev.userId,
              text: chatText,
              simulated: se?.simulated ?? ev.simulated,
            }
          : prev.comment,
        giftTotal: (prev.giftTotal ?? 0) + (isGift && giftCoins ? giftCoins : 0),
        likeTotal: (prev.likeTotal ?? 0) + likeDelta,
        likeCount: evType === 'like'
          ? (se?.amount ?? ev.amount ?? prev.likeCount)
          : prev.likeCount,
        followTotal: realFollowerCount !== undefined
          ? 0
          : (prev.followTotal ?? 0) + (evType === 'follow' ? 1 : 0),
        pulseKey: prev.pulseKey + 1,
        lastUser: se?.user.username ? `@${se.user.username}` : ev.username || prev.lastUser,
        displayName: se?.user.displayName || ev.displayName || ev.nickname || prev.displayName,
        avatarUrl: se?.user.avatarUrl || ev.avatarUrl,
        userId: se?.user.userId || ev.userId,
        simulated: se?.simulated ?? ev.simulated,
        followerCount: realFollowerCount ?? prev.followerCount,
        giftName: se?.gift?.name || ev.giftName,
        giftCount: se?.gift?.count ?? ev.giftCount,
        giftCoins,
        giftImageUrl: se?.gift?.imageUrl || ev.giftImageUrl,
        eventType: se?.type || ev.type,
        lastMessage:
          ev.message ||
          (ev.giftName ? `Sent ${ev.giftName}${se?.gift?.count ? ` ×${se.gift.count}` : ''}` : prev.lastMessage),
        valueDelta: prev.valueDelta + (ev.amount || 1),
        teamADelta: prev.teamADelta + (ev.type === 'gift' ? ev.amount || 10 : 0),
        leaders: boardRef.current.snapshot('all', metric, 5).map((e) => ({
          name: e.user.displayName, avatarUrl: e.user.avatarUrl, userId: e.user.userId,
          pts: metric === 'likeCount' ? e.likeCount : e.giftValue,
        })),
      }));
    },
    [settings.soundEnabled, settings.soundType, settings.displayDurationMs, settings.leaderboardMetric, widget.id, widget.category],
  );

  const [bridgeStatus, setBridgeStatus] = useState<LiveBridgeStatus | null>(null);
  const [hasRealEvent, setHasRealEvent] = useState(false);
  useLiveBridge(username, (ev) => {
    if (!ev.simulated) setHasRealEvent(true);
    onLiveEvent(ev);
  }, setBridgeStatus);

  return (
    <div className="relative w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center p-4 select-none">
      {!found ? (
        <div className="rounded-2xl border border-white/15 bg-black/70 px-4 py-3 text-center">
          <div className="text-xs font-bold text-zinc-200">قيد إعادة البناء في سلسلة DZ الجديدة</div>
          <div className="mt-0.5 text-[11px] text-zinc-400">Old design removed — being rebuilt in the DZ series.</div>
        </div>
      ) : (
        visible && <WidgetRenderer widget={widget} settings={settings} sim={sim} />
      )}
      {found && sim.simulated && (
        <span className="absolute top-2 end-2 px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
      )}
      {found && !hasRealEvent && bridgeStatus?.state !== 'TIKTOK_CONNECTED' && (
        <div className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none px-2">
          <span className="rounded-full border border-white/15 bg-black/70 px-3 py-1 text-[11px] text-zinc-300 text-center">
            {!username
              ? 'Waiting — no TikTok username in link (user=…)'
              : bridgeStatus && (bridgeStatus.state === 'BRIDGE_OFFLINE' || bridgeStatus.detail?.startsWith('Bridge not configured:'))
                ? localizeConnectionDetail(bridgeStatus.snapshot, language)
                : `Waiting for live events — ${bridgeStatus?.state ?? 'DISCONNECTED'}${bridgeStatus?.detail ? `: ${bridgeStatus.detail}` : ''}`}
          </span>
        </div>
      )}
    </div>
  );
};
