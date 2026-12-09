import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Flame } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz14-phoenix-join-frame.webp';
import baseArtwork from '../../assets/dz14-phoenix-join-base.webp';
import blueprintJson from './blueprints/dz14-phoenix-join/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import {
  AvatarRingPulse, BreathingGlow, IdentityParticles, ShineSweep, revealProps,
} from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-14 — Phoenix Join Alert / انضمام العنقاء
 *
 * Artwork-first flagship: generated phoenix with two layered fiery
 * feather wings spread left/right, head crest top-centre, flame crest
 * along the banner top, empty dark smoky glass banner, empty fiery
 * gold circular avatar ring (right). Dynamic layers only: the joining
 * viewer's real avatar, name, @username and «انضم إلى البث».
 * Animation identity from blueprints/dz14-phoenix-join/
 * animation-blueprint.json — one harmonized 3.2s phoenix breath:
 * wings expand together about their shoulder joints, head lifts,
 * flames flicker on the same beat, embers activate feathers->avatar,
 * molten energy travels the banner rim into the avatar ring
 * (DESIGN-RULES §11). Geometry below is consumed from the blueprint.
 *
 * Measured on frame asset (1600×600): avatar centre 74.5% × 61.5%,
 * inner diameter 12% of width (display 11.6%); banner glass
 * x 21.5%–68%, y 44%–79%; text zone x 24%–65%, centre y 61.5%.
 * Footprint: frame aspect 2.67 vs DZ-01 4.71 → rendered at 64% width
 * centred, height ≈1.13× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width; name 4.4,
 * subtitle 2.5. Studio fontSize is a relative multiplier (15 = 100%).
 */

const W = 1600;
const H = 600;
const FOOTPRINT_WIDTH_PCT = 64;
const JOIN = blueprint.join ?? {
  avatarCenterPct: [74.5, 61.5] as [number, number],
  avatarDiameterPctWidth: 11.6,
  textZoneXPct: [24, 65] as [number, number],
  textCenterYPct: 61.5,
};
const RHYTHM_SEC = blueprint.phoenixRhythm?.durationSec ?? 3.2;

export const PhoenixJoinAlert: React.FC<{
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
  const primary = settings.primaryColor || '#F97316';
  const accent = settings.accentColor || '#FDE68A';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -12, 12);
  const textAlign = settings.textAlign ?? 'center';
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Block ≈25% of frame height at 100%; keep inside glass y 44%–79%.
  const textOffsetY = clamp(
    settings.textOffsetYPct ?? 0,
    Math.max(-18, -(17.5 - 12.5 * fontScale)),
    Math.min(18, 17.5 - 12.5 * fontScale),
  );
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName =
    sim.displayName ||
    (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '') ||
    (sim.live ? 'بانتظار انضمام جديد…' : 'اسم المنضم الجديد');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || ''))
    .replace(/^@+/, '');
  const subtitle = settings.subtitle || 'انضم إلى البث';

  const [zoneLeft, zoneRight] = JOIN.textZoneXPct;
  const zoneWidthPx = (zoneRight - zoneLeft) * 16; // % of 1600
  const isArabicName = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? zoneWidthPx - 2 * shiftPx : zoneWidthPx - shiftPx;
  const nameFit = Math.max(0.35, Math.min(1.12,
    Math.min(640, zoneLane) / Math.max(1, [...displayName].length * (isArabicName ? 0.55 : 0.78) * 70.4 * fontScale)));
  const subChars = [...subtitle].length + (username ? [...username].length + 3 : 0);
  const subFit = Math.max(0.4, Math.min(1,
    Math.min(640, zoneLane) / Math.max(1, subChars * 0.58 * 40 * fontScale)));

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
      default: return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } }; // pop: wings spread open
    }
  }, [settings.entrance]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.35
    : sim.eventType === 'gift' ? gift.amplitude
    : sim.eventType === 'join' ? 1.15
    : sim.eventType === 'follow' ? 1.1 : 1;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.018, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
        : settings.idle === 'shimmer'
          ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }; // phoenix hover on the breath

  const avatarPx = W * (JOIN.avatarDiameterPctWidth / 100) * s;
  const [avatarX, avatarY] = JOIN.avatarCenterPct;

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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(45,10,0,0.55))`,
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
        <BreathingGlow variant="gold" color={primary} intensity={glow} speed={speed}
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
          waves={reactionIntensity > 1.3 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color="#FBBF24" glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} cycleSec={RHYTHM_SEC} />
        <ShineSweep variant="gold" speed={speed} active={fxActive}
          emphasised={settings.idle === 'shimmer'}
          zone={{ left: '23%', top: '45%', width: '44%', height: '33%' }} />
        {settings.particles && (
          <IdentityParticles variant="gold" color={primary} accent={accent}
            speed={speed} active={fxActive} scale={s} />
        )}

        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: `${zoneLeft}%`, width: `${zoneRight - zoneLeft}%`,
            top: `${JOIN.textCenterYPct}%`,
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
              maxWidth: `${Math.min(640, zoneLane) / 16}em`,
              fontFamily: nameFont, fontWeight: 800,
              fontSize: `${4.4 * fontScale * nameFit}em`,
              lineHeight: isArabicName ? 1.35 : 1.15,
              paddingBottom: isArabicName ? '0.06em' : undefined,
              letterSpacing: isArabicName ? 0 : '0.035em',
              textShadow: `0 0 ${Math.round(28 * s)}px rgba(249,115,22,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(45,10,0,0.95)`,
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
              maxWidth: `${Math.min(650, zoneLane) / 16}em`,
              gap: '0.33em', marginTop: '0.23em',
              fontSize: `${2.5 * fontScale * subFit}em`,
              lineHeight: 1.25, color: accent,
              textShadow: `0 0 ${Math.round(18 * s)}px rgba(249,115,22,0.7), 0 2px 8px rgba(45,10,0,0.95)`,
            }}
          >
            <span className="flex shrink-0 items-center"
              style={{ gap: '0.23em', fontFamily: subtitleFont, fontWeight: 800, letterSpacing: 0 }}>
              {subtitle}
              <Flame aria-hidden="true" style={{
                width: '0.92em', height: '0.92em', color: '#FB923C',
                filter: `drop-shadow(0 0 ${Math.round(13 * s)}px rgba(249,115,22,0.9))`,
              }} />
            </span>
            {username && <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>•</span>}
            {username && (
              <bdi dir="ltr" className="min-w-0 truncate" style={{
                fontFamily: usernameFont, fontWeight: 700, letterSpacing: '0.02em',
                color: '#FED7AA', opacity: 0.95,
              }}>@{username}</bdi>
            )}
          </motion.div>
        </div>

        {settings.showAvatar !== false && (
          <AvatarRingPulse left={`${avatarX}%`} top={`${avatarY}%`} diameterPct={12.4}
            color={primary} speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div className="absolute z-10" style={{
            left: `${avatarX}%`, top: `${avatarY}%`, transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(249,115,22,0.55), 0 0 ${Math.round(24 * s)}px rgba(249,115,22,0.45)`,
          }}>
            <Avatar user={eventUser} size={avatarPx} shape="circle" />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
