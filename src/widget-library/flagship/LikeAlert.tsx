import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz17-like-alert-frame.webp';
import baseArtwork from '../../assets/dz17-like-alert-base.webp';
import blueprintJson from './blueprints/dz17-like-alert/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor, likeLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import {
  AvatarRingPulse, BreathingGlow, IdentityParticles, ShineSweep, revealProps,
} from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-17 — Like Alert / تنبيه الإعجاب
 *
 * Artwork-first flagship: generated neon-rose frame — empty dark glass
 * banner with glowing red neon heart-dip top edge, lush red/pink roses
 * (left / bottom / right wreath), floating neon hearts, empty circular
 * avatar ring with neon pink-red rim (right). Dynamic layers only: the
 * real like sender avatar, name, @username, «أرسل لك إعجابًا» and the
 * real accumulated like count when the event supplies one.
 * Animation identity from
 * blueprints/dz17-like-alert/animation-blueprint.json — one harmonized
 * 2.4s heartbeat rhythm: neon heart + avatar ring double-thump, roses
 * glow in sequence, hearts rise on the same beat, neon energy travels
 * the measured top edge into the avatar ring (DESIGN-RULES §11).
 * Likes are coalesced by the engine EventManager; the coalesced real
 * count raises intensity progressively via blueprint likeLevels.
 * Geometry below is consumed from the blueprint.
 *
 * Measured on frame asset (1600×600): avatar centre 79.1% × 48.8%,
 * inner diameter ~22.5% of width (display 21.8%); banner neon top
 * y21–22%, bottom y77–78%; text zone x29%–63%, centre y49.5%.
 * Footprint: frame aspect 2.67 vs DZ-01 4.71 → rendered at 64% width
 * centred, height ≈1.13× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width; name 3.9,
 * like line 2.25. Studio fontSize is a relative multiplier (15 = 100%).
 */

const W = 1600;
const H = 600;
const FOOTPRINT_WIDTH_PCT = 64;
const SENDER = blueprint.sender ?? {
  avatarCenterPct: [79.1, 48.8] as [number, number],
  avatarDiameterPctWidth: 21.8,
  textZoneXPct: [29, 63] as [number, number],
  textCenterYPct: 49.5,
};
const RHYTHM_SEC = blueprint.likeRhythm?.durationSec ?? 2.4;
/** Rising hearts from the measured rose clusters, on the 2.4s beat.
 *  Count shown scales with the real like level (blueprint likeLevels). */
const HEARTS = [
  { left: 14, top: 34, size: 2.0, delay: 0 },
  { left: 31, top: 70, size: 1.6, delay: 0.6 },
  { left: 45, top: 24, size: 1.4, delay: 0.3 },
  { left: 58, top: 72, size: 1.7, delay: 1.2 },
  { left: 66, top: 28, size: 1.5, delay: 0.9 },
  { left: 88, top: 30, size: 1.8, delay: 1.5 },
  { left: 22, top: 62, size: 1.3, delay: 1.8 },
  { left: 52, top: 30, size: 1.2, delay: 2.1 },
  { left: 38, top: 68, size: 1.4, delay: 0.15 },
  { left: 72, top: 66, size: 1.6, delay: 1.35 },
  { left: 8, top: 52, size: 1.5, delay: 0.75 },
  { left: 93, top: 58, size: 1.4, delay: 1.95 },
];

export const LikeAlert: React.FC<{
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
  const primary = settings.primaryColor || '#F43F5E';
  const accent = settings.accentColor || '#FECDD3';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -12, 12);
  const textAlign = settings.textAlign ?? 'center';
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Block ≈24% of frame height at 100%; keep inside glass y 22%–77%.
  const textOffsetY = clamp(
    settings.textOffsetYPct ?? 0,
    Math.max(-18, -(21 - 12 * fontScale)),
    Math.min(18, 23 - 12 * fontScale),
  );
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName =
    sim.displayName ||
    (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '') ||
    (sim.live ? 'بانتظار إعجاب…' : 'اسم مرسل الإعجاب');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || ''))
    .replace(/^@+/, '');
  const subtitle = settings.subtitle || 'أرسل لك إعجابًا';

  const [zoneLeft, zoneRight] = SENDER.textZoneXPct;
  const zoneWidthPx = (zoneRight - zoneLeft) * 16; // % of 1600
  const isArabicName = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? zoneWidthPx - 2 * shiftPx : zoneWidthPx - shiftPx;
  const nameFit = Math.max(0.35, Math.min(1.12,
    Math.min(520, zoneLane) / Math.max(1, [...displayName].length * (isArabicName ? 0.55 : 0.78) * 62.4 * fontScale)));
  const likeCount = sim.likeCount !== undefined && Number.isFinite(sim.likeCount) && sim.likeCount > 0
    ? Math.round(sim.likeCount) : undefined;
  const subChars = [...subtitle].length
    + (username ? [...username].length + 3 : 0)
    + (likeCount ? String(likeCount).length + 4 : 0) + 3;
  const subFit = Math.max(0.4, Math.min(1,
    Math.min(520, zoneLane) / Math.max(1, subChars * 0.58 * 36 * fontScale)));

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFont = customFont ??
    (isArabicName ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const subtitleFont = customFont ?? "'Cairo', 'Almarai', 'Changa', sans-serif";
  const usernameFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";

  const eventUser = useMemo(() => ({
    platform: 'unknown' as const,
    userId: sim.userId || username || 'preview',
    username, displayName, avatarUrl: sim.avatarUrl,
  }), [sim.userId, sim.avatarUrl, username, displayName]);

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideLeft': return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      case 'slideUp': return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
      default: return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } }; // pop: crown settles
    }
  }, [settings.entrance]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const like = likeLevelFor(blueprint, likeCount);
  const reactionIntensity = sim.eventType === 'like' ? like.amplitude
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.2
    : sim.eventType === 'gift' ? gift.amplitude
    : sim.eventType === 'follow' ? 0.5 : like.amplitude;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.02, 1, 1.013, 1], rotateX: 0, rotateY: 0 } // heartbeat double-thump
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
        : settings.idle === 'shimmer'
          ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -4, 0], scale: 1, rotateX: 0, rotateY: 0 }; // slow royal hover on the beat

  const avatarPx = W * (SENDER.avatarDiameterPctWidth / 100) * s;
  const [avatarX, avatarY] = SENDER.avatarCenterPct;

  return (
    <motion.div
      ref={rootRef}
      dir="rtl"
      role="img"
      aria-label={`${displayName} — ${subtitle}`}
      initial={still ? false : entrance.initial}
      animate={entrance.animate}
      exit={{ opacity: 0, y: 14, transition: { duration: 0.35 / speed } }}
      transition={still ? { duration: 0 }
        : { duration: 0.6 / speed, type: 'spring', stiffness: 190, damping: 20 }}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.5 * Math.max(s, 0.35))}px ${primary}66) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(0,0,0,0.6))`,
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
        <BreathingGlow variant="twilight" color={primary} intensity={glow} speed={speed}
          active={fxActive} cycleSec={RHYTHM_SEC} />
        <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }} />
        <BlueprintElements src={frameArtwork} blueprint={blueprint}
          opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
          speed={speed} reactionKey={sim.pulseKey} intensity={reactionIntensity}
          durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
          eventActive={hasEventUser} />
        <FrameEnergyPath blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          waves={sim.eventType === 'like' ? like.waves : reactionIntensity > 1.3 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color="#FB7185" glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} cycleSec={RHYTHM_SEC} />
        <ShineSweep variant="twilight" speed={speed} active={fxActive}
          emphasised={settings.idle === 'shimmer'}
          zone={{ left: '29%', top: '24%', width: '34%', height: '50%' }} />
        {settings.particles && (
          <IdentityParticles variant="twilight" color={primary} accent={accent}
            speed={speed} active={fxActive} scale={s} />
        )}
        {fxActive && settings.particles && HEARTS.slice(0, like.hearts).map((b, i) => (
          <motion.span key={i} aria-hidden="true"
            className="pointer-events-none absolute"
            style={{ left: `${b.left}%`, top: `${b.top}%`, zIndex: 3 }}
            initial={false}
            animate={{ y: ['0em', '-4.2em'], x: ['0em', i % 2 ? '0.6em' : '-0.6em'], opacity: [0, 0.95, 0], scale: [0.7, 1.1, 1.25], rotate: [0, i % 2 ? 10 : -10] }}
            transition={{ duration: RHYTHM_SEC / speed, delay: b.delay / speed, repeat: Infinity, ease: 'easeOut' }}>
            <Heart fill="#F43F5E" style={{
              width: `${b.size}em`, height: `${b.size}em`, color: '#FB7185',
              filter: `drop-shadow(0 0 ${Math.round(12 * s)}px rgba(244,63,94,0.9))`,
            }} />
          </motion.span>
        ))}

        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: `${zoneLeft}%`, width: `${zoneRight - zoneLeft}%`,
            top: `${SENDER.textCenterYPct}%`,
            transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * (H / W)}em))`,
            alignItems: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            textAlign: textAlign === 'start' ? 'start' : textAlign === 'end' ? 'end' : 'center',
          }}
        >
          <motion.div
            {...revealProps(0, still, speed)}
            dir="auto"
            className="truncate text-white"
            style={{
              maxWidth: `${Math.min(520, zoneLane) / 16}em`,
              fontFamily: nameFont, fontWeight: 800,
              fontSize: `${3.9 * fontScale * nameFit}em`,
              lineHeight: isArabicName ? 1.35 : 1.15,
              paddingBottom: isArabicName ? '0.06em' : undefined,
              letterSpacing: isArabicName ? 0 : '0.035em',
              textShadow: `0 0 ${Math.round(26 * s)}px rgba(244,63,94,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(0,0,0,0.95)`,
            }}
          >
            <bdi>{displayName}</bdi>
          </motion.div>
          <motion.div
            {...revealProps(1, still, speed)}
            dir="rtl"
            className="flex items-center"
            style={{
              justifyContent: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
              maxWidth: `${Math.min(520, zoneLane) / 16}em`,
              gap: '0.33em', marginTop: '0.23em',
              fontSize: `${2.25 * fontScale * subFit}em`,
              lineHeight: 1.25, color: accent,
              textShadow: `0 0 ${Math.round(18 * s)}px rgba(244,63,94,0.75), 0 2px 8px rgba(0,0,0,0.95)`,
            }}
          >
            <span className="flex shrink-0 items-center"
              style={{ gap: '0.23em', fontFamily: subtitleFont, fontWeight: 800, letterSpacing: 0 }}>
              <Heart aria-hidden="true" fill="#F43F5E" style={{
                width: '0.95em', height: '0.95em', color: '#F43F5E',
                filter: `drop-shadow(0 0 ${Math.round(13 * s)}px rgba(244,63,94,0.9))`,
              }} />
              {subtitle}
            </span>
            {username && <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>•</span>}
            {username && (
              <bdi dir="ltr" className="min-w-0 truncate" style={{
                fontFamily: usernameFont, fontWeight: 700, letterSpacing: '0.02em',
                color: '#FECDD3', opacity: 0.95,
              }}>@{username}</bdi>
            )}
            {likeCount !== undefined && (
              <span dir="ltr" className="shrink-0" style={{
                fontFamily: usernameFont, fontWeight: 800, letterSpacing: '0.02em',
                color: '#FFF1F2', background: 'rgba(225,29,72,0.55)',
                border: '1px solid rgba(251,113,133,0.8)', borderRadius: '999px',
                padding: '0.02em 0.42em', lineHeight: 1.3,
              }}>♥ ×{likeCount.toLocaleString('en-US')}</span>
            )}
          </motion.div>
        </div>

        {settings.showAvatar !== false && (
          <AvatarRingPulse left={`${avatarX}%`} top={`${avatarY}%`} diameterPct={22.5}
            color={primary} speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div className="absolute z-10" style={{
            left: `${avatarX}%`, top: `${avatarY}%`, transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(244,63,94,0.55), 0 0 ${Math.round(24 * s)}px rgba(244,63,94,0.5)`,
          }}>
            <Avatar user={eventUser} size={avatarPx} shape="circle" />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
