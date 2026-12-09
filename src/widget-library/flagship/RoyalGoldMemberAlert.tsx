import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz15-royal-gold-member-frame.webp';
import baseArtwork from '../../assets/dz15-royal-gold-member-base.webp';
import blueprintJson from './blueprints/dz15-royal-gold-member/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import {
  AvatarRingPulse, BreathingGlow, IdentityParticles, ShineSweep, revealProps,
} from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-15 — Royal Gold Member / عضو الذهب الملكي
 *
 * Artwork-first flagship: generated black-luxury frame — empty black
 * marble glass banner with polished gold border, gold laurel branches
 * left and around the avatar ring, regal gold crown on the banner top,
 * gold ribbon bow, empty gold circular avatar ring (right). Dynamic
 * layers only: the real member/subscriber avatar, name, @username and
 * «عضو ملكي» / «شكرًا لدعمك». Animation identity from
 * blueprints/dz15-royal-gold-member/animation-blueprint.json — one
 * harmonized 3.6s royal rhythm: laurel leaves illuminate in sequence,
 * the crown activates in answer, metallic light travels the measured
 * banner border into the avatar ring (DESIGN-RULES §11). Geometry
 * below is consumed from the blueprint.
 *
 * Measured on frame asset (1600×600): avatar centre 78.9% × 56.5%,
 * inner diameter ~16.3% of width (display 15.8%); banner glass
 * x 13.5%–67%, y 32%–86%; text zone x 17%–64%, centre y 56.5%.
 * Footprint: frame aspect 2.67 vs DZ-01 4.71 → rendered at 64% width
 * centred, height ≈1.13× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width; name 4.2,
 * member line 2.4. Studio fontSize is a relative multiplier (15 = 100%).
 */

const W = 1600;
const H = 600;
const FOOTPRINT_WIDTH_PCT = 64;
const MEMBER = blueprint.member ?? {
  avatarCenterPct: [78.9, 56.5] as [number, number],
  avatarDiameterPctWidth: 15.8,
  textZoneXPct: [17, 64] as [number, number],
  textCenterYPct: 56.5,
};
const RHYTHM_SEC = blueprint.memberRhythm?.durationSec ?? 3.6;

export const RoyalGoldMemberAlert: React.FC<{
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
  const primary = settings.primaryColor || '#F5B700';
  const accent = settings.accentColor || '#FEF08A';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -12, 12);
  const textAlign = settings.textAlign ?? 'center';
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Block ≈24% of frame height at 100%; keep inside glass y 32%–86%.
  const textOffsetY = clamp(
    settings.textOffsetYPct ?? 0,
    Math.max(-18, -(24.5 - 12 * fontScale)),
    Math.min(18, 29.5 - 12 * fontScale),
  );
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName =
    sim.displayName ||
    (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '') ||
    (sim.live ? 'بانتظار عضو ملكي جديد…' : 'اسم العضو الملكي');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || ''))
    .replace(/^@+/, '');
  const memberLabel = settings.title || 'عضو ملكي';
  const subtitle = settings.subtitle || 'شكرًا لدعمك';

  const [zoneLeft, zoneRight] = MEMBER.textZoneXPct;
  const zoneWidthPx = (zoneRight - zoneLeft) * 16; // % of 1600
  const isArabicName = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? zoneWidthPx - 2 * shiftPx : zoneWidthPx - shiftPx;
  const nameFit = Math.max(0.35, Math.min(1.12,
    Math.min(720, zoneLane) / Math.max(1, [...displayName].length * (isArabicName ? 0.55 : 0.78) * 67.2 * fontScale)));
  const subChars = [...memberLabel].length + [...subtitle].length
    + (username ? [...username].length + 3 : 0) + 3;
  const subFit = Math.max(0.4, Math.min(1,
    Math.min(730, zoneLane) / Math.max(1, subChars * 0.58 * 38.4 * fontScale)));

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
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.35
    : sim.eventType === 'gift' ? gift.amplitude
    : sim.eventType === 'follow' ? 1.1 : 1;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.015, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
        : settings.idle === 'shimmer'
          ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -4, 0], scale: 1, rotateX: 0, rotateY: 0 }; // slow royal hover on the beat

  const avatarPx = W * (MEMBER.avatarDiameterPctWidth / 100) * s;
  const [avatarX, avatarY] = MEMBER.avatarCenterPct;

  return (
    <motion.div
      ref={rootRef}
      dir="rtl"
      role="img"
      aria-label={`${displayName} — ${memberLabel} — ${subtitle}`}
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
          zone={{ left: '15%', top: '34%', width: '50%', height: '50%' }} />
        {settings.particles && (
          <IdentityParticles variant="gold" color={primary} accent={accent}
            speed={speed} active={fxActive} scale={s} />
        )}

        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: `${zoneLeft}%`, width: `${zoneRight - zoneLeft}%`,
            top: `${MEMBER.textCenterYPct}%`,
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
              maxWidth: `${Math.min(720, zoneLane) / 16}em`,
              fontFamily: nameFont, fontWeight: 800,
              fontSize: `${4.2 * fontScale * nameFit}em`,
              lineHeight: isArabicName ? 1.35 : 1.15,
              paddingBottom: isArabicName ? '0.06em' : undefined,
              letterSpacing: isArabicName ? 0 : '0.035em',
              textShadow: `0 0 ${Math.round(26 * s)}px rgba(245,183,0,0.8), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(0,0,0,0.95)`,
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
              maxWidth: `${Math.min(730, zoneLane) / 16}em`,
              gap: '0.33em', marginTop: '0.23em',
              fontSize: `${2.4 * fontScale * subFit}em`,
              lineHeight: 1.25, color: accent,
              textShadow: `0 0 ${Math.round(18 * s)}px rgba(245,183,0,0.7), 0 2px 8px rgba(0,0,0,0.95)`,
            }}
          >
            <span className="flex shrink-0 items-center"
              style={{ gap: '0.23em', fontFamily: subtitleFont, fontWeight: 800, letterSpacing: 0 }}>
              {memberLabel}
              <Crown aria-hidden="true" style={{
                width: '0.95em', height: '0.95em', color: '#F5B700',
                filter: `drop-shadow(0 0 ${Math.round(13 * s)}px rgba(245,183,0,0.9))`,
              }} />
            </span>
            <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>•</span>
            <span className="shrink-0" style={{ fontFamily: subtitleFont, fontWeight: 700, letterSpacing: 0 }}>
              {subtitle}
            </span>
            {username && <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>•</span>}
            {username && (
              <bdi dir="ltr" className="min-w-0 truncate" style={{
                fontFamily: usernameFont, fontWeight: 700, letterSpacing: '0.02em',
                color: '#FDE68A', opacity: 0.95,
              }}>@{username}</bdi>
            )}
          </motion.div>
        </div>

        {settings.showAvatar !== false && (
          <AvatarRingPulse left={`${avatarX}%`} top={`${avatarY}%`} diameterPct={16.4}
            color={primary} speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div className="absolute z-10" style={{
            left: `${avatarX}%`, top: `${avatarY}%`, transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(245,183,0,0.5), 0 0 ${Math.round(24 * s)}px rgba(245,183,0,0.45)`,
          }}>
            <Avatar user={eventUser} size={avatarPx} shape="circle" />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
