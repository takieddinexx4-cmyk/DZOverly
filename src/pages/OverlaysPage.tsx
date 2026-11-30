import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  UserPlus,
  Users,
  Trophy,
  Sparkles,
  Coins,
  Crown,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';

interface FallingCoin {
  id: number;
  x: number;
  emoji: string;
}

interface FloatingHeart {
  id: number;
  left: number;
  color: string;
  size: number;
  duration: number;
}

const HEART_COLORS = ['#EF4444', '#EC4899', '#A855F7', '#3B82F6', '#22C55E', '#F5B700'];

export const OverlaysPage: React.FC = () => {
  const { language, account, tiktokUsername, widgets } = useAppStore();
  const t = translations[language];

  // 1. Like Overlay
  const [likePulse, setLikePulse] = useState(0);
  // 2. Follow Overlay
  const [followPulse, setFollowPulse] = useState(0);
  // 3. Total Followers
  const [totalFollowers, setTotalFollowers] = useState(1240);
  // 4. Top 3 in Live
  const [top3Scores, setTop3Scores] = useState<[number, number, number]>([420, 285, 190]);
  // 5. Fireworks Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const launchFireworkRef = useRef<(() => void) | null>(null);
  // 6. Coin Jar
  const [coinTotal, setCoinTotal] = useState(205);
  const [fallingCoins, setFallingCoins] = useState<FallingCoin[]>([]);
  // 7. Heart Fountain
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);

  const likeCfg = widgets.like ?? { accentColor: '#E50914', fontSize: 18, showAvatar: true, customLabel: 'أرسل إعجاب' };
  const followCfg = widgets.follow ?? { accentColor: '#9333EA', fontSize: 18, showAvatar: true, customLabel: 'شكراً على المتابعة' };
  const totalCfg = widgets['total-followers'] ?? { accentColor: '#E50914', fontSize: 18, customLabel: 'إجمالي المتابعين' };

  // Canvas Fireworks Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      alpha: number;
      color: string;
      radius: number;
    }

    let particles: Particle[] = [];
    let animId = 0;

    const spawnBurst = (cx?: number, cy?: number) => {
      const x = cx ?? Math.random() * (canvas.width * 0.6) + canvas.width * 0.2;
      const y = cy ?? Math.random() * (canvas.height * 0.45) + canvas.height * 0.15;
      const colors = ['#FF1E2D', '#F5B700', '#9333EA', '#3B82F6', '#22C55E', '#ffffff'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 36; i++) {
        const angle = (Math.PI * 2 * i) / 36;
        const speed = 1.5 + Math.random() * 3.2;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          color,
          radius: 1.5 + Math.random() * 2,
        });
      }
    };

    launchFireworkRef.current = () => {
      spawnBurst();
      setTimeout(() => spawnBurst(), 180);
    };

    const render = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particles = particles.filter((p) => p.alpha > 0.03);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05; // gravity
        p.alpha *= 0.965;
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Heart Fountain Interval
  useEffect(() => {
    const interval = setInterval(() => {
      setHearts((prev) => [
        ...prev.slice(-14),
        {
          id: Date.now() + Math.random(),
          left: 35 + Math.random() * 30,
          color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
          size: 14 + Math.floor(Math.random() * 14),
          duration: 2.2 + Math.random() * 1.4,
        },
      ]);
    }, 450);
    return () => clearInterval(interval);
  }, []);

  const triggerCoinDrop = (amount = 25) => {
    setCoinTotal((c) => c + amount);
    const id = Date.now() + Math.random();
    const emojis = ['🪙', '🌹', '💎', '👑'];
    setFallingCoins((prev) => [
      ...prev.slice(-6),
      { id, x: 42 + Math.random() * 16, emoji: emojis[Math.floor(Math.random() * emojis.length)] },
    ]);
    broadcastOverlayEvent({ type: 'gift', amount, username: tiktokUsername || 'Sam' });
  };

  const triggerHeartBurst = () => {
    const burst: FloatingHeart[] = Array.from({ length: 8 }).map((_, idx) => ({
      id: Date.now() + idx + Math.random(),
      left: 25 + Math.random() * 50,
      color: HEART_COLORS[idx % HEART_COLORS.length],
      size: 18 + Math.floor(Math.random() * 12),
      duration: 1.8 + Math.random() * 1,
    }));
    setHearts((prev) => [...prev.slice(-10), ...burst]);
    broadcastOverlayEvent({ type: 'like', amount: 10 });
  };

  return (
    <DashboardLayout title={t.nav.overlays} description={t.pageDescriptions.overlays}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Like Overlay */}
        <WidgetCard
          widgetId="like"
          title="Like Overlay"
          icon={<Heart className="w-4 h-4 fill-current" />}
          obsUrl={buildObsWidgetUrl('like', account.uid, tiktokUsername)}
          onTest={() => {
            setLikePulse((p) => p + 1);
            broadcastOverlayEvent({ type: 'like', username: tiktokUsername || 'مستخدم تجريبي' });
          }}
        >
          <motion.div
            key={likePulse}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            className="flex items-center gap-4"
          >
            {likeCfg.showAvatar && (
              <div
                className="w-16 h-16 rounded-full border-2 flex items-center justify-center bg-[#18181E] text-white font-extrabold shadow-crimson relative"
                style={{ borderColor: likeCfg.accentColor }}
              >
                <span>DZ</span>
                <span className="absolute -bottom-1 -end-1 text-sm">🌹</span>
              </div>
            )}
            <div>
              <div
                className="font-bold"
                style={{ fontSize: `${likeCfg.fontSize}px`, color: '#c084fc' }}
              >
                {tiktokUsername ? `@${tiktokUsername}` : 'مستخدم تجريبي'}
              </div>
              <div className="text-sm text-zinc-200 flex items-center gap-1.5 mt-0.5">
                <Heart className="w-4 h-4 text-[#E50914] fill-current" />
                <span>{likeCfg.customLabel || 'أرسل إعجاب'}</span>
              </div>
            </div>
          </motion.div>
        </WidgetCard>

        {/* 2. Follow Overlay */}
        <WidgetCard
          widgetId="follow"
          title="Follow Overlay"
          icon={<UserPlus className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('follow', account.uid, tiktokUsername)}
          onTest={() => {
            setFollowPulse((p) => p + 1);
            broadcastOverlayEvent({ type: 'follow', username: tiktokUsername || 'مستخدم تجريبي' });
          }}
        >
          <motion.div
            key={followPulse}
            initial={{ scale: 0.88, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
            className="flex items-center gap-5"
          >
            {followCfg.showAvatar && (
              <div
                className="w-20 h-20 rounded-full p-1 flex items-center justify-center dz-neon-purple"
                style={{
                  background: `radial-gradient(circle, ${followCfg.accentColor}44, transparent 70%)`,
                  border: `2px solid ${followCfg.accentColor}`,
                }}
              >
                <div className="w-14 h-14 rounded-full bg-[#121216] border border-purple-400/40 flex items-center justify-center text-white font-bold">
                  DZ
                </div>
              </div>
            )}
            <div>
              <div
                className="font-extrabold drop-shadow-[0_0_12px_rgba(147,51,234,0.85)]"
                style={{ fontSize: `${followCfg.fontSize + 2}px`, color: '#e9d5ff' }}
              >
                {tiktokUsername ? `@${tiktokUsername}` : 'مستخدم تجريبي'}
              </div>
              <div className="text-sm text-purple-300 mt-1">
                {followCfg.customLabel || 'شكراً على المتابعة'}
              </div>
            </div>
          </motion.div>
        </WidgetCard>

        {/* 3. Total Followers (Live) */}
        <WidgetCard
          widgetId="total-followers"
          title="Total Followers (Live)"
          icon={<Users className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('total-followers', account.uid, tiktokUsername)}
          showReset
          onReset={() => setTotalFollowers(0)}
          onTest={() => {
            setTotalFollowers((n) => n + 1);
            broadcastOverlayEvent({ type: 'follow' });
          }}
        >
          <div
            className="w-44 rounded-2xl border p-4 text-center space-y-2 bg-gradient-to-b from-[#1a090c] to-[#0a0a0d]"
            style={{
              borderColor: `${totalCfg.accentColor}66`,
              boxShadow: `0 0 24px ${totalCfg.accentColor}33`,
            }}
          >
            <div
              className="w-12 h-12 rounded-full mx-auto bg-[#18181E] border-2 flex items-center justify-center text-xs font-bold text-white"
              style={{ borderColor: totalCfg.accentColor }}
            >
              DZ
            </div>
            <div className="text-xs text-zinc-300">{totalCfg.customLabel || 'إجمالي المتابعين'}</div>
            <div className="text-2xl font-extrabold font-mono text-white">
              {totalFollowers.toLocaleString()}
            </div>
          </div>
        </WidgetCard>

        {/* 4. Top 3 in Live */}
        <WidgetCard
          widgetId="top-3"
          title="Top 3 in Live"
          icon={<Trophy className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('top-3', account.uid, tiktokUsername)}
          onTest={() => {
            setTop3Scores(([a, b, c]) => [a + 50, b + 30, c + 15]);
            broadcastOverlayEvent({ type: 'gift', amount: 50 });
          }}
        >
          <div className="flex items-end justify-center gap-4 pt-4">
            {/* #3 Bronze */}
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full border-2 border-amber-700 bg-[#18181E] flex items-center justify-center text-xs font-bold text-amber-400 relative">
                S3
                <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-amber-700 text-white text-[10px] flex items-center justify-center">
                  3
                </span>
              </div>
              <span className="mt-2 px-2.5 py-0.5 rounded-md bg-[#18181E] text-xs font-mono text-zinc-200">
                {top3Scores[2]}
              </span>
            </div>

            {/* #1 Gold Crown */}
            <div className="flex flex-col items-center -mt-4">
              <Crown className="w-5 h-5 text-[#F5B700] mb-1 drop-shadow-[0_0_8px_rgba(245,183,0,0.8)]" />
              <div className="w-16 h-16 rounded-full border-2 border-[#F5B700] bg-[#18181E] flex items-center justify-center text-sm font-extrabold text-[#F5B700] shadow-gold relative">
                S1
                <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-[#F5B700] text-black text-[10px] font-bold flex items-center justify-center">
                  1
                </span>
              </div>
              <span className="mt-2 px-3 py-0.5 rounded-md bg-[#F5B700]/20 border border-[#F5B700]/40 text-xs font-mono font-bold text-[#F5B700]">
                {top3Scores[0]}
              </span>
            </div>

            {/* #2 Silver */}
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full border-2 border-zinc-300 bg-[#18181E] flex items-center justify-center text-xs font-bold text-zinc-200 relative">
                S2
                <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-zinc-300 text-black text-[10px] font-bold flex items-center justify-center">
                  2
                </span>
              </div>
              <span className="mt-2 px-2.5 py-0.5 rounded-md bg-[#18181E] text-xs font-mono text-zinc-200">
                {top3Scores[1]}
              </span>
            </div>
          </div>
        </WidgetCard>

        {/* 5. Interactive Fireworks */}
        <WidgetCard
          widgetId="fireworks"
          title="Interactive Fireworks"
          icon={<Sparkles className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('fireworks', account.uid, tiktokUsername)}
          onTest={() => {
            launchFireworkRef.current?.();
            broadcastOverlayEvent({ type: 'fireworks' });
          }}
        >
          <canvas
            ref={canvasRef}
            width={420}
            height={170}
            onClick={() => launchFireworkRef.current?.()}
            className="w-full h-[170px] cursor-pointer"
          />
          <span className="pointer-events-none absolute bottom-2 text-[10px] text-zinc-500">
            {language === 'ar' ? 'اضغط ▶ أو انقر لإطلاق الألعاب النارية' : 'Click ▶ or tap stage to launch'}
          </span>
        </WidgetCard>

        {/* 6. Coin Jar */}
        <WidgetCard
          widgetId="coin-jar"
          title="Coin Jar"
          icon={<Coins className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('coin-jar', account.uid, tiktokUsername)}
          showReset
          onReset={() => {
            setCoinTotal(0);
            setFallingCoins([]);
          }}
          onTest={() => triggerCoinDrop(25)}
        >
          <div className="relative flex flex-col items-center justify-center w-full h-[175px]">
            {/* Falling Coins */}
            <AnimatePresence>
              {fallingCoins.map((coin) => (
                <motion.div
                  key={coin.id}
                  initial={{ y: -70, opacity: 1, scale: 1.1 }}
                  animate={{ y: 24, opacity: 0.9, scale: 0.9 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.75, ease: 'easeIn' }}
                  style={{ left: `${coin.x}%` }}
                  className="absolute top-6 text-lg pointer-events-none"
                >
                  {coin.emoji}
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Floating donor pills */}
            <div className="absolute start-4 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-[#18181E]/90 border border-[#2a2a34] text-[11px] text-zinc-200 hidden sm:flex items-center gap-1">
              <span>Sam</span>
              <span className="text-[#F5B700] font-bold">300 🪙</span>
            </div>
            <div className="absolute end-4 bottom-8 px-2.5 py-1 rounded-full bg-[#18181E]/90 border border-[#2a2a34] text-[11px] text-zinc-200 hidden sm:flex items-center gap-1">
              <span>Alex</span>
              <span className="text-[#F5B700] font-bold">5 🌹</span>
            </div>

            {/* Glass Jar SVG */}
            <svg viewBox="0 0 120 110" className="w-28 h-24">
              <path
                d="M28 16 H92 C86 24 88 30 96 42 C104 54 100 90 84 96 H36 C20 90 16 54 24 42 C32 30 34 24 28 16 Z"
                fill="rgba(255,255,255,0.03)"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="2.5"
              />
              <ellipse cx="60" cy="16" rx="32" ry="5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            </svg>

            <div className="mt-1 flex items-center gap-1.5 text-lg font-extrabold font-mono text-[#F5B700]">
              <span>🪙</span>
              <span>{coinTotal}</span>
            </div>
          </div>
        </WidgetCard>

        {/* 7. Heart Fountain */}
        <div className="lg:col-span-2">
          <WidgetCard
            widgetId="heart-fountain"
            title="Heart Fountain"
            icon={<Heart className="w-4 h-4 fill-current" />}
            obsUrl={buildObsWidgetUrl('heart-fountain', account.uid, tiktokUsername)}
            onTest={triggerHeartBurst}
          >
            <div className="relative w-full h-[170px] overflow-hidden">
              {hearts.map((h) => (
                <motion.div
                  key={h.id}
                  initial={{ y: 165, opacity: 0.95, scale: 0.6 }}
                  animate={{ y: -25, opacity: 0, scale: 1.25 }}
                  transition={{ duration: h.duration, ease: 'easeOut' }}
                  style={{ left: `${h.left}%`, color: h.color, fontSize: `${h.size}px` }}
                  className="absolute bottom-0 pointer-events-none select-none"
                >
                  ♥
                </motion.div>
              ))}
            </div>
          </WidgetCard>
        </div>
      </div>
    </DashboardLayout>
  );
};
