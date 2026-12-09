import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz04-royal-throne-frame.webp';
import baseArtwork from '../../assets/dz04-royal-throne-base.webp';
import blueprintJson from './blueprints/dz04-royal-throne/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import {
  AvatarRingPulse, BreathingGlow, IdentityParticles, ShineSweep, revealProps,
} from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-04 — Royal Throne VIP Alert / تنبيه VIP: العرش الملكي
 *
 * Artwork-first flagship: royal throne with red velvet + curtain +
 * carpet (left), empty dark glass banner with gold filigree (centre),
 * ornate circular avatar ring with crown (right). Dynamic layers only:
 * VIP user's real avatar, name, @username, VIP badge and
 * «شكرًا لدعمك». Animation identity from
 * blueprints/dz04-royal-throne/animation-blueprint.json — crowns
 * activate/float, ruby cascade throne->avatar, metallic gold light
 * along measured rails, curtain sway (DESIGN-RULES §11).
 *
 * Measured on frame asset (1600×455): avatar slot centre 89% × 50%,
 * diameter 15% of width; banner text zone x 27%–71% (optical centre
 * 49%), glass y 36%–69%, text block centred y 52.5%.
 * Footprint: frame aspect 3.52 vs DZ-01 4.71 → rendered at 84% width
 * centred, height ≈1.12× DZ-01 (harmonized footprint §10).
 * Typography proportional: 1 unit = 1% frame width; name 4.6,
 * subtitle 2.6. Studio fontSize is a relative multiplier (15 = 100%).
 */

const W = 1600;
const H = 455;
const FOOTPRINT_WIDTH_PCT = 84;

export const RoyalThroneVipAlert: React.FC<{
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
  // Block ≈34% of frame height at 100%; keep inside glass y 22%–78%.
  const textOffsetY = clamp(
    settings.textOffsetYPct ?? 0,
    Math.max(-18, -28 + 17 * fontScale),
    Math.min(18, 28 - 17 * fontScale),
  );
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName =
    sim.displayName ||
    (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '') ||
    (sim.live ? 'بانتظار عضو VIP…' : 'اسم عضو VIP');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || ''))
    .replace(/^@+/, '');
  const subtitle = settings.subtitle || 'شكرًا لدعمك';

  const isArabicName = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? 704 - 2 * shiftPx : 704 - shiftPx; // x32–74%
  const nameFit = Math.max(0.35, Math.min(1.12,
    Math.min(680, zoneLane) / Math.max(1, [...displayName].length * (isArabicName ? 0.55 : 0.78) * 73.6 * fontScale)));
  const subChars = [...subtitle].length + (username ? [...username].length + 3 : 0);
  const subFit = Math.max(0.4, Math.min(1,
    Math.min(690, zoneLane) / Math.max(1, subChars * 0.5 * 41.6 * fontScale)));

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
      case 'pop': return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } };
      default: return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } }; // rise over clouds
    }
  }, [settings.entrance]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.4
    : sim.eventType === 'gift' ? gift.amplitude
    : sim.eventType === 'follow' ? 1.1 : 1.15;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: 0, scale: [1, 1.018, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
        : settings.idle === 'shimmer'
          ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }; // royal float

  const avatarPx = W * 0.144 * s;

  return (
    <motion.div
      ref={rootRef}
      dir="rtl"
      role="img"
      aria-label={`${displayName} — ${subtitle}`}
      initial={still ? false : entrance.initial}
      animate={entrance.animate}
      exit={{ opacity: 0, scale: 0.94, y: 10, transition: { duration: 0.35 / speed } }}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(45,5,5,0.6))`,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={bodyAnimate}
        transition={fxActive && settings.idle !== 'shimmer'
          ? { duration: 4.6 / speed, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.3 }}
      >
        <BreathingGlow variant="gold" color={primary} intensity={glow} speed={speed} active={fxActive} />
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
        <GemActivation blueprint={blueprint} color="#F43F5E" glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} />
        <ShineSweep variant="gold" speed={speed} active={fxActive}
          emphasised={settings.idle === 'shimmer'}
          zone={{ left: '25%', top: '34%', width: '50%', height: '38%' }} />
        {settings.particles && (
          <IdentityParticles variant="gold" color={primary} accent={accent}
            speed={speed} active={fxActive} scale={s} />
        )}

        <div
          className="absolute z-10 flex flex-col justify-center"
          style={{
            left: '27%', width: '44%', top: '48.5%',
            transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * (H / W)}em))`,
            alignItems: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            textAlign: textAlign === 'start' ? 'start' : textAlign === 'end' ? 'end' : 'center',
          }}
        >
          <motion.div
            {...revealProps(0, still, speed)}
            dir="ltr"
            className="flex items-center"
            style={{
              gap: '0.3em', marginBottom: '0.18em',
              padding: '0.14em 0.7em', borderRadius: 999,
              fontFamily: usernameFont, fontWeight: 800,
              fontSize: `${1.9 * Math.min(fontScale, 1.25)}em`, lineHeight: 1.1,
              letterSpacing: '0.22em', color: '#451A03',
              background: 'linear-gradient(135deg,#FDE68A,#F5B700 55%,#B45309)',
              border: `${Math.max(1, 2.5 * s)}px solid #FEF08A`,
              boxShadow: `0 0 ${Math.round(24 * s)}px rgba(245,183,0,0.75)`,
            }}
          >
            <Crown aria-hidden="true" style={{ width: '1em', height: '1em' }} />
            VIP
          </motion.div>
          <motion.div
            {...revealProps(0, still, speed)}
            dir="auto"
            className="truncate text-white"
            style={{
              maxWidth: `${Math.min(680, zoneLane) / 16}em`,
              fontFamily: nameFont, fontWeight: 800,
              fontSize: `${4.6 * fontScale * nameFit}em`,
              lineHeight: isArabicName ? 1.35 : 1.15,
              paddingBottom: isArabicName ? '0.06em' : undefined,
              letterSpacing: isArabicName ? 0 : '0.035em',
              textShadow: `0 0 ${Math.round(28 * s)}px rgba(245,183,0,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(45,5,5,0.95)`,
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
              maxWidth: `${Math.min(690, zoneLane) / 16}em`,
              gap: '0.33em', marginTop: '0.1em',
              fontSize: `${2.6 * fontScale * subFit}em`,
              lineHeight: 1.25, color: accent,
              textShadow: `0 0 ${Math.round(18 * s)}px rgba(225,29,72,0.7), 0 2px 8px rgba(45,5,5,0.95)`,
            }}
          >
            <span className="flex shrink-0 items-center"
              style={{ gap: '0.23em', fontFamily: subtitleFont, fontWeight: 800, letterSpacing: 0 }}>
              {subtitle}
              <Crown aria-hidden="true" style={{
                width: '0.92em', height: '0.92em', color: '#FDE68A',
                filter: `drop-shadow(0 0 ${Math.round(13 * s)}px rgba(251,191,36,0.9))`,
              }} />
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
          <AvatarRingPulse left="89%" top="50%" diameterPct={15} color={primary}
            speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div className="absolute z-10" style={{
            left: '89%', top: '50%', transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(245,183,0,0.55), 0 0 ${Math.round(24 * s)}px rgba(225,29,72,0.45)`,
          }}>
            <Avatar user={eventUser} size={avatarPx} shape="circle" />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
