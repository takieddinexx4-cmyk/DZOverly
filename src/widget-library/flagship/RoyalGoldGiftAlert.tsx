import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz02-royal-gold-gift-frame.webp';
import baseArtwork from '../../assets/dz02-royal-gold-base.webp';
import blueprintJson from './blueprints/dz02-royal-gold/animation-blueprint.json';
import { BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor, type AnimationBlueprint } from './elementAnimation';

const blueprint = blueprintJson as unknown as AnimationBlueprint;
import { AvatarRingPulse, BreathingGlow, EventReaction, IdentityParticles, ShineSweep, revealProps } from './animationLayers';

/**
 * DZ-02 — Royal Gold Gift Alert / تنبيه الهدية: الذهب الملكي
 * Artwork-first flagship (docs/widgets/DESIGN-RULES.md): generated royal-gold
 * frame (gift box, red ribbon, wings, crown, circular avatar slot) is the
 * base; dynamic layers only — sender's real avatar, name, Arabic gift line.
 * Measured on cropped asset (1600×521): avatar slot centre ≈77.5%×55.5%,
 * diameter ≈17.8% of width (54.8% of height); empty text zone x≈26.5%–65.5%
 * (optical centre 46%), glass interior y≈35%–80%, text centred y=57.5%.
 * Typography proportional to frame (1 unit = 1% frame width): name 5.2,
 * subtitle 2.75, badge 2.3. settings.fontSize = relative multiplier (15=100%).
 * Footprint harmonization (DESIGN-RULES §10): this frame's aspect (3.07)
 * is much taller than DZ-01's (4.71), so at equal container width it
 * rendered ~53% taller and dominated. The root therefore renders at
 * 74% of container width, centred, aspect locked: height becomes
 * 0.74×521/1600 ≈ 1.13× DZ-01's height at the same placement, and all
 * proportional text/avatar scaling follows automatically. Base font
 * units were raised (4.4→5.2) so absolute text size stays close to
 * DZ-01's despite the narrower footprint. User scale still multiplies.
 * Real avatar only; coins badge only when a real gift value was supplied.
 */
const W = 1600;
const H = 521;
/** Root width as % of container — harmonizes height with DZ-01 (§10). */
const FOOTPRINT_WIDTH_PCT = 74;
const formatCount = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K` : `${Math.round(n)}`;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export const RoyalGoldGiftAlert: React.FC<{
  settings: LibraryWidgetSettings; sim: SimEventState; compact?: boolean;
}> = ({ settings, sim, compact = false }) => {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(960);
  const [giftImgOk, setGiftImgOk] = useState(true);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setWidth(el.getBoundingClientRect().width || 960);
    const ro = new ResizeObserver((e) => { const w = e[0]?.contentRect.width; if (w) setWidth(w); });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const s = width / W;
  const u = width / 100;
  const primary = settings.primaryColor || '#F5B700';
  const accent = settings.accentColor || '#FEF08A';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -12, 12);
  const textAlign = settings.textAlign ?? 'center';
  const userFontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  const fontScale = userFontScale;
  // Block ≈30% of frame height at 100%; keep within y 32%–83%.
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0,
    Math.max(-18, -25.5 + 15 * fontScale), Math.min(18, 25.5 - 15 * fontScale));
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName = sim.displayName || (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '')
    || (sim.live ? 'بانتظار هدية…' : 'اسم مرسل الهدية');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || '')).replace(/^@+/, '');
  const giftName = sim.giftName?.trim() || undefined;
  const giftCount = typeof sim.giftCount === 'number' && sim.giftCount > 0 ? Math.round(sim.giftCount) : undefined;
  const giftCoins = typeof sim.giftCoins === 'number' && sim.giftCoins > 0 ? sim.giftCoins : undefined;
  const giftImageUrl = sim.giftImageUrl && /^https:\/\//i.test(sim.giftImageUrl) && giftImgOk ? sim.giftImageUrl : undefined;
  const subtitle = settings.subtitle || 'أرسل لك هدية';

  const isArabicName = ARABIC.test(displayName);
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? 624 - 2 * shiftPx : 624 - shiftPx;
  const nameLane = Math.min(giftCoins !== undefined ? 470 : 600, zoneLane);
  const nameFit = Math.max(0.35, Math.min(1.12,
    nameLane / Math.max(1, [...displayName].length * (isArabicName ? 0.55 : 0.78) * 83.2 * fontScale)));
  const subText = `${subtitle} ${giftName ?? ''} ${giftCount ? `×${giftCount}` : ''} ${username}`;
  const subFit = Math.max(0.4, Math.min(1,
    Math.min(610, zoneLane) / Math.max(1, [...subText].length * 0.60 * 44 * fontScale)));

  const customFont = settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFont = customFont ?? (isArabicName ? "'Changa', 'Cairo', 'Almarai', sans-serif" : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const subtitleFont = customFont ?? "'Cairo', 'Almarai', 'Changa', sans-serif";
  const usernameFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";
  const eventUser = useMemo(() => ({
    platform: 'unknown' as const, userId: sim.userId || username || 'preview',
    username, displayName, avatarUrl: sim.avatarUrl,
  }), [sim.userId, sim.avatarUrl, username, displayName]);

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideUp': return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
      case 'slideLeft': return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      default: return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } };
    }
  }, [settings.entrance]);
  // Layered animation fitted to this design (DESIGN-RULES §9): festive
  // royal gold — stronger breathing gold glow + celebratory shine +
  // rising golden dust + gift-side burst compose together; studio idle
  // adds body motion on top (pulse is the DZ-02 default).
  const fxActive = !still && settings.idle !== 'none';
  // Blueprint gift scaling: level 1-5 from the REAL giftCoins value only
  // (no value = level 1). Like = small pulse, subscription = premium.
  const giftLevel = giftLevelFor(blueprint, giftCoins);
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.3
    : sim.eventType === 'follow' ? 0.7 : giftLevel.amplitude;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'float'
      ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
      : settings.idle === 'pulse'
        ? { y: 0, scale: [1, 1.02, 1], rotateX: 0, rotateY: 0 }
        : settings.idle === 'tilt3d'
          ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };
  const avatarPx = W * 0.172 * s;

  return (
    <motion.div ref={rootRef} dir="rtl" role="img"
      aria-label={`${displayName} — ${subtitle}${giftName ? ` ${giftName}` : ''}`}
      initial={still ? false : entrance.initial} animate={entrance.animate}
      exit={{ opacity: 0, scale: 0.92, y: -12, transition: { duration: 0.32 / speed } }}
      transition={still ? { duration: 0 }
        : { duration: 0.55 / speed, type: 'spring', stiffness: 210, damping: 19 }}
      className="relative mx-auto select-none"
      style={{
        width: `${FOOTPRINT_WIDTH_PCT}%`, maxWidth: compact ? Math.round(560 * FOOTPRINT_WIDTH_PCT / 100) : undefined,
        containerType: 'inline-size', fontSize: u,
        aspectRatio: `${W} / ${H}`, perspective: 900,
        transform: compact ? undefined
          : `translate(${settings.offsetX ?? 0}px, ${settings.offsetY ?? 0}px) scale(${settings.scale}) rotate(${settings.rotation}deg)`,
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(30,16,2,0.55))`,
      }}>
    <motion.div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}
      initial={false} animate={bodyAnimate}
      transition={fxActive && settings.idle !== 'shimmer'
        ? { duration: 3.0 / speed, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}>
      <BreathingGlow variant="gold" color={primary} intensity={glow} speed={speed} active={fxActive} />
      <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
        className="absolute inset-0 h-full w-full"
        style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }} />
      {/* Blueprint element layers: gift box bounces about its base, wing
          expands, crown floats — masked original artwork over erased base,
          amplitude/duration scaled by gift level. */}
      <BlueprintElements src={frameArtwork} blueprint={blueprint}
        opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
        speed={speed} reactionKey={sim.pulseKey} intensity={reactionIntensity}
        durationMultiplier={giftLevel.durationMultiplier}
        eventActive={hasEventUser} />
      <FrameEnergyPath blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        waves={giftLevel.waves} />
      <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        particles={settings.particles} />
      <ShineSweep variant="gold" speed={speed} active={fxActive} emphasised={settings.idle === 'shimmer'}
        zone={{ left: '27%', top: '32%', width: '38%', height: '52%' }} />
      {settings.particles && (
        <IdentityParticles variant="gold" color={primary} accent={accent} speed={speed} active={fxActive} scale={s} />
      )}
      {/* Per-gift reaction (§11): gold glow wave around frame, coins from
          the gift box, crown/gem glints, avatar flare; tier from the real
          giftCoins value when present (no value → base tier, nothing faked). */}
      <EventReaction variant="gold" color={primary} accent={accent}
        glowIntensity={glow} speed={speed} active={fxActive}
        particles={settings.particles} reactionKey={sim.pulseKey} scale={s}
        aspect={H / W} avatarLeft={77.5} avatarTop={55.5} avatarDiamPct={17.8}
        avatarVisible={settings.showAvatar !== false}
        tier={giftLevel.level >= 4 ? 3 : giftLevel.level >= 2 ? 2 : 1}
        wave={false} coinCountOverride={giftLevel.coinParticles} />
      {giftCoins !== undefined && (
        <motion.div {...revealProps(2, still, speed)} dir="ltr" className="absolute z-10 flex items-center text-white"
          style={{ left: '27.2%', top: '37%', fontFamily: usernameFont, fontWeight: 700,
            letterSpacing: '0.02em', gap: '0.27em', padding: '0.16em 0.5em', borderRadius: 999,
            fontSize: `${2.3 * Math.min(userFontScale, 1.3)}em`, lineHeight: 1.1,
            background: 'linear-gradient(135deg, rgba(60,36,2,0.94), rgba(146,90,8,0.88))',
            border: `${Math.max(1, 3 * s)}px solid ${primary}`,
            boxShadow: `0 0 ${Math.round(26 * s)}px ${primary}99, inset 0 0 ${Math.round(16 * s)}px rgba(245,183,0,0.45)` }}>
          <span aria-hidden="true">🪙</span>{formatCount(giftCoins)}
        </motion.div>
      )}
      <div className="absolute z-10 flex flex-col justify-center"
        style={{ left: '26.5%', width: '39%', top: '57.5%',
          transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * 0.3256}em))`,
          alignItems: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
          textAlign: textAlign === 'start' ? 'start' : textAlign === 'end' ? 'end' : 'center' }}>
        <motion.div {...revealProps(0, still, speed)} dir="auto" className="truncate text-white"
          style={{ maxWidth: `${nameLane / 16}em`, fontFamily: nameFont, fontWeight: 800,
            fontSize: `${5.2 * fontScale * nameFit}em`, lineHeight: isArabicName ? 1.35 : 1.15,
            paddingBottom: isArabicName ? '0.06em' : undefined,
            letterSpacing: isArabicName ? 0 : '0.035em',
            textShadow: `0 0 ${Math.round(28 * s)}px rgba(245,183,0,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(40,20,0,0.95)` }}>
          <bdi>{displayName}</bdi>
        </motion.div>
        <motion.div {...revealProps(1, still, speed)} dir="rtl" className="flex items-center"
          style={{ justifyContent: textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            maxWidth: `${Math.min(610, zoneLane) / 16}em`, gap: '0.33em', marginTop: '0.23em',
            fontSize: `${2.75 * fontScale * subFit}em`, lineHeight: 1.25, color: accent,
            textShadow: `0 0 ${Math.round(18 * s)}px rgba(245,183,0,0.7), 0 2px 8px rgba(40,20,0,0.95)` }}>
          <span className="flex shrink-0 items-center" style={{ gap: '0.23em', fontFamily: subtitleFont, fontWeight: 800, letterSpacing: 0 }}>
            {subtitle} <span aria-hidden="true">🎁</span>
          </span>
          {giftName && (
            <span className="flex shrink-0 items-center" style={{ gap: '0.23em', fontFamily: usernameFont, fontWeight: 700, color: '#FDE68A' }}>
              {giftImageUrl && <img src={giftImageUrl} alt="" onError={() => setGiftImgOk(false)}
                style={{ width: '1.15em', height: '1.15em', objectFit: 'contain' }} />}
              <bdi dir="auto" className="truncate">{giftName}{giftCount ? ` ×${giftCount}` : ''}</bdi>
            </span>
          )}
          {username && <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>•</span>}
          {username && (
            <bdi dir="ltr" className="min-w-0 truncate"
              style={{ fontFamily: usernameFont, fontWeight: 700, letterSpacing: '0.02em', color: '#FEF3C7', opacity: 0.95 }}>
              @{username}
            </bdi>
          )}
        </motion.div>
      </div>
      {settings.showAvatar !== false && (
        <AvatarRingPulse left="77.5%" top="55.5%" diameterPct={17.8} color={primary}
          speed={speed} active={fxActive} scale={s} />
      )}
      {settings.showAvatar !== false && (
        <div className="absolute z-10" style={{ left: '77.5%', top: '55.5%', transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(245,183,0,0.55), 0 0 ${Math.round(24 * s)}px rgba(245,183,0,0.45)` }}>
          <Avatar user={eventUser} size={avatarPx} shape="circle" />
        </div>
      )}
    </motion.div>
    </motion.div>
  );
};
