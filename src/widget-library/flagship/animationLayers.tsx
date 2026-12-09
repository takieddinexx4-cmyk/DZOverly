import React from 'react';
import { motion } from 'framer-motion';

/**
 * Shared, composable animation layers for artwork flagship widgets.
 * DESIGN RULE (docs/widgets/DESIGN-RULES.md §9): animation is fitted to
 * each design — multi-layer or single layer, harmonious with its idea.
 * Layers compose instead of competing: breathing glow + shine sweep +
 * identity particles run together; the studio idle choice only adds the
 * body motion (float / pulse / tilt) or emphasises the shine (shimmer).
 * idle='none', paused, or prefers-reduced-motion renders still.
 * Performance: transform/opacity only, no layout properties, no blur
 * filters animated; framer-motion cleans up on unmount.
 */
export type FxVariant = 'frost' | 'gold' | 'twilight';

const FROST = [
  { left: '8%', top: '16%', s: 1.7, d: 0, dx: 0.7, dy: 1.1 },
  { left: '28%', top: '8%', s: 1.2, d: 0.8, dx: -0.5, dy: 1.4 },
  { left: '52%', top: '86%', s: 1.4, d: 1.5, dx: 0.6, dy: -0.8 },
  { left: '69%', top: '12%', s: 1.1, d: 0.4, dx: -0.7, dy: 1.0 },
  { left: '93%', top: '74%', s: 1.5, d: 1.1, dx: -0.4, dy: -1.0 },
  { left: '42%', top: '90%', s: 1.0, d: 2.1, dx: 0.5, dy: -0.7 },
  { left: '18%', top: '82%', s: 0.9, d: 1.8, dx: 0.8, dy: -0.6 },
  { left: '84%', top: '10%', s: 1.0, d: 0.2, dx: -0.6, dy: 0.9 },
];
const GOLD_DUST = [
  { left: '10%', top: '78%', s: 1.3, d: 0 },
  { left: '24%', top: '88%', s: 0.9, d: 0.9 },
  { left: '38%', top: '82%', s: 1.1, d: 1.7 },
  { left: '52%', top: '90%', s: 0.8, d: 0.5 },
  { left: '64%', top: '80%', s: 1.2, d: 2.2 },
  { left: '76%', top: '88%', s: 0.9, d: 1.2 },
  { left: '90%', top: '72%', s: 1.4, d: 0.3 },
  { left: '45%', top: '14%', s: 0.8, d: 2.6 },
  { left: '16%', top: '20%', s: 1.0, d: 1.4 },
  { left: '96%', top: '30%', s: 0.9, d: 1.9 },
];

/** Breathing outer glow behind the frame; intensity from glowIntensity. */
export const BreathingGlow: React.FC<{
  variant: FxVariant; color: string; intensity: number; speed: number; active: boolean;
  cycleSec?: number;
}> = ({ variant, color, intensity, speed, active, cycleSec }) => {
  const base = 0.10 + (intensity / 100) * (variant === 'gold' ? 0.42 : 0.34);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{
        left: '-5%', top: '-32%', width: '110%', height: '164%', zIndex: 0,
        background: `radial-gradient(ellipse 52% 46% at 50% 50%, ${color} 0%, transparent 68%)`,
        mixBlendMode: 'screen',
      }}
      initial={false}
      animate={active
        ? { opacity: [base * 0.62, base, base * 0.62], scale: [1, variant === 'gold' ? 1.045 : variant === 'twilight' ? 1.038 : 1.03, 1] }
        : { opacity: base * 0.8, scale: 1 }}
      transition={active
        ? { duration: (cycleSec ?? (variant === 'gold' ? 2.8 : variant === 'twilight' ? 3.6 : 4.2)) / speed, repeat: Infinity, ease: 'easeInOut' }
        : { duration: 0 }}
    />
  );
};

/** Shine sweep clipped to the banner glass zone. */
export const ShineSweep: React.FC<{
  variant: FxVariant; zone: React.CSSProperties; speed: number; active: boolean; emphasised: boolean;
}> = ({ variant, zone, speed, active, emphasised }) => {
  if (!active) return null;
  const strong = variant === 'gold';
  return (
    <div aria-hidden="true" className="pointer-events-none absolute overflow-hidden"
      style={{ ...zone, zIndex: 2, borderRadius: '999px' }}>
      <motion.div
        className="absolute inset-y-0 w-1/3"
        style={{
          background: strong
            ? 'linear-gradient(100deg, transparent, rgba(255,236,180,0.22), rgba(255,255,255,0.12), transparent)'
            : variant === 'twilight'
              ? 'linear-gradient(100deg, transparent, rgba(251,207,232,0.20), rgba(255,255,255,0.10), transparent)'
              : 'linear-gradient(100deg, transparent, rgba(210,242,255,0.15), transparent)',
        }}
        animate={{ x: ['-170%', '480%'] }}
        transition={{
          duration: (strong ? 2.1 : variant === 'twilight' ? 3.4 : 2.9) / speed,
          repeat: Infinity,
          repeatDelay: (emphasised ? 0.9 : strong ? 1.5 : 2.2) / speed,
          ease: 'easeInOut',
        }}
      />
    </div>
  );
};

/** Identity particles: drifting frost sparkles vs rising golden dust. */
export const IdentityParticles: React.FC<{
  variant: FxVariant; color: string; accent: string; speed: number; active: boolean; scale: number;
}> = ({ variant, color, accent, speed, active, scale }) => {
  if (variant === 'frost' || variant === 'twilight') {
    return (
      <>
        {FROST.map((p, i) => (
          <motion.span key={i} aria-hidden="true" className="pointer-events-none absolute"
            style={{
              left: p.left, top: p.top, zIndex: 3, fontSize: `${p.s}em`, lineHeight: 1,
              color: accent, textShadow: `0 0 ${Math.round(16 * scale)}px ${color}`,
            }}
            initial={false}
            animate={active
              ? { opacity: [0.2, 0.95, 0.2], scale: [0.75, 1.1, 0.75], x: [0, p.dx * 10, 0], y: [0, p.dy * 8, 0] }
              : { opacity: 0.55 }}
            transition={active
              ? { duration: (variant === 'twilight' ? 4.4 : 3.6) / speed, repeat: Infinity, delay: p.d / speed, ease: 'easeInOut' }
              : { duration: 0 }}>
            ✦
          </motion.span>
        ))}
      </>
    );
  }
  return (
    <>
      {GOLD_DUST.map((p, i) => (
        <motion.span key={i} aria-hidden="true" className="pointer-events-none absolute"
          style={{
            left: p.left, top: p.top, zIndex: 3, fontSize: `${p.s}em`, lineHeight: 1,
            color: accent, textShadow: `0 0 ${Math.round(16 * scale)}px ${color}`,
          }}
          initial={false}
          animate={active
            ? { opacity: [0, 1, 0], y: [0, -34 * Math.max(scale, 0.4)], scale: [0.7, 1.15, 0.8] }
            : { opacity: 0.55 }}
          transition={active
            ? { duration: 3.0 / speed, repeat: Infinity, delay: p.d / speed, ease: 'easeOut' }
            : { duration: 0 }}>
          ✦
        </motion.span>
      ))}
    </>
  );
};

/**
 * Event reaction (DESIGN-RULES §11): one-shot interactivity fired on every
 * new event (keyed by pulseKey, so each follow/gift replays it), fitted to
 * the design's own anatomy instead of a generic burst:
 *  - frost (DZ-01 follow): a calm ice-blue glow wave travels around the
 *    frame edges starting at the follower's avatar, frost sparkles shed
 *    from both crystal wing tips, small hearts rise beside the avatar,
 *    crown/centre gems glint, avatar ring flares.
 *  - gold (DZ-02 gift): a warmer, faster gold glow wave circles the frame,
 *    coins + sparkles burst from the gift box, crown/gem glint, avatar
 *    ring flares. `tier` (from the real giftCoins value when present)
 *    scales coin count/distance; tier 3 adds a second wave.
 * Controls: glow wave + flare follow glowIntensity; sparkles/hearts/coins/
 * glints follow the particles toggle; the caller passes active=false for
 * idle='none' / paused / prefers-reduced-motion, rendering fully still.
 * Transform/opacity only; all sizes in frame units (1em = 1% frame width).
 */
export const EventReaction: React.FC<{
  variant: FxVariant; color: string; accent: string; glowIntensity: number;
  speed: number; active: boolean; particles: boolean; reactionKey: number;
  scale: number; aspect: number; // frame H/W, converts % height → em
  avatarLeft: number; avatarTop: number; avatarDiamPct: number;
  avatarVisible: boolean; tier?: 1 | 2 | 3;
  /** Blueprint designs replace the generic perimeter wave with an SVG
   *  path following the frame geometry (FrameEnergyPath). */
  wave?: boolean; coinCountOverride?: number; waveCountOverride?: number;
}> = ({ variant, color, accent, glowIntensity, speed, active, particles,
  reactionKey, scale, aspect, avatarLeft, avatarTop, avatarDiamPct,
  avatarVisible, tier = 1, wave = true, coinCountOverride, waveCountOverride }) => {
  if (!active) return null;
  const gold = variant === 'gold';
  const glowPeak = (glowIntensity / 100) * (gold ? 0.62 : 0.52);
  const waveDur = (gold ? 1.35 : 1.7) / speed;
  // Perimeter waypoints (% frame width × % frame height), starting and
  // ending at the event user's avatar so the eye lands on their photo.
  const pts: Array<[number, number]> = [
    [avatarLeft, avatarTop], [93, 13], [50, 7], [7, 13], [3, 52],
    [10, 88], [50, 93], [90, 88], [avatarLeft, avatarTop],
  ];
  const blobW = 24; // em
  const blobH = 62 * aspect; // em (≈62% of frame height)
  const waveX = pts.map(([x]) => `${x - blobW / 2}em`);
  const waveY = pts.map(([, y]) => `${y * aspect - blobH / 2}em`);
  const waves = !wave ? [] : waveCountOverride !== undefined
    ? Array.from({ length: waveCountOverride }, (_, i) => i * waveDur * 0.55)
    : gold && tier === 3 ? [0, waveDur * 0.55] : [0];

  const wingSparkles = particles && !gold
    ? [5, 95].flatMap((ox, side) =>
        [-3.2, -1.6, 0, 1.6, 3.2].map((spread, i) => ({
          ox, oy: 46 + (i % 3) * 5,
          dx: (side === 0 ? -1 : 1) * (2.2 + Math.abs(spread)) + spread * 0.4,
          dy: -(2.4 + (i % 3) * 1.1), d: i * 0.07 + side * 0.05,
          s: 1.1 + (i % 3) * 0.45,
        })))
    : [];
  const hearts = particles && !gold
    ? [-6.5, 0.5, 6].map((off, i) => ({ off, d: 0.15 + i * 0.22, s: 1.7 + (i % 2) * 0.6 }))
    : [];
  const coinCount = gold ? (coinCountOverride ?? [6, 10, 14][tier - 1]) : 0;
  const coins = particles && gold
    ? Array.from({ length: coinCount }, (_, i) => {
        const a = (i / coinCount) * Math.PI * 2;
        const dist = (5.5 + (i % 4) * 1.7) * (0.8 + tier * 0.22);
        return {
          dx: Math.cos(a) * dist, up: -Math.abs(Math.sin(a)) * dist * 0.75 - 2.2,
          d: 0.1 + i * 0.045, s: 1.25 + (i % 3) * 0.4, spin: (i % 2 ? 1 : -1) * 160,
        };
      })
    : [];
  const glints = particles
    ? gold
      ? [{ x: avatarLeft, y: 9, d: 0.3, s: 2.6 }, { x: avatarLeft, y: 91, d: 0.55, s: 2 },
         { x: 14, y: 34, d: 0.15, s: 2.2 }]
      : [{ x: avatarLeft, y: 13, d: 0.3, s: 2.2 }, { x: 43.5, y: 17, d: 0.5, s: 1.9 },
         { x: 43.5, y: 85, d: 0.75, s: 1.7 }]
    : [];

  return (
    <React.Fragment key={reactionKey}>
      {/* Glow wave travelling around the frame edges (trailing blobs). */}
      {glowPeak > 0.01 && waves.map((waveDelay, w) => (
        [0, 1, 2].map((trail) => (
          <motion.div key={`wave-${w}-${trail}`} aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              left: 0, top: 0, width: `${blobW}em`, height: `${blobH}em`, zIndex: 4,
              background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${color} 0%, transparent 62%)`,
              mixBlendMode: 'screen',
            }}
            initial={{ opacity: 0, x: waveX[0], y: waveY[0] }}
            animate={{
              opacity: [0, glowPeak * (1 - trail * 0.32), glowPeak * (1 - trail * 0.32), 0],
              x: waveX, y: waveY,
            }}
            transition={{
              duration: waveDur, delay: waveDelay + trail * 0.13 / speed,
              ease: 'easeInOut', times: undefined,
            }}
          />
        ))
      ))}
      {/* Avatar ring flare where the event user's photo sits. */}
      {avatarVisible && glowPeak > 0.01 && [0, 1].map((i) => (
        <motion.div key={`flare-${i}`} aria-hidden="true"
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${avatarLeft}%`, top: `${avatarTop}%`,
            width: `${avatarDiamPct}%`, aspectRatio: '1', zIndex: 6,
            x: '-50%', y: '-50%',
            border: `${Math.max(1, (gold ? 4 : 3) * scale)}px solid ${accent}`,
            boxShadow: `0 0 ${Math.round(30 * scale)}px ${color}, inset 0 0 ${Math.round(18 * scale)}px ${color}`,
          }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: [0, 0.95 - i * 0.35, 0], scale: [0.96, 1.22 + i * 0.16] }}
          transition={{ duration: (gold ? 0.95 : 1.15) / speed, delay: (0.12 + i * 0.28) / speed, ease: 'easeOut' }}
        />
      ))}
      {/* DZ-01: frost shed from both wing tips. */}
      {wingSparkles.map((p, i) => (
        <motion.span key={`wing-${i}`} aria-hidden="true" className="pointer-events-none absolute"
          style={{
            left: `${p.ox}%`, top: `${p.oy}%`, zIndex: 4, fontSize: `${p.s}em`,
            lineHeight: 1, color: accent, textShadow: `0 0 ${Math.round(16 * scale)}px ${color}`,
          }}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.5 }}
          animate={{ opacity: [0, 1, 0], x: `${p.dx}em`, y: `${p.dy}em`, scale: [0.5, 1.2, 0.7] }}
          transition={{ duration: 1.25 / speed, delay: p.d / speed, ease: 'easeOut' }}>
          ✦
        </motion.span>
      ))}
      {/* DZ-01: small hearts rising beside the new follower's avatar. */}
      {avatarVisible && hearts.map((h, i) => (
        <motion.span key={`heart-${i}`} aria-hidden="true" className="pointer-events-none absolute"
          style={{
            left: `${avatarLeft + h.off}%`, top: `${avatarTop - 16}%`, zIndex: 6,
            fontSize: `${h.s}em`, lineHeight: 1, color: '#FB7185',
            textShadow: `0 0 ${Math.round(14 * scale)}px rgba(244,63,94,0.9)`,
          }}
          initial={{ opacity: 0, x: '-50%', y: 0, scale: 0.6 }}
          animate={{
            opacity: [0, 1, 1, 0], x: ['-50%', '-30%', '-70%', '-50%'],
            y: [0, '-2.2em', '-4.4em', '-6.2em'], scale: [0.6, 1.05, 1, 0.9],
          }}
          transition={{ duration: 1.6 / speed, delay: h.d / speed, ease: 'easeOut' }}>
          ♥
        </motion.span>
      ))}
      {/* DZ-02: coins bursting from the gift box, count/distance by tier. */}
      {coins.map((c, i) => (
        <motion.span key={`coin-${i}`} aria-hidden="true"
          className="pointer-events-none absolute flex items-center justify-center rounded-full"
          style={{
            left: '14%', top: '52%', zIndex: 4, width: `${c.s}em`, height: `${c.s}em`,
            marginLeft: `${-c.s / 2}em`, marginTop: `${-c.s / 2}em`,
            fontSize: `${c.s * 0.62}em`, lineHeight: 1, color: '#92400E',
            background: 'radial-gradient(circle at 35% 30%, #FEF9C3, #FACC15 55%, #B45309)',
            border: `${Math.max(1, 2 * scale)}px solid #FDE68A`,
            boxShadow: `0 0 ${Math.round(16 * scale)}px rgba(245,183,0,0.85)`,
          }}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
          animate={{
            opacity: [0, 1, 1, 0], x: [0, `${c.dx}em`],
            y: [0, `${c.up}em`, `${c.up * 0.35 + 2.6}em`],
            scale: [0.4, 1.1, 0.95], rotate: c.spin,
          }}
          transition={{ duration: 1.15 / speed, delay: c.d / speed, ease: 'easeOut' }}>
          ✦
        </motion.span>
      ))}
      {/* Crown / gem glints on the artwork's own jewels. */}
      {glints.map((g, i) => (
        <motion.span key={`glint-${i}`} aria-hidden="true" className="pointer-events-none absolute"
          style={{
            left: `${g.x}%`, top: `${g.y}%`, zIndex: 5, fontSize: `${g.s}em`,
            lineHeight: 1, color: '#FFFFFF',
            textShadow: `0 0 ${Math.round(20 * scale)}px ${color}`,
          }}
          initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0, rotate: 0 }}
          animate={{ opacity: [0, 1, 0], x: '-50%', y: '-50%', scale: [0, 1.35, 0.2], rotate: 90 }}
          transition={{ duration: 0.8 / speed, delay: g.d / speed, ease: 'easeOut' }}>
          ✦
        </motion.span>
      ))}
    </React.Fragment>
  );
};

/** Subtle pulsing ring exactly on the measured avatar slot. */
export const AvatarRingPulse: React.FC<{
  left: string; top: string; diameterPct: number; color: string;
  speed: number; active: boolean; scale: number;
}> = ({ left, top, diameterPct, color, speed, active, scale }) => (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute rounded-full"
    style={{
      left, top, width: `${diameterPct}%`, aspectRatio: '1', zIndex: 5,
      x: '-50%', y: '-50%',
      border: `${Math.max(1, 3 * scale)}px solid ${color}`,
      boxShadow: `0 0 ${Math.round(22 * scale)}px ${color}`,
    }}
    initial={false}
    animate={active
      ? { scale: [1, 1.09, 1], opacity: [0.55, 0.12, 0.55] }
      : { scale: 1, opacity: 0.35 }}
    transition={active
      ? { duration: 2.6 / speed, repeat: Infinity, ease: 'easeInOut' }
      : { duration: 0 }}
  />
);

/** Staggered reveal props for name → subtitle → badge. */
export const revealProps = (order: number, still: boolean, speed: number) =>
  still
    ? { initial: false as const }
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: {
          duration: 0.45 / speed,
          delay: (0.16 + order * 0.14) / speed,
          ease: 'easeOut' as const,
        },
      };
