import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Crown, Heart, Music, Timer, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLiveBridge } from '../../hooks/useLiveBridge';
import { BroadcastEventPayload } from '../../utils/broadcast';

export const ObsWidgetView: React.FC<{ forcedType?: string }> = ({ forcedType }) => {
  const params = useParams<{ type: string }>();
  const [searchParams] = useSearchParams();
  const widgetType = forcedType || params.type || 'like';
  const username = searchParams.get('user') || 'dz_streamer';
  const screenNum = searchParams.get('screen') || '1';

  const [lastEvent, setLastEvent] = useState<BroadcastEventPayload | null>(null);
  const [counter, setCounter] = useState(0);
  const [comments, setComments] = useState<Array<{ id: number; user: string; text: string }>>([]);
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.body.style.background = '';
      document.documentElement.style.background = '';
    };
  }, []);

  const handleEvent = useCallback(
    (ev: BroadcastEventPayload) => {
      setLastEvent(ev);
      if (ev.type === 'like' || ev.type === 'gift' || ev.type === 'follow' || ev.type === 'goal') {
        setCounter((c) => c + (ev.amount || 1));
      }
      if (ev.type === 'chat' && ev.message) {
        setComments((prev) => [
          ...prev.slice(-4),
          { id: Date.now(), user: ev.username || '@viewer', text: ev.message || '' },
        ]);
      }
      if (widgetType === 'timer' && ev.type === 'gift') {
        setSecondsLeft((s) => s + 60);
      }
    },
    [widgetType]
  );

  useLiveBridge(username, handleEvent);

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
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32;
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

  const actor = lastEvent?.username || `@${username}`;

  return (
    <div className="w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center p-4 select-none">
      {widgetType === 'like' && (
        <AnimatePresence mode="wait">
          <motion.div
            key={lastEvent?.timestamp || 'init'}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center gap-4 px-5 py-3 rounded-2xl bg-black/60 border border-[#E50914]/60 shadow-crimson"
          >
            <div className="w-14 h-14 rounded-full border-2 border-[#E50914] bg-[#121216] flex items-center justify-center font-bold text-white">
              DZ
            </div>
            <div>
              <div className="text-lg font-extrabold text-purple-300">{actor}</div>
              <div className="text-sm text-white flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-[#E50914] fill-current" />
                <span>أرسل إعجاب</span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {widgetType === 'follow' && (
        <motion.div
          key={lastEvent?.timestamp || 'follow'}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex items-center gap-4 px-6 py-4 rounded-2xl bg-black/60 border border-purple-500/60 dz-neon-purple"
        >
          <UserPlus className="w-8 h-8 text-purple-400" />
          <div>
            <div className="text-xl font-extrabold text-purple-200">{actor}</div>
            <div className="text-sm text-purple-300">شكراً على المتابعة</div>
          </div>
        </motion.div>
      )}

      {(widgetType === 'total-followers' || widgetType === 'goal-heart' || widgetType === 'goal-follow' || widgetType === 'goal-likes') && (
        <div className="px-6 py-4 rounded-2xl bg-black/70 border-2 border-[#E50914] shadow-crimson text-center min-w-[240px]">
          <div className="text-xs uppercase tracking-wider text-zinc-300 mb-1">{widgetType}</div>
          <div className="text-3xl font-extrabold font-mono text-white">
            {counter} {widgetType.startsWith('goal-') ? '/ 100' : ''}
          </div>
        </div>
      )}

      {(widgetType === 'top-3' || widgetType === 'top-likes' || widgetType === 'top-gifters' || widgetType === 'top-combined') && (
        <div className="px-6 py-4 rounded-2xl bg-black/70 border border-[#F5B700]/60 shadow-gold flex items-center gap-4">
          <Crown className="w-7 h-7 text-[#F5B700]" />
          <div>
            <div className="text-xs text-zinc-300">{widgetType}</div>
            <div className="text-lg font-extrabold text-white">
              #1 {actor} • <span className="text-[#F5B700] font-mono">{counter || 420}</span>
            </div>
          </div>
        </div>
      )}

      {widgetType === 'fireworks' && (
        <canvas ref={canvasRef} width={800} height={450} className="w-full h-full" />
      )}

      {(widgetType === 'coin-jar' || widgetType === 'heart-fountain') && (
        <div className="px-6 py-4 rounded-2xl bg-black/65 border border-[#F5B700]/50 text-center">
          <div className="text-2xl mb-1">{widgetType === 'coin-jar' ? '🪙' : '💖'}</div>
          <div className="text-2xl font-extrabold font-mono text-[#F5B700]">{counter || 205}</div>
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
          {(comments.length > 0 ? comments : [{ id: 1, user: `@${username}`, text: 'في انتظار التعليقات...' }]).map(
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
        <div className="px-6 py-3 rounded-2xl bg-black/70 border border-[#E50914] text-xl font-extrabold text-[#FF1E2D] shadow-crimson">
          {widgetType === 'social' ? `@${username}` : 'رابط الدعم في البايو'}
        </div>
      )}

      {widgetType === 'music' && (
        <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-black/75 border border-[#E50914]/60">
          <Music className="w-6 h-6 text-[#FF1E2D]" />
          <div className="text-sm font-bold text-white">Now Playing — DZOverlay Radio</div>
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

      {widgetType === 'wheel' && (
        <div className="w-28 h-28 rounded-full border-4 border-[#F5B700] bg-black/80 flex items-center justify-center text-sm font-extrabold text-white shadow-gold">
          SPIN DZ
        </div>
      )}
    </div>
  );
};
