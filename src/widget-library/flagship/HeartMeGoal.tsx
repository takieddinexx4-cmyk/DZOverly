import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState, SimLeader } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz08-heart-me-frame.webp';
import baseArtwork from '../../assets/dz08-heart-me-base.webp';
import blueprintJson from './blueprints/dz08-heart-me/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { AvatarRingPulse, BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-08 — Heart Me Goal / هدف القلب
 *
 * Artwork-first flagship: original pink crystal heart vessel (left,
 * interior alpha-erased so the dynamic fill shows through the crystal
 * outline), empty glass banner (top right) and three crystal
 * contributor rings with name plates (below). Dynamic layers only:
 * heart fill level, percent merged inside the heart, goal title +
 * real count in the banner, top-3 contributors (real avatar/name/
 * likeCount) in the rings.
 *
 * Real data only: current = settings.value (streamer-configured
 * starting hearts/likes) + sim.likeTotal (real session like amount +
 * 1 per subscription/member, accumulated in ObsLibraryWidgetView /
 * studio simulator). Percent is computed current/target; gifts and
 * follows never fill the heart — values are never invented.
 * Contributors come from the real leaderboard likeCount; live mode
 * invents nobody (empty rings = waiting). Non-live preview shows a
 * labelled simulated baseline (38% of target) + simulated
 * contributors until simulator likes take over.
 *
 * Animation identity from blueprints/dz08-heart-me/
 * animation-blueprint.json — ONE heartbeat rhythm (1.6s): crystal
 * heart pulses about its centre, fill surface sloshes over 2 beats,
 * inner glow breathes and gems cascade heart->banner->rings on the
 * same beat. No competing motions.
 *
 * Measured on frame asset (1600×513): heart interior x6.1%–30.5%,
 * y18%–75.9%, centre 18.3%×47%; banner glass x45.7%–90.9%,
 * centre 68.3%×26.3%; contributor rings x49.3%/67.8%/86.4%, y67.8%,
 * inner diameter 10.2% of width; name plates y91.3%.
 * Footprint: aspect 3.12 vs DZ-01 4.71 -> rendered at 74% width
 * centred, height ≈1.12× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width.
 */

const W = 1600;
const H = 513;
const FOOTPRINT_WIDTH_PCT = 74;
const HEART_ZONE = blueprint.heartFill?.zonePct ?? { left: 4.8, top: 14.5, width: 27.2, height: 65 };
const HEARTBEAT_SEC = blueprint.heartbeat?.durationSec ?? 1.6;
const FILL_WAVE_SEC = blueprint.heartbeat?.fillWaveSec ?? 3.2;
// Heart silhouette for the fill clip; the crystal outline artwork on
// top masks the clip edges, so the fill meets the border exactly.
const HEART_CLIP =
  'polygon(50% 10%, 40% 2%, 24% 0%, 9% 5%, 2% 16%, 3% 34%, 13% 55%, 30% 76%, 50% 99%, 70% 76%, 87% 55%, 97% 34%, 98% 16%, 91% 5%, 76% 0%, 60% 2%)';

const SLOTS = [
  { rank: 1, x: 49.3, y: 67.8, d: 10.2, plateY: 91.3, plateW: 11 },
  { rank: 2, x: 67.8, y: 67.8, d: 10.2, plateY: 91.3, plateW: 11 },
  { rank: 3, x: 86.4, y: 67.8, d: 10.2, plateY: 91.3, plateW: 11 },
] as const;

const RANK_STYLE = [
  'linear-gradient(135deg,#FDE68A,#F5B700 55%,#B45309)',
  'linear-gradient(135deg,#F8FAFC,#94A3B8 55%,#475569)',
  'linear-gradient(135deg,#FDBA74,#D97706 55%,#92400E)',
];

const SIMULATED_CONTRIBUTORS: SimLeader[] = [
  { name: 'Lina', userId: 'sim-lina', pts: 1240 },
  { name: 'Omar', userId: 'sim-omar', pts: 860 },
  { name: 'Nour', userId: 'sim-nour', pts: 520 },
];

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const formatCount = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 10000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : `${Math.round(n).toLocaleString('en-US')}`;

/** Number that counts to the real value (hearts / percent). */
const AnimatedNumber: React.FC<{
  value: number; still: boolean; speed: number;
  format: (n: number) => string;
}> = ({ value, still, speed, format }) => {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (still || from === value) { setDisplay(value); return; }
    const durationMs = 900 / speed;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / durationMs);
      const eased = 1 - (1 - t) * (1 - t);
      setDisplay(from + (value - from) * eased);
      if (t >= 1) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [value, still, speed]);
  return <>{format(display)}</>;
};

export const HeartMeGoal: React.FC<{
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

  const s = width / W;
  const u = width / 100;
  const primary = settings.primaryColor || '#EC4899';
  const accent = settings.accentColor || '#FBCFE8';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Clamped inside the measured banner glass (x45.7%–90.9%).
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -5, 5);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -6, 6);
  const textAlign = settings.textAlign ?? 'center';
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  // Real progress: configured starting hearts + real session likes/subs.
  const target = Math.max(1, Math.round(settings.target) || 1000);
  const startValue = Math.max(0, settings.value || 0);
  const sessionHearts = sim.likeTotal ?? (sim.live ? 0 : Math.round(target * 0.38));
  const current = startValue + Math.max(0, sessionHearts);
  const pct = (current / target) * 100;
  const fillPct = clamp(pct, 0, 100);
  const reached = pct >= 100;

  // Top contributors from the real leaderboard (likeCount); simulated
  // only in non-live preview, live empty slots stay waiting.
  const leaders = useMemo(() => {
    const real = [...(sim.leaders ?? [])]
      .filter((l) => l && l.name && l.pts > 0)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 3);
    if (real.length) return real;
    return sim.live ? [] : SIMULATED_CONTRIBUTORS;
  }, [sim.leaders, sim.live]);

  // Goal-complete + champion-change celebrations (crossing only).
  const wasReached = useRef(reached);
  const [burstKey, setBurstKey] = useState(0);
  const [reachedShown, setReachedShown] = useState(reached);
  useEffect(() => {
    if (reached && !wasReached.current) setBurstKey((k) => k + 1);
    wasReached.current = reached;
    if (!reached) { setReachedShown(false); return; }
    const timer = window.setTimeout(() => setReachedShown(true), still ? 0 : 850 / speed);
    return () => window.clearTimeout(timer);
  }, [reached, still, speed]);
  const championId = leaders[0]?.userId || leaders[0]?.name || '';
  const prevChampion = useRef(championId);
  const [championKey, setChampionKey] = useState(0);
  useEffect(() => {
    if (championId && prevChampion.current && championId !== prevChampion.current) {
      setChampionKey((k) => k + 1);
    }
    if (championId) prevChampion.current = championId;
  }, [championId]);

  const title = settings.subtitle || 'هدف القلب';
  const isArabicTitle = ARABIC.test(title);
  const titleFit = Math.max(0.35, Math.min(1.1,
    42 / Math.max(1, [...title].length * (isArabicTitle ? 0.55 : 0.72) * 3.9 * fontScale)));
  const pctText = `${Math.round(pct)}%`;
  const pctFit = Math.max(0.45, Math.min(1, 4 / Math.max(1, pctText.length - 2)));

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const titleFont = customFont ??
    (isArabicTitle ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const numberFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";
  const pctFont = customFont ?? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif";
  const nameFontFor = (name: string) => customFont ??
    (ARABIC.test(name) ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideLeft': return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      case 'pop': return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } };
      default: return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
    }
  }, [settings.entrance]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const isLikeEvent = sim.eventType === 'like';
  const isSubEvent = sim.eventType === 'subscribe' || sim.eventType === 'member';
  const celebrating = burstKey > 0;
  const reactionIntensity = isLikeEvent ? 0.85
    : isSubEvent ? 1.35
    : sim.eventType === 'gift' ? gift.amplitude * 0.7
    : celebrating ? 1.4 : 1;
  const eventActive = isLikeEvent || isSubEvent || celebrating;
  // Studio idle adds body motion only when explicitly chosen; the
  // default 'shimmer' keeps the single heartbeat rhythm unopposed.
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.015, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.6, 0, 2.6, 0] }
        : settings.idle === 'float'
          ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };

  const burstHearts = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 5 + (i % 5) * 1.4;
    return {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.72 - 2,
      color: [primary, '#F9A8D4', accent, '#FFFFFF'][i % 4],
      delay: (i % 6) * 0.045, size: 1.1 + (i % 3) * 0.5,
    };
  }), [primary, accent]);

  const risingHearts = useMemo(() => [
    { left: '30%', d: 0, size: 1.5 }, { left: '46%', d: 0.8, size: 1.1 },
    { left: '60%', d: 1.6, size: 1.7 }, { left: '70%', d: 0.4, size: 1.0 },
    { left: '38%', d: 2.2, size: 0.9 },
  ], []);

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={`${title}: ${formatCount(current)} / ${formatCount(target)} (${Math.round(pct)}%)`}
      initial={still ? false : entrance.initial}
      animate={entrance.animate}
      exit={{ opacity: 0, y: 14, transition: { duration: 0.35 / speed } }}
      transition={still ? { duration: 0 }
        : { duration: 0.6 / speed, type: 'spring', stiffness: 180, damping: 20 }}
      className="relative select-none"
      style={{
        width: `${FOOTPRINT_WIDTH_PCT}%`,
        marginInline: 'auto',
        maxWidth: compact ? Math.round(560 * FOOTPRINT_WIDTH_PCT / 100) : undefined,
        containerType: 'inline-size',
        fontSize: u,
        aspectRatio: `${W} / ${H}`,
        perspective: 900,
        transform: compact ? undefined
          : `translate(${settings.offsetX ?? 0}px, ${settings.offsetY ?? 0}px) scale(${settings.scale}) rotate(${settings.rotation}deg)`,
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(80,7,36,0.6))`,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={bodyAnimate}
        transition={fxActive && settings.idle !== 'shimmer'
          ? { duration: (HEARTBEAT_SEC * 2) / speed, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.3 }}
      >
        <BreathingGlow variant="twilight" color={primary} intensity={glow} speed={speed}
          active={fxActive} cycleSec={HEARTBEAT_SEC * 2} />

        {/* Heart fill behind the alpha-erased crystal interior: dark
            glass vessel + pink fill rising to the real progress level,
            surface wave sloshing over 2 heartbeats. */}
        <div aria-hidden="true" className="absolute overflow-hidden"
          style={{
            left: `${HEART_ZONE.left}%`, top: `${HEART_ZONE.top}%`,
            width: `${HEART_ZONE.width}%`, height: `${HEART_ZONE.height}%`,
            clipPath: HEART_CLIP, zIndex: 1,
            background: 'radial-gradient(ellipse 90% 80% at 50% 38%, rgba(131,24,67,0.55) 0%, rgba(40,4,24,0.92) 72%)',
          }}>
          <motion.div className="absolute inset-x-0 bottom-0"
            style={{
              background: `linear-gradient(180deg, #F9A8D4 0%, ${primary} 34%, #BE185D 78%, #831843 100%)`,
              boxShadow: `inset 0 0.5em 0.8em rgba(255,255,255,0.5), inset 0 -1.2em 1.6em rgba(80,7,36,0.65)`,
            }}
            initial={false}
            animate={{ height: `${fillPct}%` }}
            transition={still ? { duration: 0 }
              : { duration: 0.9 / speed, ease: [0.22, 1, 0.36, 1] }}>
            {/* Surface wave (2-beat slosh) */}
            {fillPct > 1 && fillPct < 99 && (
              <svg aria-hidden="true" className="absolute left-0 w-[200%]"
                style={{ top: '-0.55em', height: '0.7em' }}
                viewBox="0 0 200 10" preserveAspectRatio="none">
                <motion.path
                  d="M0,6 Q12.5,0 25,6 T50,6 T75,6 T100,6 T125,6 T150,6 T175,6 T200,6 L200,10 L0,10 Z"
                  fill="rgba(249,168,212,0.85)"
                  initial={false}
                  animate={fxActive ? { x: [0, -100] } : { x: 0 }}
                  transition={fxActive
                    ? { duration: FILL_WAVE_SEC / speed, repeat: Infinity, ease: 'linear' }
                    : { duration: 0 }} />
              </svg>
            )}
            {/* Inner glow breathing on the heartbeat */}
            <motion.div className="absolute inset-0"
              style={{ background: 'radial-gradient(ellipse 70% 55% at 50% 30%, rgba(255,255,255,0.35) 0%, transparent 65%)' }}
              initial={false}
              animate={fxActive ? { opacity: [0.35, 0.85, 0.35] } : { opacity: 0.5 }}
              transition={fxActive
                ? { duration: HEARTBEAT_SEC / speed, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0 }} />
          </motion.div>
          {/* Tiny hearts rising inside the vessel */}
          {fxActive && settings.particles && fillPct > 4 && risingHearts.map((h, i) => (
            <motion.span key={i} className="absolute"
              style={{
                left: h.left, bottom: '6%', fontSize: `${h.size}em`, lineHeight: 1,
                color: 'rgba(255,255,255,0.85)',
                textShadow: `0 0 0.6em ${primary}`,
              }}
              initial={false}
              animate={{ opacity: [0, 0.9, 0], y: [0, '-7em'], x: ['-50%', '-30%'] }}
              transition={{
                duration: (HEARTBEAT_SEC * 2) / speed, repeat: Infinity,
                delay: h.d / speed, ease: 'easeOut',
              }}>
              ♥
            </motion.span>
          ))}
        </div>

        <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 2 }} />
        <BlueprintElements src={frameArtwork} blueprint={blueprint}
          opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
          speed={speed} reactionKey={sim.pulseKey + burstKey * 1000} intensity={reactionIntensity}
          durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
          eventActive={eventActive} />

        <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
          waves={reactionIntensity > 1.3 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
          particles={settings.particles} cycleSec={HEARTBEAT_SEC} />

        {/* Hearts burst from the vessel on like/subscription/goal */}
        {fxActive && settings.particles && (isLikeEvent || isSubEvent || celebrating) && (
          <div key={`hearts-${sim.pulseKey}-${burstKey}`} aria-hidden="true"
            className="pointer-events-none absolute" style={{ left: '18.3%', top: '40%', zIndex: 20 }}>
            {burstHearts.slice(0, celebrating || isSubEvent ? 18 : 9).map((h, i) => (
              <motion.span key={i} className="absolute"
                style={{
                  fontSize: `${h.size}em`, lineHeight: 1, color: h.color,
                  textShadow: `0 0 0.6em ${primary}`,
                }}
                initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: `calc(-50% + ${h.x}em)`, y: `calc(-50% + ${h.y}em)`,
                  scale: [0.4, 1.15, 0.6],
                }}
                transition={{ duration: 1.2 / speed, delay: h.delay / speed, ease: 'easeOut' }}>
                ♥
              </motion.span>
            ))}
          </div>
        )}

        {/* Percent merged inside the heart vessel */}
        <motion.div
          {...revealProps(0, !!still, speed)}
          dir="ltr"
          className="absolute z-10 flex flex-col items-center justify-center"
          style={{
            left: '8.3%', top: '47%', width: '20%', marginTop: '-3.4em',
            pointerEvents: 'none',
          }}
        >
          <span aria-hidden="true" style={{
            fontSize: `${2.1 * fontScale}em`, lineHeight: 1, color: '#F9A8D4',
            textShadow: `0 0 ${Math.round(18 * s)}px ${primary}`,
          }}>♥</span>
          <span style={{
            fontFamily: pctFont, fontWeight: 900,
            fontSize: `${4.4 * fontScale * pctFit}em`, lineHeight: 1.1,
            color: reachedShown ? '#FDE68A' : '#FFFFFF',
            textShadow: `0 0 ${Math.round(24 * s)}px ${reachedShown ? '#F5B700' : primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(80,7,36,0.95)`,
            whiteSpace: 'nowrap',
          }}>
            <AnimatedNumber value={pct} still={!!still} speed={speed}
              format={(n) => `${Math.round(n)}%`} />
          </span>
        </motion.div>

        {/* Goal title + real heart count in the banner glass */}
        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: '45.7%', width: '45.2%', top: '25.6%',
            transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * (H / W)}em))`,
            alignItems: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            textAlign,
          }}
        >
          <motion.div
            {...revealProps(1, !!still, speed)}
            dir="auto"
            className="truncate text-white"
            style={{
              maxWidth: '43em',
              fontFamily: titleFont, fontWeight: 800,
              fontSize: `${3.9 * fontScale * titleFit}em`,
              lineHeight: isArabicTitle ? 1.35 : 1.15,
              paddingBottom: isArabicTitle ? '0.06em' : undefined,
              letterSpacing: isArabicTitle ? 0 : '0.04em',
              textShadow: `0 0 ${Math.round(24 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(80,7,36,0.95)`,
            }}
          >
            <bdi>{title}</bdi>
          </motion.div>
          <motion.div
            {...revealProps(2, !!still, speed)}
            dir="ltr"
            className="flex items-center"
            style={{
              gap: '0.32em', marginTop: '0.14em',
              fontFamily: numberFont, fontWeight: 800,
              fontSize: `${3.0 * fontScale}em`, lineHeight: 1.15,
              color: accent,
              textShadow: `0 0 ${Math.round(16 * s)}px ${primary}, 0 2px 8px rgba(80,7,36,0.95)`,
              whiteSpace: 'nowrap',
            }}
          >
            <span aria-hidden="true" style={{ fontSize: '0.85em', color: '#F472B6' }}>♥</span>
            <span style={{ color: '#FFFFFF' }}>
              <AnimatedNumber value={current} still={!!still} speed={speed} format={formatCount} />
            </span>
            <span style={{ opacity: 0.55 }}>/</span>
            <span>{formatCount(target)}</span>
            {reachedShown && <span aria-hidden="true" style={{ fontSize: '0.85em' }}>🏆</span>}
          </motion.div>
        </div>

        {/* Top-3 contributors (real likeCount) in the crystal rings */}
        {SLOTS.map((slot, i) => {
          const leader = leaders[i];
          const isArabic = leader ? ARABIC.test(leader.name) : true;
          const nameFit = leader
            ? Math.max(0.38, Math.min(1.1,
              (slot.plateW * 0.92) / Math.max(1, [...leader.name].length * (isArabic ? 0.42 : 0.74) * 1.55 * fontScale)))
            : 1;
          const diamPx = W * (slot.d / 100) * s;
          return (
            <React.Fragment key={slot.rank}>
              <AvatarRingPulse left={`${slot.x}%`} top={`${slot.y}%`} diameterPct={slot.d + 1.6}
                color={slot.rank === 1 ? '#F5B700' : primary}
                speed={speed} active={fxActive} scale={s} />
              <motion.div
                key={leader ? (leader.userId || leader.name) : `empty-${slot.rank}`}
                className="absolute z-10"
                style={{
                  left: `${slot.x}%`, top: `${slot.y}%`,
                  width: diamPx, height: diamPx,
                  marginLeft: -diamPx / 2, marginTop: -diamPx / 2,
                }}
                initial={still ? false : { opacity: 0, y: 22, scale: 0.82 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={still ? { duration: 0 }
                  : { duration: 0.55 / speed, delay: (i * 0.12) / speed, type: 'spring', stiffness: 210, damping: 19 }}
              >
                <div style={{
                  borderRadius: '50%',
                  boxShadow: `inset 0 0 ${Math.round(22 * s)}px rgba(236,72,153,0.5), 0 0 ${Math.round(18 * s)}px rgba(236,72,153,0.4)`,
                }}>
                  <Avatar
                    user={{
                      platform: 'unknown',
                      userId: leader?.userId || leader?.name || `empty-${slot.rank}`,
                      username: leader?.name || '',
                      displayName: leader?.name || '؟',
                      avatarUrl: leader?.avatarUrl,
                    }}
                    size={diamPx}
                    shape="circle"
                  />
                </div>
                {/* Rank badge */}
                <div dir="ltr" className="absolute flex items-center justify-center rounded-full"
                  style={{
                    left: '88%', top: '8%',
                    transform: 'translate(-50%, -50%)',
                    width: '2.5em', height: '2.5em',
                    background: RANK_STYLE[i],
                    border: `${Math.max(1, 2.5 * s)}px solid #FFF1F2`,
                    boxShadow: `0 0 ${Math.round(16 * s)}px rgba(236,72,153,0.65)`,
                    fontFamily: numberFont, fontWeight: 800,
                    fontSize: `${1.55 * fontScale}em`,
                    color: '#500724', lineHeight: 1,
                  }}>
                  {slot.rank}
                </div>
                {/* Real likeCount pill */}
                {leader && (
                  <div dir="ltr" className="absolute flex items-center justify-center"
                    style={{
                      left: '50%', top: '97%', transform: 'translate(-50%, -50%)',
                      gap: '0.22em', padding: '0.1em 0.55em', borderRadius: 999,
                      background: 'linear-gradient(135deg, rgba(80,7,36,0.94), rgba(190,24,93,0.85))',
                      border: `${Math.max(1, 2 * s)}px solid ${primary}`,
                      boxShadow: `0 0 ${Math.round(14 * s)}px rgba(236,72,153,0.7)`,
                      fontFamily: numberFont, fontWeight: 800,
                      fontSize: `${1.45 * fontScale}em`, lineHeight: 1.15, color: '#FFFFFF',
                      whiteSpace: 'nowrap',
                    }}>
                    <span aria-hidden="true" style={{ color: '#F9A8D4', fontSize: '0.85em' }}>♥</span>
                    {formatCount(leader.pts)}
                  </div>
                )}
              </motion.div>

              {/* Name plate text */}
              <div className="absolute z-10 flex items-center justify-center text-center"
                style={{
                  left: `${slot.x}%`, top: `${slot.plateY}%`, width: `${slot.plateW}%`,
                  transform: 'translate(-50%, -50%)',
                }}>
                <motion.div
                  key={leader ? (leader.userId || leader.name) : `wait-${slot.rank}`}
                  dir="auto"
                  className="truncate"
                  initial={still ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={still ? { duration: 0 } : { duration: 0.4 / speed, delay: (i * 0.1) / speed }}
                  style={{
                    maxWidth: `${slot.plateW * 0.94}em`,
                    fontFamily: leader ? nameFontFor(leader.name) : titleFont,
                    fontWeight: 800,
                    fontSize: `${1.55 * fontScale * nameFit}em`,
                    lineHeight: isArabic ? 1.3 : 1.15,
                    letterSpacing: isArabic ? 0 : '0.03em',
                    color: leader ? '#FFFFFF' : 'rgba(251,207,232,0.65)',
                    textShadow: `0 0 ${Math.round(16 * s)}px rgba(236,72,153,0.85), 0 2px 8px rgba(80,7,36,0.95)`,
                  }}>
                  <bdi>{leader ? leader.name : (slot.rank === 1 ? 'بانتظار المساهمين…' : '—')}</bdi>
                </motion.div>
              </div>
            </React.Fragment>
          );
        })}

        {/* Champion-change heart burst at ring #1 */}
        {fxActive && settings.particles && championKey > 0 && (
          <div key={`champion-${championKey}`} aria-hidden="true"
            className="pointer-events-none absolute" style={{ left: '49.3%', top: '67.8%', zIndex: 20 }}>
            {burstHearts.slice(0, 10).map((h, i) => (
              <motion.span key={i} className="absolute"
                style={{
                  fontSize: `${h.size * 0.85}em`, lineHeight: 1, color: h.color,
                  textShadow: `0 0 0.6em ${primary}`,
                }}
                initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: `calc(-50% + ${h.x * 0.7}em)`, y: `calc(-50% + ${h.y * 0.7}em)`,
                  scale: [0.4, 1.1, 0.6],
                }}
                transition={{ duration: 1.1 / speed, delay: h.delay / speed, ease: 'easeOut' }}>
                ♥
              </motion.span>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
