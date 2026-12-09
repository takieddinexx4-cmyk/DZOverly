import React, { useEffect } from 'react';
import { motion, useAnimationControls } from 'framer-motion';

/**
 * Blueprint-driven element animation (Universal Intelligent Animation
 * Engine — docs/widgets/ANIMATION-ENGINE.md).
 *
 * Each flagship design ships an animation-blueprint.json describing its
 * actual anatomy: movable elements (measured clip polygons + transform
 * origins at their joints), gem coordinates, and an SVG energy path that
 * follows the frame's real geometry. This module consumes those values —
 * nothing here is a generic template: DZ-01's crystal wings rotate about
 * their banner joints while DZ-02's gift box bounces about its base,
 * because their blueprints say so.
 *
 * Flattened-artwork technique: the base asset has the element polygons
 * erased from its alpha (scripts/make-animation-layers.py), and each
 * element renders as a masked duplicate of the ORIGINAL artwork clipped
 * to its blueprint polygon. At rest base + elements reconstruct the
 * original exactly; in motion elements move genuinely independently
 * with no ghost copy left behind.
 *
 * Controls: glowIntensity scales path/gem opacity, speed divides all
 * durations, active=false (idle=none / paused / reduced motion) = still.
 * Transform/opacity/filter(brightness) only — GPU friendly, no layout.
 */

export interface BlueprintElementMotion {
  rotateDeg: number; xPct?: number; yPct: number; scale: number;
  durationSec: number; delaySec: number; brightnessPeak: number;
}
export interface BlueprintElement {
  id: string; label: string;
  polygonPct: Array<[number, number]>;
  transformOriginPct: [number, number];
  idle: BlueprintElementMotion; event: BlueprintElementMotion;
}
export interface BlueprintGem { id: string; xPct: number; yPct: number; sizeEm: number; delaySec: number }
export interface AnimationBlueprint {
  widgetId: string;
  movableElements: BlueprintElement[];
  gems: BlueprintGem[];
  framePath: { viewBox: string; d: string; idleDurationSec: number; eventDurationSec: number; strokeWidthEm: number };
  heartbeat?: { durationSec: number; fillWaveSec?: number };
  counterRhythm?: { durationSec: number; countUpSec?: number };
  socialRhythm?: { durationSec: number; rotationSec?: number; flipSec?: number };
  timerRhythm?: { durationSec: number; tickSec?: number; simulatedBaselineSec?: number };
  commentRhythm?: { durationSec: number; typingMaxSec?: number };
  gamingRhythm?: { durationSec: number };
  phoenixRhythm?: { durationSec: number };
  memberRhythm?: { durationSec: number };
  loveRhythm?: { durationSec: number };
  likeRhythm?: { durationSec: number };
  sender?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    textZoneXPct: [number, number]; textCenterYPct: number;
  };
  likeLevels?: {
    levels?: Array<{
      level: number; name: string; minLikes: number; amplitude: number;
      waves: number; hearts: number;
    }>;
  };
  join?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    textZoneXPct: [number, number]; textCenterYPct: number;
  };
  member?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    textZoneXPct: [number, number]; textCenterYPct: number;
  };
  follower?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    textZoneXPct: [number, number]; textCenterYPct: number;
  };
  hud?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    namePlateXPct: [number, number]; nameCenterYPct: number;
    gamePlateXPct: [number, number]; statusPlateXPct: [number, number];
    lowerCenterYPct: number;
  };
  bubble?: {
    avatarCenterPct: [number, number]; avatarDiameterPctWidth: number;
    textZoneXPct: [number, number]; labelYPct: number; nameYPct: number;
    commentCenterYPct: number; heartCenterPct: [number, number];
  };
  clock?: { centerPct: [number, number]; diameterPctWidth: number };
  heartFill?: { zonePct: { left: number; top: number; width: number; height: number } };
  giftLevels?: {
    applies?: boolean;
    levels?: Array<{
      level: number; name: string; minCoins: number; amplitude: number;
      durationMultiplier: number; coinParticles: number; waves: number;
    }>;
  };
}

export interface GiftLevel {
  level: number; name: string; amplitude: number;
  durationMultiplier: number; coinParticles: number; waves: number;
}

/** Gift level from the REAL giftCoins value only; no value = level 1. */
export function giftLevelFor(blueprint: AnimationBlueprint, giftCoins?: number): GiftLevel {
  const levels = blueprint.giftLevels?.levels ?? [];
  const fallback: GiftLevel = { level: 1, name: 'small', amplitude: 1, durationMultiplier: 1, coinParticles: 6, waves: 1 };
  if (!levels.length) return fallback;
  if (giftCoins === undefined || !Number.isFinite(giftCoins)) return levels[0];
  let chosen = levels[0];
  for (const l of levels) if (giftCoins >= l.minCoins) chosen = l;
  return chosen;
}

export interface LikeLevel {
  level: number; name: string; amplitude: number; waves: number; hearts: number;
}

/** Like level from the REAL accumulated/coalesced like count only;
 *  no count = level 1. Never invent counts (DZ-17). */
export function likeLevelFor(blueprint: AnimationBlueprint, likeCount?: number): LikeLevel {
  const levels = blueprint.likeLevels?.levels ?? [];
  const fallback: LikeLevel = { level: 1, name: 'single', amplitude: 0.85, waves: 1, hearts: 4 };
  if (!levels.length) return fallback;
  if (likeCount === undefined || !Number.isFinite(likeCount)) return levels[0];
  let chosen = levels[0];
  for (const l of levels) if (likeCount >= l.minLikes) chosen = l;
  return chosen;
}

const clipOf = (el: BlueprintElement) =>
  `polygon(${el.polygonPct.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;

/**
 * One movable artwork element. Idle loop and event reaction share the
 * same layer via animation controls: on each new event (reactionKey
 * change) the element performs its blueprint event motion scaled by
 * `intensity` (gift level / event type), then returns to its idle cycle.
 */
const ElementLayer: React.FC<{
  src: string; element: BlueprintElement; opacity: number;
  active: boolean; speed: number; reactionKey: number; intensity: number;
  durationMultiplier: number; eventActive: boolean;
}> = ({ src, element, opacity, active, speed, reactionKey, intensity, durationMultiplier, eventActive }) => {
  const controls = useAnimationControls();
  const { idle, event } = element;

  useEffect(() => {
    if (!active) {
      controls.stop();
      controls.set({ rotate: 0, x: '0%', y: '0%', scale: 1, filter: 'brightness(1)' });
      return;
    }
    let cancelled = false;
    const idleLoop = () => {
      if (cancelled) return;
      controls.start({
        rotate: [0, idle.rotateDeg, 0],
        x: ['0%', `${idle.xPct ?? 0}%`, '0%'],
        y: ['0%', `${idle.yPct}%`, '0%'],
        scale: [1, idle.scale, 1],
        filter: ['brightness(1)', `brightness(${idle.brightnessPeak})`, 'brightness(1)'],
        transition: {
          duration: idle.durationSec / speed, delay: idle.delaySec / speed,
          repeat: Infinity, ease: 'easeInOut',
        },
      });
    };
    if (!eventActive) {
      idleLoop();
    } else {
      // Event reaction, then hand back to idle. Amplitude/duration come
      // from the blueprint event block scaled by event intensity.
      // Cap transform amplitude so legendary/subscription intensity
      // cannot tear masked layers away from the erased base (ghosting).
      const amp = Math.min(intensity, 1.35);
      controls.start({
        rotate: [0, event.rotateDeg * amp, event.rotateDeg * amp * -0.35, 0],
        x: ['0%', `${(event.xPct ?? 0) * amp}%`, `${(event.xPct ?? 0) * amp * 0.3}%`, '0%'],
        y: ['0%', `${event.yPct * amp}%`, `${event.yPct * amp * 0.3}%`, '0%'],
        scale: [1, 1 + (event.scale - 1) * amp, 1 + (event.scale - 1) * amp * 0.4, 1],
        filter: ['brightness(1)', `brightness(${1 + (event.brightnessPeak - 1) * Math.min(amp, 1.4)})`, 'brightness(1.08)', 'brightness(1)'],
        transition: {
          duration: (event.durationSec * durationMultiplier) / speed,
          delay: event.delaySec / speed, ease: 'easeOut',
          times: [0, 0.38, 0.68, 1],
        },
      }).then(idleLoop).catch(() => undefined);
    }
    return () => { cancelled = true; };
  }, [active, speed, reactionKey, intensity, durationMultiplier, eventActive, controls, idle, event]);

  return (
    <motion.img
      src={src} alt="" aria-hidden="true" draggable={false}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{
        opacity, objectFit: 'contain', zIndex: 2,
        clipPath: clipOf(element),
        transformOrigin: `${element.transformOriginPct[0]}% ${element.transformOriginPct[1]}%`,
      }}
      initial={false}
      animate={controls}
    />
  );
};

export const BlueprintElements: React.FC<{
  src: string; blueprint: AnimationBlueprint; opacity: number;
  active: boolean; speed: number; reactionKey: number;
  intensity?: number; durationMultiplier?: number; eventActive?: boolean;
}> = ({ src, blueprint, opacity, active, speed, reactionKey, intensity = 1, durationMultiplier = 1, eventActive = true }) => (
  <>
    {blueprint.movableElements.map((element) => (
      <ElementLayer key={element.id} src={src} element={element} opacity={opacity}
        active={active} speed={speed} reactionKey={reactionKey}
        intensity={intensity} durationMultiplier={durationMultiplier} eventActive={eventActive} />
    ))}
  </>
);

/**
 * Energy/metallic light travelling the frame's measured geometry (SVG
 * path from the blueprint — rails/scroll border/avatar ring, never a
 * rectangle sweep). Idle: slow circulation. Event: one bright pass
 * (two for premium/legendary waves).
 */
export const FrameEnergyPath: React.FC<{
  blueprint: AnimationBlueprint; color: string; glowIntensity: number;
  active: boolean; speed: number; reactionKey: number; waves?: number; delaySec?: number;
}> = ({ blueprint, color, glowIntensity, active, speed, reactionKey, waves = 1, delaySec = 0 }) => {
  if (!active || glowIntensity <= 0) return null;
  const fp = blueprint.framePath;
  const glow = glowIntensity / 100;
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={fp.viewBox} preserveAspectRatio="none" style={{ zIndex: 3, overflow: 'visible' }}>
      {/* Idle circulation: short dash travelling the whole path. */}
      <motion.path d={fp.d} fill="none" stroke={color} strokeLinecap="round"
        strokeWidth={fp.strokeWidthEm * 0.55}
        strokeDasharray="7 93" pathLength={100}
        initial={false}
        animate={{ strokeDashoffset: [0, -100], opacity: [0.25 + glow * 0.4, 0.45 + glow * 0.5, 0.25 + glow * 0.4] }}
        transition={{ duration: fp.idleDurationSec / speed, repeat: Infinity, ease: 'linear', delay: delaySec / speed }}
        style={{ filter: `drop-shadow(0 0 0.35em ${color})` }} />
      {/* Event pass(es): bright segment sweeps the geometry per event. */}
      {Array.from({ length: Math.max(1, waves) }, (_, w) => (
        <motion.path key={`${reactionKey}-${w}`} d={fp.d} fill="none" stroke={color}
          strokeLinecap="round" strokeWidth={fp.strokeWidthEm}
          strokeDasharray="16 84" pathLength={100}
          initial={{ strokeDashoffset: 16, opacity: 0 }}
          animate={{ strokeDashoffset: -100, opacity: [0, 0.25 + glow * 0.45, 0.25 + glow * 0.45, 0] }}
          transition={{
            duration: fp.eventDurationSec / speed,
            delay: (w * fp.eventDurationSec * 0.55) / speed, ease: 'easeInOut',
          }}
          style={{ filter: `drop-shadow(0 0 0.5em ${color})` }} />
      ))}
    </svg>
  );
};

/** Sequential gem/ruby activation at measured coordinates. */
export const GemActivation: React.FC<{
  blueprint: AnimationBlueprint; color: string; glowIntensity: number;
  active: boolean; speed: number; reactionKey: number; particles: boolean;
  /** Idle gem cycle; defaults to the 3.6s family rhythm, DZ-08 passes its 1.6s heartbeat. */
  cycleSec?: number;
}> = ({ blueprint, color, glowIntensity, active, speed, reactionKey, particles, cycleSec = 3.6 }) => {
  if (!active || !particles || glowIntensity <= 0) return null;
  const glow = glowIntensity / 100;
  return (
    <>
      {blueprint.gems.map((gem) => (
        <React.Fragment key={gem.id}>
          {/* Halo/refraction disc behind the gem (radial gradient, no
              animated blur) — idle breathing in sequence. */}
          <motion.span aria-hidden="true" className="pointer-events-none absolute rounded-full"
            style={{
              left: `${gem.xPct}%`, top: `${gem.yPct}%`, zIndex: 3,
              width: `${gem.sizeEm * 2.4}em`, height: `${gem.sizeEm * 2.4}em`,
              background: `radial-gradient(circle, ${color}CC 0%, ${color}55 38%, transparent 68%)`,
            }}
            initial={false}
            animate={{ opacity: [0, 0.3 + glow * 0.45, 0], scale: [0.55, 1.15, 0.55], x: '-50%', y: '-50%' }}
            transition={{ duration: cycleSec / speed, repeat: Infinity, delay: gem.delaySec / speed, ease: 'easeInOut' }} />
          {/* Idle shimmer, staggered so gems light in sequence. */}
          <motion.span aria-hidden="true" className="pointer-events-none absolute"
            style={{
              left: `${gem.xPct}%`, top: `${gem.yPct}%`, zIndex: 4,
              fontSize: `${gem.sizeEm}em`, lineHeight: 1, color: '#FFFFFF',
              textShadow: `0 0 0.5em #FFFFFF, 0 0 1.2em ${color}`,
            }}
            initial={false}
            animate={{ opacity: [0.1, Math.min(1, 0.55 + glow * 0.45), 0.1], scale: [0.7, 1.25, 0.7], x: '-50%', y: '-50%', rotate: [0, 45, 90] }}
            transition={{ duration: cycleSec / speed, repeat: Infinity, delay: gem.delaySec / speed, ease: 'easeInOut' }}>
            ✦
          </motion.span>
          {/* Event halo burst in blueprint order. */}
          <motion.span key={`${reactionKey}-halo-${gem.id}`} aria-hidden="true"
            className="pointer-events-none absolute rounded-full"
            style={{
              left: `${gem.xPct}%`, top: `${gem.yPct}%`, zIndex: 4,
              width: `${gem.sizeEm * 2.8}em`, height: `${gem.sizeEm * 2.8}em`,
              background: `radial-gradient(circle, #FFFFFFDD 0%, ${color}99 35%, transparent 68%)`,
            }}
            initial={{ opacity: 0, scale: 0.2, x: '-50%', y: '-50%' }}
            animate={{ opacity: [0, 0.5 + glow * 0.5, 0], scale: [0.2, 1.6, 0.7], x: '-50%', y: '-50%' }}
            transition={{ duration: 0.95 / speed, delay: gem.delaySec / speed, ease: 'easeOut' }} />
          {/* Event activation flash in blueprint order. */}
          <motion.span key={`${reactionKey}-${gem.id}`} aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              left: `${gem.xPct}%`, top: `${gem.yPct}%`, zIndex: 5,
              fontSize: `${gem.sizeEm * 1.6}em`, lineHeight: 1, color: '#FFFFFF',
              textShadow: `0 0 0.6em #FFFFFF, 0 0 1.5em ${color}`,
            }}
            initial={{ opacity: 0, scale: 0, x: '-50%', y: '-50%', rotate: 0 }}
            animate={{ opacity: [0, Math.min(1, 0.55 + glow * 0.55), 0], scale: [0, 1.75, 0.3], x: '-50%', y: '-50%', rotate: 90 }}
            transition={{ duration: 0.95 / speed, delay: gem.delaySec / speed, ease: 'easeOut' }}>
            ✦
          </motion.span>
        </React.Fragment>
      ))}
    </>
  );
};
