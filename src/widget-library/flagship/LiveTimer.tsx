import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import frameArtwork from '../../assets/dz11-live-timer-frame.webp';
import baseArtwork from '../../assets/dz11-live-timer-base.webp';
import blueprintJson from './blueprints/dz11-live-timer/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-11 — Live Timer / مؤقّت البث المباشر
 *
 * Artwork-first flagship: original ice-crystal clock ring (left) with
 * snowflake sapphire gems and an empty dark glass face, a small red
 * LIVE pill merged into the bottom of the circular ring (never an
 * oversized separate badge), and an empty dark navy glass banner
 * (right). No text/numbers/hands are baked into the artwork; dynamic
 * layers only: SVG clock hands + second ring inside the measured
 * face, LIVE badge text on the pill, timer label + HH:MM:SS in the
 * banner.
 *
 * Real elapsed time only: elapsed = configured start offset
 * (settings.value seconds, travels as value= in the OBS URL) + real
 * seconds since mount. Live mode invents nothing (00:00:00 + offset).
 * Non-live preview with no offset shows a labelled SIMULATED baseline
 * (01:23:45) advancing in real time. Pausing freezes accumulation.
 *
 * Animation identity from blueprints/dz11-live-timer/
 * animation-blueprint.json — ONE harmonized 3.6s frost-clock beat:
 * snowflake gems cascade top->left->junction->banner corners, the
 * merged LIVE pill pulses on the same beat, cyan energy circuits the
 * clock ring then the banner edge. The hands/second ring are the
 * functional layer: they rotate from the actual elapsed seconds.
 *
 * Measured on frame asset (1600x787): clock centre 24.5%x47.5%, inner
 * diameter 34% of frame width; banner glass x48%-98.5%, y29%-69%,
 * text zone x53%-93%; LIVE pill x14.5%-34.5%, y83.5%-92.5%, centre
 * 24.5%x88%.
 * Footprint: aspect 2.03 vs DZ-01 4.71 -> rendered at 50% width
 * centred, height approx 1.16x DZ-01 (harmonized footprint).
 * Typography proportional: 1 unit = 1% frame width.
 */

const W = 1600;
const H = 787;
const FOOTPRINT_WIDTH_PCT = 50;
const RHYTHM_SEC = blueprint.timerRhythm?.durationSec ?? 3.6;
const SIMULATED_BASELINE_SEC = blueprint.timerRhythm?.simulatedBaselineSec ?? 5025;
const CLOCK_CX = blueprint.clock?.centerPct?.[0] ?? 24.5;
const CLOCK_CY_PCT = blueprint.clock?.centerPct?.[1] ?? 47.5;
const CLOCK_CY = (CLOCK_CY_PCT / 100) * (H / W) * 100; // viewBox units (0 0 100 49.19)

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export function formatElapsed(totalSec: number): string {
  const t = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export const LiveTimer: React.FC<{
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
  // Clamped inside the measured banner text zone (x53%-93%, y33%-65%).
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -3, 3);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -4, 4);
  const textAlign = settings.textAlign ?? 'center';
  const still = reduceMotion || sim.paused || settings.idle === 'none';
  const speed = Math.max(0.4, settings.speed || 1);

  // Real elapsed: configured offset + real seconds since mount.
  // Simulated baseline only in non-live preview with no offset set.
  const configuredOffset = Math.max(0, Math.floor(settings.value || 0));
  const simulated = !sim.live && configuredOffset === 0;
  const baseOffset = simulated ? SIMULATED_BASELINE_SEC : configuredOffset;

  const mountRef = useRef(Date.now());
  const pausedAccumRef = useRef(0);
  const pauseStartRef = useRef<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (sim.paused) {
      if (pauseStartRef.current === null) pauseStartRef.current = Date.now();
    } else if (pauseStartRef.current !== null) {
      pausedAccumRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
  }, [sim.paused]);
  const effectiveNow = sim.paused && pauseStartRef.current !== null
    ? pauseStartRef.current : nowMs;
  const elapsedSec = baseOffset
    + Math.max(0, (effectiveNow - mountRef.current - pausedAccumRef.current) / 1000);
  const timeText = formatElapsed(elapsedSec);

  // Functional clock angles from the real elapsed seconds.
  const secAngle = (elapsedSec % 60) * 6;
  const minAngle = ((elapsedSec / 60) % 60) * 6;
  const hourAngle = ((elapsedSec / 3600) % 12) * 30;
  const secondRingFrac = (elapsedSec % 60) / 60;
  const ringR = 15.4;
  const ringC = 2 * Math.PI * ringR;

  const label = (settings.subtitle || '').trim() || 'مدة البث المباشر';
  const badgeText = (settings.title || '').trim() || 'LIVE';
  const labelArabic = ARABIC.test(label);
  const badgeArabic = ARABIC.test(badgeText);
  const fit = (text: string, zoneEm: number, baseEm: number, perChar: number) =>
    Math.max(0.38, Math.min(1.05, zoneEm / Math.max(1, [...text].length * perChar * baseEm * fontScale)));
  // Long labels wrap to two lines instead of shrinking to nothing.
  const labelSingleFit = fit(label, 37, 2.7, labelArabic ? 0.60 : 0.62);
  const labelFit = Math.max(0.42, Math.min(1.05,
    labelSingleFit >= 0.72 ? labelSingleFit : labelSingleFit * Math.SQRT2));
  const timeFit = fit(timeText, 38, 5.4, 0.68);
  const badgeFit = fit(badgeText, 15, 2.5, badgeArabic ? 0.60 : 0.68);

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const labelFont = customFont ??
    (labelArabic ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const timeFont = customFont ?? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif";
  const badgeFont = customFont ??
    (badgeArabic ? "'Changa', 'Cairo', sans-serif" : "'Orbitron', 'Rajdhani', sans-serif");

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideLeft': return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      case 'pop': return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } };
      default: return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
    }
  }, [settings.entrance]);

  const fxActive = !still;
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const isFollowEvent = sim.eventType === 'follow' || sim.eventType === 'subscribe';
  const reactionIntensity = isFollowEvent ? 1.25
    : sim.eventType === 'gift' ? gift.amplitude * 0.7 : 0.8;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.015, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.6, 0, 2.6, 0] }
        : settings.idle === 'float'
          ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };

  const justify = textAlign === 'start' ? 'flex-start'
    : textAlign === 'end' ? 'flex-end' : 'center';

  const hand = (angle: number, length: number, tail: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return {
      x1: CLOCK_CX - Math.cos(rad) * tail,
      y1: CLOCK_CY - Math.sin(rad) * tail,
      x2: CLOCK_CX + Math.cos(rad) * length,
      y2: CLOCK_CY + Math.sin(rad) * length,
    };
  };

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={`${label}: ${timeText}`}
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
          speed={speed} reactionKey={sim.pulseKey} intensity={reactionIntensity}
          durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
          eventActive={isFollowEvent || sim.eventType === 'gift'} />

        <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          waves={reactionIntensity > 1.3 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} cycleSec={RHYTHM_SEC} />

        {/* Functional clock layer inside the measured face: second
            ring + hands rotate from the real elapsed seconds. */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 100 ${(H / W) * 100}`} preserveAspectRatio="none"
          style={{ zIndex: 6, overflow: 'visible' }}>
          <circle cx={CLOCK_CX} cy={CLOCK_CY} r={ringR} fill="none"
            stroke="rgba(125,211,252,0.22)" strokeWidth={0.45} />
          <circle cx={CLOCK_CX} cy={CLOCK_CY} r={ringR} fill="none"
            stroke={primary} strokeWidth={0.55} strokeLinecap="round"
            strokeDasharray={`${ringC * secondRingFrac} ${ringC}`}
            transform={`rotate(-90 ${CLOCK_CX} ${CLOCK_CY})`}
            style={{ filter: `drop-shadow(0 0 0.35em ${primary})` }} />
          <line {...hand(hourAngle, 8.2, 1.6)} stroke="#FFFFFF" strokeWidth={0.95}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 0.3em ${primary})` }} />
          <line {...hand(minAngle, 12.2, 1.8)} stroke={accent} strokeWidth={0.65}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 0.3em ${primary})` }} />
          <line {...hand(secAngle, 13.8, 3.2)} stroke="#F87171" strokeWidth={0.3}
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 0.3em rgba(229,9,20,0.9))' }} />
          <circle cx={CLOCK_CX} cy={CLOCK_CY} r={1.15} fill="#E50914"
            stroke="#FFFFFF" strokeWidth={0.35} />
        </svg>

        {/* LIVE badge text on the pill merged into the ring — pulses
            on the same 3.6s beat as the pill artwork and gems. */}
        <div className="absolute flex items-center justify-center"
          style={{
            left: '14.5%', width: '20%', top: '88%', transform: 'translateY(-50%)',
            zIndex: 10, pointerEvents: 'none', justifyContent: 'center',
          }}>
          <motion.div dir="auto" className="flex items-center text-white"
            initial={false}
            animate={fxActive ? { scale: [1, 1.045, 1] } : { scale: 1 }}
            transition={fxActive
              ? { duration: RHYTHM_SEC / speed, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.3 }}
            style={{ gap: '0.35em', whiteSpace: 'nowrap', justifyContent: 'center', width: '100%' }}>
            <motion.span aria-hidden="true"
              initial={false}
              animate={fxActive ? { opacity: [1, 0.35, 1] } : { opacity: 1 }}
              transition={fxActive
                ? { duration: 1 / speed, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.3 }}
              style={{
                width: `${0.85 * fontScale}em`, height: `${0.85 * fontScale}em`,
                borderRadius: 999, background: '#FFFFFF',
                boxShadow: '0 0 0.5em rgba(255,255,255,0.95)',
              }} />
            <span style={{
              fontFamily: badgeFont, fontWeight: 900,
              fontSize: `${2.5 * fontScale * badgeFit}em`, lineHeight: 1.2,
              letterSpacing: badgeArabic ? 0 : '0.14em',
              textShadow: `0 ${Math.round(3 * s)}px ${Math.round(10 * s)}px rgba(127,29,29,0.95)`,
            }}><bdi>{badgeText}</bdi></span>
          </motion.div>
        </div>

        {/* Label + elapsed time inside the measured banner zone */}
        <div className="absolute inset-0 z-10" style={{
          transform: `translate(${textOffsetX}em, ${textOffsetY * (H / W)}em)`,
          pointerEvents: 'none',
        }}>
          <div className="absolute flex items-center"
            style={{ left: '53%', width: '40%', top: '40.5%', transform: 'translateY(-50%)', justifyContent: justify }}>
            <motion.div
              {...revealProps(0, !!still, speed)}
              dir="auto"
              className="text-center"
              style={{
                width: '100%', maxWidth: '38em', textAlign: 'center', overflowWrap: 'break-word',
                fontFamily: labelFont, fontWeight: 800,
                fontSize: `${2.7 * fontScale * labelFit}em`,
                lineHeight: labelArabic ? 1.35 : 1.15,
                paddingBottom: labelArabic ? '0.06em' : undefined,
                letterSpacing: labelArabic ? 0 : '0.08em',
                color: accent,
                textShadow: `0 0 ${Math.round(18 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(11,30,75,0.95)`,
              }}
            >
              <bdi>{label}</bdi>
            </motion.div>
          </div>
          <div className="absolute flex items-center"
            style={{ left: '53%', width: '40%', top: '56.5%', transform: 'translateY(-50%)', justifyContent: justify }}>
            <motion.div
              {...revealProps(1, !!still, speed)}
              dir="ltr"
              style={{
                fontFamily: timeFont, fontWeight: 900,
                fontSize: `${5.4 * fontScale * timeFit}em`, lineHeight: 1.1,
                color: '#FFFFFF', whiteSpace: 'nowrap', letterSpacing: '0.04em',
                fontVariantNumeric: 'tabular-nums',
                textShadow: `0 0 ${Math.round(26 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(12 * s)}px rgba(11,30,75,0.95)`,
              }}
            >
              {timeText}
            </motion.div>
          </div>
        </div>

        {(simulated || sim.simulated) && (
          <div aria-hidden="true" className="absolute" style={{
            right: '2%', top: '15%', zIndex: 20, padding: '0.25em 0.7em',
            borderRadius: 999, background: 'rgba(11,30,75,0.9)',
            border: `${Math.max(1, 1.5 * s)}px solid ${accent}`,
            fontFamily: "'Rajdhani', sans-serif", fontWeight: 800,
            fontSize: `${1.5 * fontScale}em`, lineHeight: 1.2, color: accent,
            letterSpacing: '0.12em',
          }}>SIMULATED</div>
        )}
      </motion.div>
    </motion.div>
  );
};
