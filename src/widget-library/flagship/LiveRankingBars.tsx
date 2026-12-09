import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState, SimLeader } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz06-ranking-bar-frame.webp';
import baseArtwork from '../../assets/dz06-ranking-bar-base.webp';
import blueprintJson from './blueprints/dz06-ranking-bars/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { BreathingGlow } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-06 — Live Ranking Bars / متصدرو البث: أشرطة الترتيب الحية
 *
 * Artwork-first flagship: ONE elegant violet crystal-flame ranking bar
 * (1600×400) reused ×5 — NO rank diamond frame (user critique
 * 2026-12-09): the rank number is a small circular badge merged into
 * the avatar ring's lower-left edge. Dynamic layers only: real top-5 leaders
 * (avatar/name/score) from leaderboard aggregation of real session
 * events — metric selectable gifts (giftValue) or likes (likeCount)
 * via settings.leaderboardMetric (see ObsLibraryWidgetView). Live mode
 * invents nobody — empty rows show a waiting state. Non-live preview
 * uses labelled simulated leaders.
 *
 * One-color board recolor (user reference idea): settings.primaryColor
 * hue-rotates the artwork and drives glow/badges/score, recoloring the
 * whole board with a single color.
 *
 * Animation identity from blueprints/dz06-ranking-bars/
 * animation-blueprint.json — ONE unified 3.6s rhythm: a sequential
 * light wave travels bar1->bar5 (0.36s row stagger), flame tips
 * flicker in the same phase family, glow breathes together; no
 * competing independent motions. Entrant slide-in, FLIP rank swaps,
 * score count-up, tasteful champion crown burst (DESIGN-RULES §11).
 *
 * Measured on bar asset (1600×400): avatar ring centre 9.5%×50%,
 * inner diameter 14.4% of width; rank badge merged at ring lower-left
 * (4.6%×69.6%); name glass 20%–61%; score plate centre 74%×50%;
 * flame tip 85%–99%.
 * Typography proportional: 1 unit = 1% board width.
 */

const BAR_W = 1600;
const BAR_H = 400;

const RANK_STYLE = [
  'linear-gradient(135deg,#FDE68A,#F5B700 55%,#B45309)',
  'linear-gradient(135deg,#F8FAFC,#94A3B8 55%,#475569)',
  'linear-gradient(135deg,#FDBA74,#D97706 55%,#92400E)',
];

const SIMULATED_LEADERS: SimLeader[] = [
  { name: 'Lina', userId: 'sim-lina', pts: 12400 },
  { name: 'Omar', userId: 'sim-omar', pts: 8800 },
  { name: 'Nour', userId: 'sim-nour', pts: 5600 },
  { name: 'Yacine', userId: 'sim-yacine', pts: 3100 },
  { name: 'Sara', userId: 'sim-sara', pts: 1500 },
];

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const formatScore = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : `${Math.round(n)}`;

/** Hue (deg) of a #rrggbb color; artwork base hue is violet ≈262°. */
function hueOf(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 262;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 262;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h * 60) + 360) % 360;
}

/** Score that counts up/down to the real value and pulses on increase. */
const AnimatedScore: React.FC<{
  pts: number; fromPts?: number; still: boolean; speed: number; fontSizeEm: number;
  fontFamily: string; color: string; icon: string; s: number;
}> = ({ pts, fromPts, still, speed, fontSizeEm, fontFamily, color, icon, s }) => {
  const [display, setDisplay] = useState(fromPts ?? pts);
  const prev = useRef(fromPts ?? pts);
  useEffect(() => {
    const from = prev.current;
    prev.current = pts;
    if (still || from === pts) { setDisplay(pts); return; }
    const durationMs = 800 / speed;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / durationMs);
      const eased = 1 - (1 - t) * (1 - t);
      setDisplay(from + (pts - from) * eased);
      if (t >= 1) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [pts, still, speed]);
  return (
    <motion.span
      key={pts}
      dir="ltr"
      className="inline-flex items-center"
      style={{ gap: '0.28em', fontFamily, fontWeight: 800, fontSize: `${fontSizeEm}em`,
        lineHeight: 1.15, color, textShadow: `0 0 ${Math.round(16 * s)}px ${color}` }}
      initial={still ? false : { scale: 1.3 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.45 / speed, ease: 'easeOut' }}
    >
      <span aria-hidden="true">{icon}</span>{formatScore(display)}
    </motion.span>
  );
};

export const LiveRankingBars: React.FC<{
  settings: LibraryWidgetSettings;
  sim: SimEventState;
  compact?: boolean;
}> = ({ settings, sim, compact = false }) => {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(960);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setWidth(el.getBoundingClientRect().width || 960);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const s = width / BAR_W;
  const u = width / 100;
  const primary = settings.primaryColor || '#8B5CF6';
  const accent = settings.accentColor || '#DDD6FE';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -4, 4);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -6, 6);
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);
  const metric = settings.leaderboardMetric ?? 'giftValue';
  // One-color recolor: rotate artwork hue from its violet base to primary.
  const hueShift = hueOf(primary) - 262;
  const artworkFilter = Math.abs(hueShift) > 2 ? `hue-rotate(${hueShift}deg) saturate(1.05)` : undefined;

  const leaders = useMemo(() => {
    const real = [...(sim.leaders ?? [])]
      .filter((l) => l && l.name)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 5);
    if (real.length) return real;
    return sim.live ? [] : SIMULATED_LEADERS;
  }, [sim.leaders, sim.live]);

  // Manual FLIP-like rank swaps: remember each leader's previous rank/pts;
  // a swapped row remounts offset by the rank delta and springs to place.
  const prevInfo = useRef(new Map<string, { rank: number; pts: number }>());
  useEffect(() => {
    const next = new Map<string, { rank: number; pts: number }>();
    leaders.forEach((l, i) => next.set(l.userId || l.name, { rank: i + 1, pts: l.pts }));
    prevInfo.current = next;
  }, [leaders]);

  // Champion-change celebration: crown burst when #1 identity changes.
  const championId = leaders[0]?.userId || leaders[0]?.name || '';
  const prevChampion = useRef(championId);
  const [burstKey, setBurstKey] = useState(0);
  useEffect(() => {
    if (championId && prevChampion.current && championId !== prevChampion.current) {
      setBurstKey((k) => k + 1);
    }
    if (championId) prevChampion.current = championId;
  }, [championId]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const celebrating = burstKey > 0 || sim.eventType === 'gift' || sim.eventType === 'subscribe';
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' ? 1.3
    : sim.eventType === 'gift' ? gift.amplitude
    : celebrating ? 1.3 : 1;

  // Per-row blueprint clones: flame/gem delays stagger down the board.
  const rowBlueprints = useMemo(() => Array.from({ length: 5 }, (_, i) => ({
    ...blueprint,
    movableElements: blueprint.movableElements.map((el) => ({
      ...el,
      idle: { ...el.idle, delaySec: el.idle.delaySec + i * 0.36 },
      event: { ...el.event, delaySec: el.event.delaySec + i * 0.08 },
    })),
    gems: blueprint.gems.map((g) => ({ ...g, delaySec: g.delaySec + i * 0.36 })),
  })), []);

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFontFor = (name: string) => customFont ??
    (ARABIC.test(name) ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const scoreFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";
  const titleFont = customFont ?? "'Cairo', 'Almarai', 'Changa', sans-serif";
  const title = settings.subtitle || 'متصدرو البث';
  const metricLabel = metric === 'likeCount' ? 'باللايكات ❤' : 'بالهدايا 🪙';
  const scoreIcon = metric === 'likeCount' ? '❤' : '🪙';

  const confetti = useMemo(() => Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2;
    const dist = 7 + (i % 5) * 1.6;
    return {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.7 - 2,
      color: [primary, '#F5B700', accent, '#FFFFFF'][i % 4],
      delay: (i % 6) * 0.045, size: 0.5 + (i % 3) * 0.2,
    };
  }), [primary, accent]);

  const rows = Array.from({ length: 5 }, (_, i) => leaders[i] ?? null);

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={`${title}: ${leaders.map((l, i) => `${i + 1}. ${l.name}`).join('، ') || 'بانتظار المتصدرين'}`}
      initial={still ? false : { opacity: 0, y: 26, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, transition: { duration: 0.35 / speed } }}
      transition={still ? { duration: 0 }
        : { duration: 0.6 / speed, type: 'spring', stiffness: 170, damping: 20 }}
      className="relative w-full select-none"
      style={{
        maxWidth: compact ? 560 : undefined,
        marginInline: 'auto',
        containerType: 'inline-size',
        fontSize: u,
        perspective: 900,
        transform: compact ? undefined
          : `translate(${settings.offsetX ?? 0}px, ${settings.offsetY ?? 0}px) scale(${settings.scale}) rotate(${settings.rotation}deg)`,
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.5 * Math.max(s, 0.35))}px ${primary}66) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(10,4,40,0.6))`,
      }}
    >
      <BreathingGlow variant="twilight" color={primary} intensity={glow} speed={speed} active={fxActive} />

      {/* Arabic title pill */}
      <div className="relative z-10 flex justify-center" style={{ marginBottom: '1.2em' }}>
        <div dir="rtl" className="flex items-center"
          style={{
            gap: '0.35em', padding: '0.16em 0.95em', borderRadius: 999,
            fontFamily: titleFont, fontWeight: 800,
            fontSize: `${2.9 * fontScale}em`, lineHeight: 1.25, color: '#FFFFFF',
            background: `linear-gradient(135deg, rgba(16,8,48,0.94), ${primary}B8)`,
            border: `${Math.max(1, 2.5 * s)}px solid ${primary}`,
            boxShadow: `0 0 ${Math.round(24 * s)}px ${primary}99`,
            textShadow: `0 0 ${Math.round(14 * s)}px ${primary}`,
            whiteSpace: 'nowrap',
          }}>
          <Crown aria-hidden="true" style={{ width: '0.95em', height: '0.95em', color: '#FDE68A' }} />
          {title}
          <span style={{ fontSize: '0.72em', opacity: 0.9 }}>{metricLabel}</span>
        </div>
      </div>

      <div className="relative flex flex-col" style={{ gap: '0.7em' }}>
        {rows.map((leader, i) => {
          const rank = i + 1;
          const isArabic = leader ? ARABIC.test(leader.name) : true;
          const nameU = 3.4;
          const nameFit = leader
            ? Math.max(0.36, Math.min(1.12,
              36 / Math.max(1, [...leader.name].length * (isArabic ? 0.6 : 0.76) * nameU * fontScale)))
            : 1;
          const leaderId = leader ? (leader.userId || leader.name) : '';
          const prev = leader ? prevInfo.current.get(leaderId) : undefined;
          const rankDelta = prev ? prev.rank - rank : 0;
          const rowKey = leader ? `${leaderId}-${rank}` : `waiting-${rank}`;
          return (
            <motion.div
              key={rowKey}
              className="relative w-full"
              style={{ aspectRatio: `${BAR_W} / ${BAR_H}`, zIndex: 5 - i }}
              initial={still ? false
                : rankDelta !== 0
                  ? { opacity: 1, x: 0, y: `${rankDelta * 25.7}em` }
                  : { opacity: 0, x: -70, y: '0em' }}
              animate={{ opacity: leader ? 1 : 0.55, x: 0, y: '0em' }}
              transition={still ? { duration: 0 } : {
                opacity: { duration: 0.45 / speed, delay: rankDelta !== 0 ? 0 : (i * 0.12) / speed },
                x: { duration: 0.55 / speed, delay: (i * 0.12) / speed, type: 'spring', stiffness: 190, damping: 20 },
                y: { duration: 0.65 / speed, type: 'spring', stiffness: 210, damping: 24 },
              }}
            >
              {/* Artwork layers (one-color recolor via hue rotation) */}
              <div className="absolute inset-0" style={{ filter: artworkFilter }}>
                <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
                  className="absolute inset-0 h-full w-full"
                  style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }} />
                <BlueprintElements src={frameArtwork} blueprint={rowBlueprints[i]}
                  opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
                  speed={speed} reactionKey={sim.pulseKey + burstKey * 1000} intensity={reactionIntensity}
                  durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
                  eventActive={celebrating} />
              </div>
              <FrameEnergyPath blueprint={rowBlueprints[i]} color={primary} glowIntensity={glow}
                active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
                delaySec={i * 0.36}
                waves={rank === 1 && reactionIntensity > 1.25 ? 2 : 1} />
              <GemActivation blueprint={rowBlueprints[i]} color={primary} glowIntensity={glow}
                active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
                particles={settings.particles} />

              {/* Champion crown above avatar ring */}
              {rank === 1 && leader && (
                <motion.div aria-hidden="true" className="absolute z-20"
                  style={{ left: 'calc(9.5% - 2.3em)', top: '-2.6em' }}
                  initial={false}
                  animate={fxActive
                    ? { opacity: 1, y: [0, -0.55 * u, 0], scale: 1 }
                    : { opacity: 1, y: 0, scale: 1 }}
                  transition={fxActive
                    ? { y: { duration: 3.6 / speed, repeat: Infinity, ease: 'easeInOut' },
                        opacity: { duration: 0.4 / speed }, scale: { duration: 0.45 / speed } }
                    : { duration: 0.3 }}>
                  <Crown style={{ width: '4.6em', height: '4.6em', color: '#F5B700',
                    filter: `drop-shadow(0 0 ${Math.round(16 * s)}px rgba(245,183,0,0.9))` }} />
                </motion.div>
              )}

              {/* Champion burst on new #1 */}
              {rank === 1 && fxActive && settings.particles && celebrating && leader && (
                <div key={`burst-${burstKey}-${sim.pulseKey}`} aria-hidden="true"
                  className="pointer-events-none absolute" style={{ left: '9.5%', top: '50%', zIndex: 20 }}>
                  {confetti.map((c, ci) => (
                    <motion.span key={ci} className="absolute rounded-full"
                      style={{ width: `${c.size}em`, height: `${c.size}em`, background: c.color,
                        boxShadow: `0 0 0.7em ${c.color}` }}
                      initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                      animate={{ opacity: [0, 1, 0], x: `calc(-50% + ${c.x}em)`, y: `calc(-50% + ${c.y}em)`, scale: [0.4, 1.15, 0.6] }}
                      transition={{ duration: 1.2 / speed, delay: c.delay / speed, ease: 'easeOut' }} />
                  ))}
                </div>
              )}

              {/* Rank number: small circular badge merged into avatar ring */}
              <div className="absolute z-20 flex items-center justify-center rounded-full"
                style={{
                  left: '4.6%', top: '69.6%', transform: 'translate(-50%,-50%)',
                  width: '4.6em', height: '4.6em',
                  background: RANK_STYLE[i] ?? `linear-gradient(135deg, ${accent}, ${primary} 60%, ${primary})`,
                  border: `${Math.max(1, 2.5 * s)}px solid #FEF9C3`,
                  boxShadow: `0 0 ${Math.round(16 * s)}px ${rank === 1 ? 'rgba(245,183,0,0.8)' : `${primary}99`}, inset 0 0 ${Math.round(8 * s)}px rgba(255,255,255,0.35)`,
                }}>
                <span dir="ltr" style={{
                  fontFamily: scoreFont, fontWeight: 800,
                  fontSize: `${2.3 * fontScale}em`, lineHeight: 1, color: '#1E293B',
                }}>{rank}</span>
              </div>

              {/* Real avatar in ring */}
              <div className="absolute z-10"
                style={{ left: '9.5%', top: '50%',
                  width: BAR_W * 0.138 * s, height: BAR_W * 0.138 * s,
                  marginLeft: -(BAR_W * 0.138 * s) / 2, marginTop: -(BAR_W * 0.138 * s) / 2 }}>
                <div style={{ borderRadius: '50%',
                  boxShadow: `inset 0 0 ${Math.round(22 * s)}px ${primary}80, 0 0 ${Math.round(18 * s)}px ${primary}66` }}>
                  <Avatar
                    user={{
                      platform: 'unknown',
                      userId: leader?.userId || leader?.name || `waiting-${rank}`,
                      username: leader?.name || '',
                      displayName: leader?.name || '؟',
                      avatarUrl: leader?.avatarUrl,
                    }}
                    size={BAR_W * 0.138 * s}
                    shape="circle"
                  />
                </div>
              </div>

              {/* Name in glass zone */}
              <div className="absolute z-10 flex items-center justify-center text-center"
                style={{
                  left: '40.5%', top: '50%', width: '39%',
                  transform: `translate(calc(-50% + ${textOffsetX}em), calc(-50% + ${textOffsetY * (BAR_H / BAR_W)}em))`,
                }}>
                <div dir="auto" className="truncate"
                  style={{
                    maxWidth: '38em',
                    fontFamily: leader ? nameFontFor(leader.name) : titleFont,
                    fontWeight: 800,
                    fontSize: `${nameU * fontScale * nameFit}em`,
                    lineHeight: isArabic ? 1.35 : 1.15,
                    letterSpacing: isArabic ? 0 : '0.03em',
                    color: leader ? '#FFFFFF' : 'rgba(221,214,254,0.6)',
                    textShadow: `0 0 ${Math.round(20 * s)}px ${primary}, 0 2px 8px rgba(8,2,32,0.95)`,
                  }}>
                  <bdi>{leader ? leader.name : (rank === 1 ? 'بانتظار المتصدرين…' : '—')}</bdi>
                </div>
              </div>

              {/* Score in plate */}
              {leader && (
                <div className="absolute z-10 flex items-center justify-center"
                  style={{
                    left: '74%', top: '50%', width: '17%',
                    transform: `translate(calc(-50% + ${textOffsetX}em), calc(-50% + ${textOffsetY * (BAR_H / BAR_W)}em))`,
                  }}>
                  <AnimatedScore pts={leader.pts} fromPts={prev?.pts} still={!!still} speed={speed}
                    fontSizeEm={3.1 * fontScale} fontFamily={scoreFont}
                    color={rank === 1 ? '#FDE68A' : accent} icon={scoreIcon} s={s} />
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};
