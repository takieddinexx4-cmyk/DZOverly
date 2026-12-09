import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import frameArtwork from '../../assets/dz07-gift-goal-frame.webp';
import baseArtwork from '../../assets/dz07-gift-goal-base.webp';
import blueprintJson from './blueprints/dz07-gift-goal/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-07 — Gift Goal / هدف الهدايا
 *
 * Artwork-first flagship: original purple-neon gift box (left), empty
 * glass banner (centre), empty progress track channel (below) and a
 * circular medallion (right) whose centre holds the percent number —
 * merged into the circular frame, no separate oversized badge.
 * Dynamic layers only: goal title, real coin count and the progress
 * fill clipped inside the measured empty track.
 *
 * Real data only: current = settings.value (streamer-configured
 * starting coins) + sim.giftTotal (real gift coins accumulated this
 * session in ObsLibraryWidgetView / studio simulator). Percent is
 * computed current/target; a gift event without a real coin value
 * adds nothing — values are never invented. Non-live preview shows a
 * labelled simulated baseline (42% of target) until simulator gifts
 * take over; live mode starts from settings.value only.
 *
 * Animation identity from blueprints/dz07-gift-goal/
 * animation-blueprint.json — ONE harmonized 3.6s rhythm: gift box
 * bounce (phase 0) -> energy/fill shimmer along the track (0.36s) ->
 * medallion pulse + gem cascade (0.72s). No competing motions.
 *
 * Measured on frame asset (1600×482): banner glass x25%–74%, centre
 * 49.5%×42%; track channel inner x23.2%–74.2%, y68.5%–87.5%;
 * medallion centre 86.3%×56.5%, inner diameter 16.9% of width.
 * Footprint: aspect 3.32 vs DZ-01 4.71 -> rendered at 78% width
 * centred, height ≈1.11× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width.
 */

const W = 1600;
const H = 482;
const FOOTPRINT_WIDTH_PCT = 78;
const TRACK = { left: 23.2, width: 51, top: 68.5, height: 19 };

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const formatCoins = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 10000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : `${Math.round(n).toLocaleString('en-US')}`;

/** Number that counts to the real value (coins / percent). */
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

export const GiftGoal: React.FC<{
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
  const primary = settings.primaryColor || '#A855F7';
  const accent = settings.accentColor || '#F0ABFC';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Clamped inside the measured banner glass (x25%–74%, y22%–63%).
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -5, 5);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -8, 8);
  const textAlign = settings.textAlign ?? 'center';
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  // Real progress: configured starting coins + real session gift coins.
  const target = Math.max(1, Math.round(settings.target) || 100);
  const startValue = Math.max(0, settings.value || 0);
  const sessionCoins = sim.giftTotal ?? (sim.live ? 0 : Math.round(target * 0.42));
  const current = startValue + Math.max(0, sessionCoins);
  const pct = (current / target) * 100;
  const fillPct = clamp(pct, 0, 100);
  const reached = pct >= 100;

  // Goal-complete celebration only on crossing 100% during the session.
  const wasReached = useRef(reached);
  const [burstKey, setBurstKey] = useState(0);
  // Trophy/gold percent appear only after the count-up lands on 100%.
  const [reachedShown, setReachedShown] = useState(reached);
  useEffect(() => {
    if (reached && !wasReached.current) setBurstKey((k) => k + 1);
    wasReached.current = reached;
    if (!reached) { setReachedShown(false); return; }
    const timer = window.setTimeout(() => setReachedShown(true), still ? 0 : 850 / speed);
    return () => window.clearTimeout(timer);
  }, [reached, still, speed]);

  const title = settings.subtitle || 'هدف الهدايا';
  const isArabicTitle = ARABIC.test(title);
  const titleFit = Math.max(0.35, Math.min(1.1,
    45 / Math.max(1, [...title].length * (isArabicTitle ? 0.55 : 0.72) * 4.6 * fontScale)));
  const pctText = `${Math.round(pct)}%`;
  const pctFit = Math.max(0.45, Math.min(1, 4 / Math.max(1, pctText.length - 2)));

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const titleFont = customFont ??
    (isArabicTitle ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const numberFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";
  const pctFont = customFont ?? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif";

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
  const isGiftEvent = sim.eventType === 'gift';
  const celebrating = burstKey > 0;
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.35
    : isGiftEvent ? gift.amplitude
    : celebrating ? 1.4 : 1;
  const eventActive = isGiftEvent || sim.eventType === 'subscribe'
    || sim.eventType === 'member' || celebrating;
  // Studio idle adds body motion only when explicitly chosen; the
  // default 'shimmer' keeps the single blueprint rhythm unopposed.
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.015, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.6, 0, 2.6, 0] }
        : settings.idle === 'float'
          ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };

  const confetti = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 6 + (i % 5) * 1.5;
    return {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.75 - 1.5,
      color: [primary, '#F5B700', accent, '#FFFFFF'][i % 4],
      delay: (i % 6) * 0.045, size: 0.45 + (i % 3) * 0.18,
    };
  }), [primary, accent]);

  const coinSparkles = useMemo(() => Array.from(
    { length: gift.coinParticles }, (_, i) => ({
      x: ((i * 37) % 9) - 4, y: -4 - ((i * 53) % 7),
      delay: (i % 5) * 0.06, size: 0.8 + (i % 3) * 0.35,
    })), [gift.coinParticles]);

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={`${title}: ${formatCoins(current)} / ${formatCoins(target)} (${Math.round(pct)}%)`}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(25,4,55,0.6))`,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={bodyAnimate}
        transition={fxActive && settings.idle !== 'shimmer'
          ? { duration: 3.6 / speed, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.3 }}
      >
        <BreathingGlow variant="twilight" color={primary} intensity={glow} speed={speed} active={fxActive} />
        <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }} />
        <BlueprintElements src={frameArtwork} blueprint={blueprint}
          opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
          speed={speed} reactionKey={sim.pulseKey + burstKey * 1000} intensity={reactionIntensity}
          durationMultiplier={isGiftEvent ? gift.durationMultiplier : 1}
          eventActive={eventActive} />

        {/* Progress fill clipped inside the measured empty track channel */}
        <div aria-hidden="true" className="absolute overflow-hidden"
          style={{
            left: `${TRACK.left}%`, width: `${TRACK.width}%`,
            top: `${TRACK.top}%`, height: `${TRACK.height}%`,
            borderRadius: '999px', zIndex: 4,
          }}>
          <motion.div
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{
              borderRadius: '999px',
              background: `linear-gradient(90deg, #6D28D9 0%, ${primary} 55%, #E879F9 88%, #F5B700 100%)`,
              boxShadow: `0 0 ${Math.round(22 * s)}px ${primary}, inset 0 0.35em 0.5em rgba(255,255,255,0.45), inset 0 -0.4em 0.6em rgba(46,16,101,0.55)`,
            }}
            initial={false}
            animate={{ width: `${fillPct}%` }}
            transition={still ? { duration: 0 }
              : { duration: 0.9 / speed, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Fill shimmer in the same 3.6s rhythm (phase 0.36s) */}
            {fxActive && (
              <motion.div className="absolute inset-y-0 w-1/3"
                style={{
                  background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.5), transparent)',
                }}
                initial={false}
                animate={{ x: ['-120%', '340%'] }}
                transition={{ duration: 3.6 / speed, repeat: Infinity, ease: 'easeInOut', delay: 0.36 / speed }} />
            )}
          </motion.div>
          {/* Leading glow at the fill head */}
          {fillPct > 0 && (
            <motion.span className="absolute rounded-full"
              style={{
                top: '50%', width: '2.6em', height: '2.6em', marginTop: '-1.3em',
                background: `radial-gradient(circle, #FFFFFF 0%, ${accent} 35%, transparent 70%)`,
              }}
              initial={false}
              animate={{
                left: `calc(${fillPct}% - 1.3em)`,
                opacity: fxActive ? [0.55, 1, 0.55] : 0.8,
                scale: fxActive ? [0.9, 1.15, 0.9] : 1,
              }}
              transition={{
                left: still ? { duration: 0 } : { duration: 0.9 / speed, ease: [0.22, 1, 0.36, 1] },
                opacity: { duration: 3.6 / speed, repeat: Infinity, ease: 'easeInOut', delay: 0.36 / speed },
                scale: { duration: 3.6 / speed, repeat: Infinity, ease: 'easeInOut', delay: 0.36 / speed },
              }} />
          )}
        </div>

        <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
          waves={reactionIntensity > 1.3 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
          particles={settings.particles} />
        {/* Coin sparkles from the gift box on a real/simulated gift */}
        {fxActive && settings.particles && isGiftEvent && (
          <div key={`coins-${sim.pulseKey}`} aria-hidden="true"
            className="pointer-events-none absolute" style={{ left: '11%', top: '30%', zIndex: 20 }}>
            {coinSparkles.map((c, i) => (
              <motion.span key={i} className="absolute"
                style={{
                  fontSize: `${c.size}em`, lineHeight: 1, color: '#FDE68A',
                  textShadow: `0 0 0.6em #F5B700, 0 0 1.2em ${primary}`,
                }}
                initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: `calc(-50% + ${c.x}em)`, y: `calc(-50% + ${c.y}em)`,
                  scale: [0.4, 1.15, 0.6],
                }}
                transition={{ duration: 1.15 / speed, delay: c.delay / speed, ease: 'easeOut' }}>
                🪙
              </motion.span>
            ))}
          </div>
        )}

        {/* Goal-complete burst at the medallion */}
        {fxActive && settings.particles && celebrating && (
          <div key={`burst-${burstKey}`} aria-hidden="true"
            className="pointer-events-none absolute" style={{ left: '86.3%', top: '56.5%', zIndex: 20 }}>
            {confetti.map((c, i) => (
              <motion.span key={i} className="absolute rounded-full"
                style={{
                  width: `${c.size}em`, height: `${c.size}em`, background: c.color,
                  boxShadow: `0 0 0.7em ${c.color}`,
                }}
                initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: `calc(-50% + ${c.x}em)`, y: `calc(-50% + ${c.y}em)`,
                  scale: [0.4, 1.15, 0.6],
                }}
                transition={{ duration: 1.3 / speed, delay: c.delay / speed, ease: 'easeOut' }} />
            ))}
          </div>
        )}

        {/* Goal title + real coin count in the banner glass */}
        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: '25%', width: '49%', top: '42%',
            transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * (H / W)}em))`,
            alignItems: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            textAlign,
          }}
        >
          <motion.div
            {...revealProps(0, !!still, speed)}
            dir="auto"
            className="truncate text-white"
            style={{
              maxWidth: '47em',
              fontFamily: titleFont, fontWeight: 800,
              fontSize: `${4.6 * fontScale * titleFit}em`,
              lineHeight: isArabicTitle ? 1.35 : 1.15,
              paddingBottom: isArabicTitle ? '0.06em' : undefined,
              letterSpacing: isArabicTitle ? 0 : '0.04em',
              textShadow: `0 0 ${Math.round(28 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(25,4,55,0.95)`,
            }}
          >
            <bdi>{title}</bdi>
          </motion.div>
          <motion.div
            {...revealProps(1, !!still, speed)}
            dir="ltr"
            className="flex items-center"
            style={{
              gap: '0.32em', marginTop: '0.18em',
              fontFamily: numberFont, fontWeight: 800,
              fontSize: `${3.3 * fontScale}em`, lineHeight: 1.15,
              color: accent,
              textShadow: `0 0 ${Math.round(18 * s)}px ${primary}, 0 2px 8px rgba(25,4,55,0.95)`,
              whiteSpace: 'nowrap',
            }}
          >
            <span aria-hidden="true" style={{ fontSize: '0.82em' }}>🪙</span>
            <span style={{ color: '#FFFFFF' }}>
              <AnimatedNumber value={current} still={!!still} speed={speed} format={formatCoins} />
            </span>
            <span style={{ opacity: 0.55 }}>/</span>
            <span>{formatCoins(target)}</span>
            {reachedShown && <span aria-hidden="true" style={{ fontSize: '0.85em' }}>🏆</span>}
          </motion.div>
        </div>

        {/* Percent merged inside the circular medallion */}
        <motion.div
          {...revealProps(2, !!still, speed)}
          dir="ltr"
          className="absolute z-10 flex items-center justify-center"
          style={{
            // No CSS transform here: revealProps animates y via
            // framer-motion, which would override a translate(-50%,-50%).
            left: '78.3%', top: '56.5%', width: '16%', marginTop: '-0.55em',
            fontFamily: pctFont, fontWeight: 900,
            fontSize: `${4.9 * fontScale * pctFit}em`, lineHeight: 1.1,
            color: reachedShown ? '#FDE68A' : '#FFFFFF',
            textShadow: `0 0 ${Math.round(26 * s)}px ${reachedShown ? '#F5B700' : primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(25,4,55,0.95)`,
            whiteSpace: 'nowrap',
          }}
        >
          <AnimatedNumber value={pct} still={!!still} speed={speed}
            format={(n) => `${Math.round(n)}%`} />
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
