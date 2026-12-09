import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Crown, Heart, Music, Timer, UserPlus, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLiveBridge, type LiveBridgeStatus } from '../../hooks/useLiveBridge';
import { CLASSIC_WIDGET_TYPES } from '../../utils/obsUrl';
import { Avatar } from '../../engine/Avatar';
import { BroadcastEventPayload } from '../../utils/broadcast';
import { playAlertSound } from '../../utils/soundFx';
import { speakWithWebTTS } from '../../utils/ttsEngine';
import { useAppStore } from '../../store/useAppStore';
import { localizeConnectionDetail } from '../../connection/connectionCore';
import {
  LikeOverlayVisual,
  TotalFollowersVisual,
  CoinJarVisual,
} from '../../components/overlays/OverlayVisuals';

export const ObsWidgetView: React.FC<{ forcedType?: string }> = ({ forcedType }) => {
  const params = useParams<{ type: string }>();
  const [searchParams] = useSearchParams();
  const widgetType = forcedType || params.type || 'like';
  const username = (searchParams.get('user') || '').replace(/^@+/, '');
  const screenNum = searchParams.get('screen') || '1';
  const themeParam = searchParams.get('theme') || '';
  const dirParam = (searchParams.get('dir') as 'left' | 'right' | null) || null;
  const langParam = searchParams.get('lang') || 'ar-JO';
  const voiceParam = searchParams.get('voice') || 'default';
  const genderParam = (searchParams.get('gender') as 'male' | 'female') || 'male';
  const widgets = useAppStore((s) => s.widgets);
  const language = useAppStore((s) => s.language);

  const [lastEvent, setLastEvent] = useState<BroadcastEventPayload | null>(null);
  const [counter, setCounter] = useState(0);
  const [comments, setComments] = useState<Array<{ id: number; user: string; text: string }>>([]);
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('obs-transparent');
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.documentElement.classList.remove('obs-transparent');
      document.body.style.background = '';
      document.documentElement.style.background = '';
    };
  }, []);

  const handleEvent = useCallback(
    (ev: BroadcastEventPayload) => {
      setLastEvent(ev);
      if (ev.type === 'like') playAlertSound('like', true);
      if (ev.type === 'follow') playAlertSound('follow', true);
      if (ev.type === 'gift') playAlertSound('gift', true);
      if (ev.type === 'share') playAlertSound('share', true);

      if (ev.type === 'like' || ev.type === 'gift' || ev.type === 'follow' || ev.type === 'goal') {
        setCounter((c) => c + (ev.amount || 1));
      }
      if (ev.type === 'chat' && ev.message) {
        if (widgetType === 'tts') {
          speakWithWebTTS({
            text: ev.message,
            lang: langParam,
            gender: genderParam,
            personaId: voiceParam,
            speed: 1,
            pitch: 1,
            volume: 100,
            readAt: false,
            readEmojis: false,
            readNumbers: true,
          });
        }
        setComments((prev) => [
          ...prev.slice(-4),
          { id: Date.now(), user: ev.displayName || ev.nickname || ev.username || '@viewer', text: ev.message || '' },
        ]);
      }
      if (widgetType === 'timer' && ev.type === 'gift') {
        setSecondsLeft((s) => s + 60);
      }
    },
    [widgetType, langParam, genderParam, voiceParam]
  );

  const [bridgeStatus, setBridgeStatus] = useState<LiveBridgeStatus | null>(null);
  useLiveBridge(username, handleEvent, setBridgeStatus);

  useEffect(() => {
    if (widgetType !== 'timer') return;
    const id = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [widgetType]);

  // Fireworks canvas for OBS
  useEffect(() => {
    if (widgetType !== 'fireworks') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface P {
      x: number;
      y: number;
      vx: number;
      vy: number;
      a: number;
      c: string;
    }
    let pts: P[] = [];
    const spawn = () => {
      const cx = Math.random() * canvas.width;
      const cy = Math.random() * (canvas.height * 0.6);
      const cols = ['#FF1E2D', '#F5B700', '#9333EA', '#3B82F6', '#22C55E'];
      const c = cols[Math.floor(Math.random() * cols.length)];
      for (let i = 0; i < 36; i++) {
        const ang = (Math.PI * 2 * i) / 36;
        const spd = 2 + Math.random() * 3;
        pts.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, a: 1, c });
      }
    };
    if (lastEvent) spawn();
    let raf = 0;
    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pts = pts.filter((p) => p.a > 0.04);
      for (const p of pts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.a *= 0.96;
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [widgetType, lastEvent]);

  const actor = lastEvent?.displayName || lastEvent?.nickname || lastEvent?.username || 'Waiting for live event…';
  const actorUser = { platform: 'unknown' as const, userId: lastEvent?.userId || lastEvent?.username || 'waiting', username: (lastEvent?.username || '').replace(/^@/, ''), displayName: actor, avatarUrl: lastEvent?.avatarUrl };

  return (
    <div className="relative w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center p-4 select-none">
      {widgetType === 'like' && (
        <LikeOverlayVisual
          username={actor}
          label={widgets.like?.customLabel || 'أرسل إعجاب'}
          theme={((themeParam || widgets.like?.theme || 'butterfly') as 'butterfly' | 'hearts' | 'fiery-rose')}
          direction={dirParam || widgets.like?.direction || 'left'}
          fontFamily={widgets.like?.fontFamily || 'Cairo'}
          nameSize={widgets.like?.nameSize ?? 1.6}
          messageSize={widgets.like?.messageSize ?? 1.0}
          nameColor={widgets.like?.nameColor || '#c084fc'}
          messageColor={widgets.like?.messageColor || '#ffffff'}
          hueRotate={widgets.like?.hueRotate ?? 0}
          showAvatar={widgets.like?.showAvatar ?? true}
          pulseKey={lastEvent?.timestamp || 1}
        />
      )}

      {widgetType === 'like-combo' && (
        <motion.div
          key={counter}
          initial={{ scale: 0.75 }}
          animate={{ scale: 1 }}
          className="flex items-center gap-4 px-6 py-4 rounded-2xl bg-black/75 border-2 border-[#E50914] shadow-crimson"
        >
          <Heart className="w-10 h-10 text-[#FF1E2D] fill-current animate-pulse" />
          <div className="text-4xl font-black font-mono text-transparent bg-clip-text bg-gradient-to-r from-[#FF1E2D] via-[#F5B700] to-[#EC4899]">
            ×{counter}
          </div>
        </motion.div>
      )}

      {widgetType === 'follow' && (
        <motion.div
          key={lastEvent?.timestamp || 'follow'}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex items-center gap-5 px-6 py-4 rounded-2xl bg-black/70 border-2 border-purple-500/70 dz-neon-purple"
        >
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-purple-400 dz-spin-slow" />
            {lastEvent ? <Avatar user={actorUser} size={52} ringColor="#a855f7" /> : <UserPlus className="w-7 h-7 text-purple-300 relative z-10" />}
          </div>
          <div>
            <div className="text-xl font-extrabold text-purple-200">{actor}</div>
            <div className="text-sm text-purple-300">شكراً على المتابعة</div>
          </div>
        </motion.div>
      )}

      {widgetType === 'gift' && (
        <motion.div
          key={lastEvent?.timestamp || 'gift'}
          initial={{ scale: 0.72, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 18 }}
          className="relative overflow-hidden flex items-center gap-4 px-6 py-4 rounded-2xl border-2 border-[#F5B700] bg-gradient-to-r from-amber-950/90 via-black/90 to-yellow-950/85 shadow-gold"
        >
          <div className="pointer-events-none absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent dz-shimmer-sweep" />
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#F5B700] dz-spin-slow" />
            {lastEvent ? <Avatar user={actorUser} size={52} ringColor="#F5B700" /> : <span className="text-3xl">🦁</span>}
          </div>
          <div className="relative z-10">
            <div className="text-lg font-extrabold text-white" dir="ltr">
              {actor}
            </div>
            <div className="text-xs text-zinc-200">
              {lastEvent?.giftName ? `Sent ${lastEvent.giftName}` : 'Waiting for a gift…'}
            </div>
            <div className="text-sm font-mono font-black text-[#F5B700]">
              🪙 {(lastEvent?.giftCoins ?? lastEvent?.amount ?? 0).toLocaleString()}
            </div>
          </div>
        </motion.div>
      )}

      {widgetType === 'gift-spotlight' && (
        <motion.div
          key={lastEvent?.timestamp || 'mvp'}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative overflow-hidden flex items-center justify-between gap-6 px-6 py-4 rounded-2xl border-2 border-[#F5B700] bg-gradient-to-r from-[#1f1300]/95 via-black/90 to-[#290508]/95 shadow-gold min-w-[340px]"
        >
          <div className="pointer-events-none absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-[#F5B700]/25 to-transparent dz-shimmer-sweep" />
          <div className="flex items-center gap-3 relative z-10">
            <span className="text-3xl">👑</span>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-[#F5B700] font-black">
                MVP BIG SUPPORTER
              </div>
              <div className="text-lg font-extrabold text-white" dir="ltr">
                {actor}
              </div>
            </div>
          </div>
          <div className="text-end relative z-10 font-mono font-black text-[#F5B700] text-lg">
            {(lastEvent?.giftCoins ?? lastEvent?.amount ?? 0).toLocaleString()} 🪙
          </div>
        </motion.div>
      )}

      {widgetType === 'share' && (
        <motion.div
          key={lastEvent?.timestamp || 'share'}
          initial={{ x: -30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-black/80 border-2 border-cyan-400 shadow-[0_0_24px_rgba(6,182,212,0.65)]"
        >
          <Zap className="w-7 h-7 text-cyan-300" />
          <div>
            <div className="text-lg font-extrabold text-white" dir="ltr">
              {actor}
            </div>
            <div className="text-xs text-cyan-300">شارك البث مع أصدقائه 🚀</div>
          </div>
        </motion.div>
      )}

      {widgetType === 'total-followers' && (
        <TotalFollowersVisual
          theme={((themeParam || widgets['total-followers']?.theme || 'classic') as 'arc' | 'classic')}
          accentColor={widgets['total-followers']?.accentColor || '#E50914'}
          streamerName={`@${username}`}
          label={widgets['total-followers']?.customLabel || 'إجمالي المتابعين'}
          count={lastEvent?.followerCount ?? 0}
        />
      )}

      {(widgetType === 'goal-heart' || widgetType === 'goal-follow' || widgetType === 'goal-likes') && (
        <div className="px-6 py-4 rounded-2xl bg-black/70 border-2 border-[#E50914] shadow-crimson text-center min-w-[240px]">
          <div className="text-xs uppercase tracking-wider text-zinc-300 mb-1">{widgetType}</div>
          <div className="text-3xl font-extrabold font-mono text-white">
            {counter} {widgetType.startsWith('goal-') ? '/ 100' : ''}
          </div>
        </div>
      )}

      {(widgetType === 'top-3' || widgetType === 'top-likes' || widgetType === 'top-gifters' || widgetType === 'top-combined') && (
        <div className="relative overflow-hidden px-6 py-4 rounded-2xl bg-black/75 border-2 border-[#F5B700]/80 shadow-gold flex items-center gap-4">
          <div className="pointer-events-none absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent dz-shimmer-sweep" />
          <Crown className="w-8 h-8 text-[#F5B700] animate-bounce relative z-10" />
          <div className="relative z-10">
            <div className="text-xs text-zinc-300 uppercase">{widgetType}</div>
            <div className="text-xl font-extrabold text-white">
              #1 {actor} • <span className="text-[#F5B700] font-mono">{counter}</span>
            </div>
          </div>
        </div>
      )}

      {widgetType === 'fireworks' && (
        <canvas ref={canvasRef} width={800} height={450} className="w-full h-full" />
      )}

      {widgetType === 'coin-jar' && (
        <CoinJarVisual
          theme={((themeParam || widgets['coin-jar']?.theme || 'vase') as 'jar' | 'vase')}
          total={counter}
          showTotal={widgets['coin-jar']?.showTotal ?? true}
          fallingCoins={[]}
        />
      )}

      {widgetType === 'heart-fountain' && (
        <div className="px-6 py-4 rounded-2xl bg-black/70 border border-[#F5B700]/60 text-center shadow-gold">
          <div className="text-3xl mb-1">💖</div>
          <div className="text-2xl font-extrabold font-mono text-[#F5B700]">{counter}</div>
        </div>
      )}

      {widgetType === 'screen' && (
        <div className="px-6 py-4 rounded-2xl bg-black/75 border border-[#E50914] shadow-crimson text-center">
          <div className="text-[11px] font-mono text-[#FF1E2D]">OBS Screen {screenNum}</div>
          <div className="text-lg font-bold text-white mt-1">
            {lastEvent?.message || `Waiting for actions on Screen ${screenNum}...`}
          </div>
        </div>
      )}

      {widgetType === 'comments' && (
        <div className="w-full max-w-md space-y-2">
          {(comments.length > 0 ? comments : [{ id: 0, user: 'DZOverlay', text: 'في انتظار التعليقات الحقيقية…' }]).map(
            (c) => (
              <div
                key={c.id}
                className="px-4 py-2 rounded-xl bg-black/70 border border-[#1F1F26] text-sm"
              >
                <span className="font-mono font-bold text-[#FF1E2D] me-2" dir="ltr">
                  {c.user}:
                </span>
                <span className="text-white">{c.text}</span>
              </div>
            )
          )}
        </div>
      )}

      {(widgetType === 'social' || widgetType === 'support-link') && (
        <div
          className={`px-6 py-3 rounded-2xl bg-black/75 border border-[#E50914] text-2xl font-black text-[#FF1E2D] shadow-crimson ${
            widgetType === 'support-link' ? 'dz-flame-text' : ''
          }`}
        >
          {widgetType === 'social' ? `@${username}` : 'رابط الدعم في البايو'}
        </div>
      )}

      {widgetType === 'music' && (
        <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-black/75 border border-[#E50914]/60">
          <Music className="w-6 h-6 text-[#FF1E2D]" />
          <div className="text-sm font-bold text-white">Music — Not Available (no track source connected)</div>
        </div>
      )}

      {widgetType === 'timer' && (
        <div className="flex items-center gap-3 px-6 py-3 rounded-2xl bg-black/75 border border-[#E50914]">
          <Timer className="w-6 h-6 text-[#FF1E2D]" />
          <span className="text-3xl font-extrabold font-mono text-white" dir="ltr">
            {new Date(secondsLeft * 1000).toISOString().slice(11, 19)}
          </span>
        </div>
      )}

      {!(CLASSIC_WIDGET_TYPES as readonly string[]).includes(widgetType) && (
        <div className="rounded-2xl border border-white/15 bg-black/70 px-4 py-3 text-center">
          <div className="text-xs font-bold text-zinc-200">Unknown widget type: {widgetType}</div>
          <div className="mt-0.5 text-[11px] text-zinc-400">Check the OBS link route — waiting, nothing invented.</div>
        </div>
      )}

      {widgetType === 'wheel' && (
        <div className="w-28 h-28 rounded-full border-4 border-[#F5B700] bg-black/80 flex items-center justify-center text-sm font-extrabold text-white shadow-gold">
          SPIN DZ
        </div>
      )}
      {lastEvent?.simulated && (
        <span className="absolute top-2 end-2 px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
      )}
      {!lastEvent && bridgeStatus?.state !== 'TIKTOK_CONNECTED' && (
        <div className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none px-2">
          <span className="rounded-full border border-white/15 bg-black/70 px-3 py-1 text-[11px] text-zinc-300 text-center">
            {!username
              ? 'Waiting — no TikTok username in link (user=…)'
              : bridgeStatus && (bridgeStatus.state === 'BRIDGE_OFFLINE' || bridgeStatus.detail?.startsWith('Bridge not configured:'))
                ? localizeConnectionDetail(bridgeStatus.snapshot, language)
                : `Waiting for live events — ${bridgeStatus?.state ?? 'DISCONNECTED'}`}
          </span>
        </div>
      )}
    </div>
  );
};