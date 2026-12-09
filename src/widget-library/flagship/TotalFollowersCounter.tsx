import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import frameArtwork from '../../assets/dz09-followers-counter-frame.webp';
import baseArtwork from '../../assets/dz09-followers-counter-base.webp';
import blueprintJson from './blueprints/dz09-followers-counter/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-09 — Total Followers Counter / عدّاد إجمالي المتابعين
 *
 * Artwork-first flagship: original faceted blue diamond star medallion
 * (centre-top) with layered blue diamond crystal wings sweeping left/
 * right above an empty dark navy glass counter plate. Dynamic layers
 * only: counter label (left zone), the follower total (centre zone)
 * and a session "+N new" chip (right zone, only when real new follows
 * arrived this session).
 *
 * Real data only: total = real followerCount when the provider
 * supplies one (the OBS view resets the session follow count on an
 * authoritative update so follows are never double-counted), else
 * settings.value (streamer-configured starting followers) + real new
 * follows this session (sim.followTotal). Likes/gifts/subscriptions
 * never change the total. Live mode invents nothing (0 = waiting /
 * unconfigured). Non-live preview with no configured starting value
 * shows a labelled simulated baseline (12,847) that simulator follows
 * increment.
 *
 * Animation identity from blueprints/dz09-followers-counter/
 * animation-blueprint.json — ONE harmonized 3.6s wing-breath: both
 * wings mirror-rotate about their star joints, the star medallion
 * brightens on the same beat, gems cascade star -> wing joints ->
 * plate corners. On a real new follow the wings flap stronger, the
 * star bursts sparkles and the number counts up to the new real
 * total; crossing a 1,000 milestone fires a bigger burst.
 *
 * Measured on frame asset (1600x618): star centre 50%x32%, pendant
 * tip y60%; wing joints 40%x38% / 60%x38%; glass plate x8.5%-91.5%,
 * y50%-83%, centre 50%x66.5%; label zone x9%-31%, count zone
 * x33%-67%, session zone x69%-91%, row centre y67%.
 * Footprint: aspect 2.59 vs DZ-01 4.71 -> rendered at 62% width
 * centred, height approx 1.13x DZ-01 (harmonized footprint).
 * Typography proportional: 1 unit = 1% frame width.
 */

const W = 1600;
const H = 618;
const FOOTPRINT_WIDTH_PCT = 62;
const RHYTHM_SEC = blueprint.counterRhythm?.durationSec ?? 3.6;
const COUNT_UP_SEC = blueprint.counterRhythm?.countUpSec ?? 0.9;
const SIMULATED_BASELINE = 12847;

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const formatTotal = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`
    : `${Math.round(n).toLocaleString('en-US')}`;

/** Number that counts up to the real total when it changes. */
const AnimatedTotal: React.FC<{
  value: number; still: boolean; speed: number;
}> = ({ value, still, speed }) => {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (still || from === value) { setDisplay(value); return; }
    const durationMs = (COUNT_UP_SEC * 1000) / speed;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / durationMs);
      const eased = 1 - (1 - t) * (1 - t);
      setDisplay(from + (value - from) * eased);
      if (t >= 1) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [value, still, speed]);
  return <>{formatTotal(display)}</>;
};

export const TotalFollowersCounter: React.FC<{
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
  const primary = settings.primaryColor || '#38BDF8';
  const accent = settings.accentColor || '#E0F2FE';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Clamped inside the measured glass plate (x8.5%-91.5%, y50%-83%).
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -5, 5);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -6, 6);
  const textAlign = settings.textAlign ?? 'center';
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  // Real total only (see header): authoritative followerCount, else
  // configured starting value + real session follows. Simulated
  // baseline only in non-live preview with nothing configured.
  const sessionFollows = Math.max(0, Math.round(sim.followTotal ?? 0));
  const hasRealCount = typeof sim.followerCount === 'number'
    && Number.isFinite(sim.followerCount) && sim.followerCount >= 0;
  const configuredStart = Math.max(0, Math.round(settings.value || 0));
  const base = hasRealCount
    ? Math.round(sim.followerCount as number)
    : configuredStart > 0 || sim.live
      ? configuredStart
      : SIMULATED_BASELINE;
  const total = base + sessionFollows;

  // Milestone celebration (crossing a 1,000 boundary upward only).
  const prevMilestone = useRef(Math.floor(total / 1000));
  const [burstKey, setBurstKey] = useState(0);
  useEffect(() => {
    const milestone = Math.floor(total / 1000);
    if (milestone > prevMilestone.current && total > 0) setBurstKey((k) => k + 1);
    prevMilestone.current = milestone;
  }, [total]);

  const label = settings.subtitle || 'إجمالي المتابعين';
  const isArabicLabel = ARABIC.test(label);
  // Long labels wrap to two lines instead of shrinking to nothing.
  const labelSingleFit = 21 / Math.max(1,
    [...label].length * (isArabicLabel ? 0.46 : 0.68) * 3.0 * fontScale);
  const labelFit = Math.max(0.4, Math.min(1.05,
    labelSingleFit >= 0.75 ? labelSingleFit : labelSingleFit * Math.SQRT2));
  const totalText = formatTotal(total);
  const countFit = Math.max(0.4, Math.min(1.15,
    32 / Math.max(1, totalText.length * 0.62 * 6.2 * fontScale)));

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const labelFont = customFont ??
    (isArabicLabel ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const countFont = customFont ?? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif";
  const chipFont = customFont ??
    (isArabicLabel ? "'Cairo', 'Almarai', sans-serif" : "'Rajdhani', 'Exo 2', sans-serif");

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
  const isFollowEvent = sim.eventType === 'follow';
  const celebrating = burstKey > 0;
  const reactionIntensity = isFollowEvent ? 1.25
    : sim.eventType === 'gift' ? gift.amplitude * 0.7
    : celebrating ? 1.4 : 0.8;
  const eventActive = isFollowEvent || celebrating;
  // Studio idle adds body motion only when explicitly chosen; the
  // default 'shimmer' keeps the single wing-breath rhythm unopposed.
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.015, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.6, 0, 2.6, 0] }
        : settings.idle === 'float'
          ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };

  const burstSparkles = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const dist = 6 + (i % 5) * 1.6;
    return {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.62 - 1.5,
      color: [primary, '#7DD3FC', accent, '#FFFFFF'][i % 4],
      delay: (i % 6) * 0.045, size: 1.2 + (i % 3) * 0.55,
    };
  }), [primary, accent]);

  const justify = textAlign === 'start' ? 'flex-start'
    : textAlign === 'end' ? 'flex-end' : 'center';

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={`${label}: ${totalText}`}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(11,30,75,0.6))`,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={bodyAnimate}
        transition={fxActive && settings.idle !== 'shimmer'
          ? { duration: RHYTHM_SEC / speed, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.3 }}
      >
        <BreathingGlow variant="frost" color={primary} intensity={glow} speed={speed}
          active={fxActive} cycleSec={RHYTHM_SEC} />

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
          particles={settings.particles} cycleSec={RHYTHM_SEC} />

        {/* Star sparkle burst on a real new follow / milestone */}
        {fxActive && settings.particles && (isFollowEvent || celebrating) && (
          <div key={`star-${sim.pulseKey}-${burstKey}`} aria-hidden="true"
            className="pointer-events-none absolute" style={{ left: '50%', top: '32%', zIndex: 20 }}>
            {burstSparkles.slice(0, celebrating ? 16 : 10).map((p, i) => (
              <motion.span key={i} className="absolute"
                style={{
                  fontSize: `${p.size}em`, lineHeight: 1, color: p.color,
                  textShadow: `0 0 0.6em ${primary}`,
                }}
                initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: `calc(-50% + ${p.x}em)`, y: `calc(-50% + ${p.y}em)`,
                  scale: [0.4, 1.15, 0.6], rotate: 90,
                }}
                transition={{ duration: 1.15 / speed, delay: p.delay / speed, ease: 'easeOut' }}>
                ✦
              </motion.span>
            ))}
          </div>
        )}

        {/* Counter row inside the measured glass plate */}
        <div
          className="absolute inset-0 z-10"
          style={{
            transform: `translate(${textOffsetX}em, ${textOffsetY * (H / W)}em)`,
            pointerEvents: 'none',
          }}
        >
          {/* Label zone x9%-31% */}
          <div className="absolute flex items-center"
            style={{ left: '9%', width: '22%', top: '67%', transform: 'translateY(-50%)', justifyContent: justify }}>
            <motion.div
              {...revealProps(0, !!still, speed)}
              dir="auto"
              className="text-center text-white"
              style={{
                maxWidth: '21em',
                fontFamily: labelFont, fontWeight: 800,
                fontSize: `${3.0 * fontScale * labelFit}em`,
                lineHeight: isArabicLabel ? 1.35 : 1.15,
                paddingBottom: isArabicLabel ? '0.06em' : undefined,
                letterSpacing: isArabicLabel ? 0 : '0.05em',
                textShadow: `0 0 ${Math.round(20 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(11,30,75,0.95)`,
              }}
            >
              <bdi>{label}</bdi>
            </motion.div>
          </div>

          {/* Total zone x33%-67% — counts up on real change */}
          <div className="absolute flex items-center"
            style={{ left: '33%', width: '34%', top: '67%', transform: 'translateY(-50%)', justifyContent: justify }}>
            <motion.div
              {...revealProps(1, !!still, speed)}
              dir="ltr"
              style={{
                fontFamily: countFont, fontWeight: 900,
                fontSize: `${6.2 * fontScale * countFit}em`, lineHeight: 1.1,
                color: '#FFFFFF', whiteSpace: 'nowrap',
                textShadow: `0 0 ${Math.round(26 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(12 * s)}px rgba(11,30,75,0.95)`,
              }}
            >
              <AnimatedTotal value={total} still={!!still} speed={speed} />
            </motion.div>
          </div>

          {/* Session zone x69%-91%: real new follows this session */}
          <div className="absolute flex items-center"
            style={{ left: '69%', width: '22%', top: '67%', transform: 'translateY(-50%)', justifyContent: justify }}>
            {sessionFollows > 0 ? (
              <motion.div
                key={sessionFollows}
                dir="auto"
                className="flex items-center"
                initial={still ? false : { opacity: 0, scale: 0.7, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={still ? { duration: 0 }
                  : { duration: 0.45 / speed, type: 'spring', stiffness: 260, damping: 18 }}
                style={{
                  gap: '0.3em', padding: '0.28em 0.8em', borderRadius: 999,
                  background: 'linear-gradient(135deg, rgba(11,30,75,0.94), rgba(37,99,235,0.85))',
                  border: `${Math.max(1, 2 * s)}px solid ${primary}`,
                  boxShadow: `0 0 ${Math.round(16 * s)}px rgba(56,189,248,0.7)`,
                  fontFamily: chipFont, fontWeight: 800,
                  fontSize: `${2.1 * fontScale}em`, lineHeight: 1.2, color: '#FFFFFF',
                  whiteSpace: 'nowrap',
                }}
              >
                <span aria-hidden="true" style={{ color: '#7DD3FC', fontSize: '0.85em' }}>★</span>
                <span dir="ltr">+{formatTotal(sessionFollows)}</span>
                <span>{isArabicLabel ? 'جديد' : 'new'}</span>
              </motion.div>
            ) : (
              <motion.span
                {...revealProps(2, !!still, speed)}
                aria-hidden="true"
                style={{
                  fontSize: `${2.6 * fontScale}em`, lineHeight: 1, color: 'rgba(125,211,252,0.75)',
                  textShadow: `0 0 ${Math.round(18 * s)}px ${primary}`,
                }}
              >
                ★
              </motion.span>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
