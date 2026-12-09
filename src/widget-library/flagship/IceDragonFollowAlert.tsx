import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz01-ice-dragon-frame.webp';
import baseArtwork from '../../assets/dz01-ice-dragon-base.webp';
import blueprintJson from './blueprints/dz01-ice-dragon/animation-blueprint.json';
import { BlueprintElements, FrameEnergyPath, GemActivation, type AnimationBlueprint } from './elementAnimation';

const blueprint = blueprintJson as unknown as AnimationBlueprint;
import { AvatarRingPulse, BreathingGlow, EventReaction, IdentityParticles, ShineSweep, revealProps } from './animationLayers';

/**
 * DZ-01 — Ice Dragon Follow Alert / تنبيه متابع جديد: تنين الجليد
 *
 * Artwork-first flagship widget: a real generated ice-crystal frame
 * (wings, crown, gems, glass banner, circular avatar slot) is the base
 * layer; only the dynamic data is rendered on top — the event user's real
 * avatar clipped into the artwork's circular slot, display name, username
 * and Arabic subtitle inside the empty banner. This is the standard for
 * future flagship widgets: generated frame asset + dynamic layers.
 *
 * Measured on the cropped frame asset (1600×340):
 *  - avatar slot centre ≈ 81.3% × 55.6%, diameter ≈ 11.1% of width
 *    (52.3% of height)
 *  - empty banner text zone ≈ x 17.5%–69.5% (optical centre x = 43.5%);
 *    glass interior ≈ y 38%–74%, so the two-line text block is centred
 *    at y = 56% — the centre of the banner interior, not of the image.
 *  - typography (default / studio font = inherit): Latin name Orbitron 800,
 *    Arabic name Changa 800, Arabic subtitle Cairo/Almarai 800, @username
 *    Rajdhani 700. A studio-chosen font overrides name + subtitle.
 * Avatar is always the event user's real picture via the engine Avatar
 * component (initials fallback only when no real picture exists — never
 * the streamer's image, never a random/generated face).
 *
 * STANDING RULE (docs/widgets/DESIGN-RULES.md): font size is ALWAYS
 * proportional to the frame. All type is sized in frame units
 * (1 unit = 1% of frame width = 1cqw equivalent, measured via
 * ResizeObserver so it also works where container queries do not):
 * name 4.25, subtitle 2.44, badge 2.06. settings.fontSize is only a
 * relative multiplier (15 = 100%), never absolute px. The frame keeps
 * its locked 1600:340 aspect at every size — it is never stretched.
 */

const W = 1600;
const H = 340;

const formatCount = (n: number): string =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
      : `${Math.round(n)}`;

export const IceDragonFollowAlert: React.FC<{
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

  const s = width / W; // design-space scale: artwork + text scale together
  const u = width / 100; // 1 frame unit = 1% of frame width (1cqw equivalent)
  const primary = settings.primaryColor || '#38BDF8';
  const accent = settings.accentColor || '#E0F2FE';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  // Studio text controls, all proportional to the frame and clamped here
  // regardless of stored/imported values so text can never leave the
  // measured zone or distort the artwork.
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -12, 12); // % frame width
  const textAlign = settings.textAlign ?? 'center';
  const userFontScale = clamp(settings.fontSize / 15, 0.6, 1.4); // 15 = 100%
  const fontScale = userFontScale;
  // Vertical clamp tightens as the font grows: the two-line block is
  // ~42.8% of frame height at 100% (half = 21.4% × scale, centred at
  // y=56%), and it must stay within y 24%–84% of the frame — inside the
  // banner, clear of the rails/gems — at any size/offset combination.
  const textOffsetY = clamp(
    settings.textOffsetYPct ?? 0,
    Math.max(-18, -32 + 21.4 * fontScale),
    Math.min(18, 28 - 21.4 * fontScale),
  ); // % frame height, auto-clamped
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const hasEventUser = Boolean(sim.displayName || sim.lastUser);
  const displayName =
    sim.displayName ||
    (sim.lastUser ? sim.lastUser.replace(/^@/, '') : '') ||
    (sim.live ? 'بانتظار متابع جديد…' : 'اسم المتابع الجديد');
  const username = (sim.lastUser || (sim.live || hasEventUser ? '' : settings.username || '')).replace(
    /^@+/,
    '',
  );
  const subtitle = settings.subtitle || 'أصبح متابعًا لك';
  const followerCount =
    typeof sim.followerCount === 'number' && sim.followerCount > 0 ? sim.followerCount : undefined;

  // Auto-fit: estimate rendered width in design px (1600-wide space) and
  // shrink long names to fit the empty lane before truncation kicks in;
  // short names get a modest boost so the banner never looks empty.
  const isArabicEarly = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  // Lane shrinks as the user shifts text sideways, so the shifted content
  // still ends inside the measured zone x 17.5%–69.5% (832 design px).
  const shiftPx = Math.abs(textOffsetX) * 16;
  const zoneLane = textAlign === 'center' ? 832 - 2 * shiftPx : 832 - shiftPx;
  const nameLane = Math.min(followerCount !== undefined ? 516 : 732, zoneLane); // design px
  const nameCharW = isArabicEarly ? 0.55 : 0.78; // em per char, display fonts
  const nameFit = Math.max(
    0.35,
    Math.min(
      1.12,
      nameLane / Math.max(1, [...displayName].length * nameCharW * 68 * fontScale),
    ),
  );
  const subChars = [...subtitle].length + (username ? [...username].length + 3 : 0);
  const subLane = Math.min(799, zoneLane);
  const subFit = Math.max(
    0.4,
    Math.min(1, subLane / Math.max(1, subChars * 0.5 * 39 * fontScale)),
  );

  // Script-aware premium typography. Arabic must never get letter-spacing
  // (it breaks letter joining); Latin display names get a gaming feel.
  const isArabicName = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(displayName);
  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFont =
    customFont ??
    (isArabicName
      ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const subtitleFont = customFont ?? "'Cairo', 'Almarai', 'Changa', sans-serif";
  const usernameFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";

  const eventUser = useMemo(
    () => ({
      platform: 'unknown' as const,
      userId: sim.userId || username || 'preview',
      username,
      displayName,
      avatarUrl: sim.avatarUrl,
    }),
    [sim.userId, sim.avatarUrl, username, displayName],
  );

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideUp':
        return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
      case 'slideLeft':
        return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin':
        return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch':
        return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      default:
        return { initial: { opacity: 0, scale: 0.86, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 } };
    }
  }, [settings.entrance]);

  // Layered animation fitted to this design (DESIGN-RULES §9): calm ice —
  // breathing blue glow + icy shine + drifting frost sparkles compose
  // together; the studio idle choice adds body motion on top (float is
  // the DZ-01 default) instead of replacing the other layers.
  const fxActive = !still && settings.idle !== 'none';
  // Blueprint reaction intensity by real event kind (like = small pulse,
  // subscription = premium sequence, follow = full crystal activation).
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.35
    : sim.eventType === 'gift' ? 1.2 : 1;
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'float'
      ? { y: [0, -5, 0], scale: 1, rotateX: 0, rotateY: 0 }
      : settings.idle === 'pulse'
        ? { y: 0, scale: [1, 1.018, 1], rotateX: 0, rotateY: 0 }
        : settings.idle === 'tilt3d'
          ? { y: 0, scale: 1, rotateX: [0, 2.2, 0, -2.2, 0], rotateY: [0, -3, 0, 3, 0] }
          : { y: 0, scale: 1, rotateX: 0, rotateY: 0 };

  const avatarPx = W * 0.111 * s; // exactly the artwork slot, any size

  return (
    <motion.div
      ref={rootRef}
      dir="rtl"
      role="img"
      aria-label={`${displayName} — ${subtitle}`}
      initial={still ? false : entrance.initial}
      animate={entrance.animate}
      exit={{ opacity: 0, scale: 0.92, y: -12, transition: { duration: 0.32 / speed } }}
      transition={
        still
          ? { duration: 0 }
          : { duration: 0.55 / speed, type: 'spring', stiffness: 210, damping: 19 }
      }
      className="relative w-full select-none"
      style={{
        maxWidth: compact ? 560 : undefined,
        containerType: 'inline-size',
        fontSize: u, // 1em inside = 1% of frame width at any size
        aspectRatio: `${W} / ${H}`,
        perspective: 900,
        transform: compact
          ? undefined
          : `translate(${settings.offsetX ?? 0}px, ${settings.offsetY ?? 0}px) scale(${settings.scale}) rotate(${settings.rotation}deg)`,
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(2,10,30,0.55))`,
      }}
    >
    <motion.div
      className="absolute inset-0"
      style={{ transformStyle: 'preserve-3d' }}
      initial={false}
      animate={bodyAnimate}
      transition={fxActive && settings.idle !== 'shimmer'
        ? { duration: 3.8 / speed, repeat: Infinity, ease: 'easeInOut' }
        : { duration: 0.3 }}
    >
      <BreathingGlow variant="frost" color={primary} intensity={glow} speed={speed} active={fxActive} />
      {/* Real generated artwork frame (transparent background for OBS) */}
      <img
        src={baseArtwork}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 h-full w-full"
        style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }}
      />

      {/* Blueprint element layers: crystal wings/crown/gems move about
          their own joints (masked original artwork over erased base). */}
      <BlueprintElements src={frameArtwork} blueprint={blueprint}
        opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
        speed={speed} reactionKey={sim.pulseKey} intensity={reactionIntensity}
        eventActive={hasEventUser} />
      <FrameEnergyPath blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        waves={reactionIntensity > 1.3 ? 2 : 1} />
      <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        particles={settings.particles} />
      <ShineSweep variant="frost" speed={speed} active={fxActive} emphasised={settings.idle === 'shimmer'}
        zone={{ left: '15%', top: '30%', width: '57%', height: '50%' }} />
      {settings.particles && (
        <IdentityParticles variant="frost" color={primary} accent={accent} speed={speed} active={fxActive} scale={s} />
      )}
      {/* Per-follow reaction (§11): glow wave around frame, wing-tip frost,
          hearts by the avatar, gem glints — replays on each pulseKey. */}
      <EventReaction variant="frost" color={primary} accent={accent}
        glowIntensity={glow} speed={speed} active={fxActive}
        particles={settings.particles} reactionKey={sim.pulseKey} scale={s}
        aspect={H / W} avatarLeft={81.3} avatarTop={55.6} avatarDiamPct={11.1}
        avatarVisible={settings.showAvatar !== false} wave={false} />

      {/* Follower-count badge — only when a real count was supplied.
          Fully inside the banner glass (interior starts ≈x 17.5%, y 38%):
          left 18.4% / top 40.5%, clear of the left wing and top rail. */}
      {followerCount !== undefined && (
        <motion.div
          {...revealProps(2, still, speed)}
          dir="ltr"
          className="absolute z-10 flex items-center text-white"
          style={{
            left: '18.4%',
            top: '40.5%',
            fontFamily: usernameFont,
            fontWeight: 700,
            letterSpacing: '0.02em',
            gap: '0.27em',
            padding: '0.16em 0.5em',
            borderRadius: 999,
            fontSize: `${2.0625 * Math.min(userFontScale, 1.3)}em`, // 2.06cqw of frame width
            lineHeight: 1.1,
            background: 'linear-gradient(135deg, rgba(2,20,60,0.92), rgba(8,60,140,0.85))',
            border: `${Math.max(1, 3 * s)}px solid ${primary}`,
            boxShadow: `0 0 ${Math.round(26 * s)}px ${primary}99, inset 0 0 ${Math.round(16 * s)}px rgba(56,189,248,0.45)`,
          }}
        >
          <span
            className="rounded-full bg-red-500"
            style={{ width: '0.55em', height: '0.55em', boxShadow: '0 0 0.3em #ef4444' }}
          />
          {formatCount(followerCount)}
        </motion.div>
      )}

      {/*
        Dynamic text inside the artwork's empty banner.
        Zone x 17.5%–69.5% → block left 17.5% + width 52% puts its centre
        exactly on the optical centre x = 43.5%. Glass interior y ≈38%–74%
        → block centred at y = 56%. Name max-width keeps long names clear
        of the follower badge (left) and avatar slot (right).
      */}
      <div
        className="absolute z-10 flex flex-col justify-center"
        style={{
          left: '17.5%',
          width: '52%',
          top: '56%',
          // Proportional shift: 1em = 1% frame width; 1% frame height =
          // 0.2125em (340/1600). Never fixed px, frame never distorts.
          transform: `translate(${textOffsetX}em, calc(-50% + ${textOffsetY * 0.2125}em))`,
          alignItems:
            textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
          textAlign: textAlign === 'start' ? 'start' : textAlign === 'end' ? 'end' : 'center',
        }}
      >
        <motion.div
          {...revealProps(0, still, speed)}
          dir="auto"
          className="truncate text-white"
          style={{
            // With the follower badge present, narrow the name lane so even a
            // truncated long name can never slide underneath the badge.
            maxWidth: `${nameLane / 16}em`, // lane in frame units, shrinks with shift
            fontFamily: nameFont,
            fontWeight: 800,
            fontSize: `${4.25 * fontScale * nameFit}em`, // 4.25cqw × relative × auto-fit
            // Changa ascenders/descenders need more room or truncate clips them.
            lineHeight: isArabicName ? 1.35 : 1.15,
            paddingBottom: isArabicName ? '0.06em' : undefined,
            letterSpacing: isArabicName ? 0 : '0.035em',
            textShadow: `0 0 ${Math.round(28 * s)}px rgba(56,189,248,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(0,10,40,0.95)`,
          }}
        >
          <bdi>{displayName}</bdi>
        </motion.div>
        {/*
          One balanced centred group, read right→left in RTL:
          «أصبح متابعًا لك ❤» (heart glued to the Arabic phrase) • @username.
          Username is bidi-isolated so it never reorders the Arabic text.
        */}
        <motion.div
          {...revealProps(1, still, speed)}
          dir="rtl"
          className="flex items-center"
          style={{
            justifyContent:
              textAlign === 'start' ? 'flex-start' : textAlign === 'end' ? 'flex-end' : 'center',
            maxWidth: `${subLane / 16}em`,
            gap: '0.33em',
            marginTop: '0.23em',
            fontSize: `${2.4375 * fontScale * subFit}em`, // 2.44cqw of frame width
            lineHeight: 1.25,
            color: accent,
            textShadow: `0 0 ${Math.round(18 * s)}px rgba(56,189,248,0.7), 0 2px 8px rgba(0,10,40,0.95)`,
          }}
        >
          <span
            className="flex shrink-0 items-center"
            style={{
              gap: '0.23em',
              fontFamily: subtitleFont,
              fontWeight: 800,
              letterSpacing: 0,
            }}
          >
            {subtitle}
            <Heart
              aria-hidden="true"
              style={{
                width: '0.92em',
                height: '0.92em',
                color: '#FB7185',
                fill: '#F43F5E',
                filter: `drop-shadow(0 0 ${Math.round(13 * s)}px rgba(244,63,94,0.9))`,
              }}
            />
          </span>
          {username && (
            <span aria-hidden="true" style={{ opacity: 0.55, fontFamily: usernameFont }}>
              •
            </span>
          )}
          {username && (
            <bdi
              dir="ltr"
              className="min-w-0 truncate"
              style={{
                fontFamily: usernameFont,
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: '#BAE6FD',
                opacity: 0.95,
              }}
            >
              @{username}
            </bdi>
          )}
        </motion.div>
      </div>

      {settings.showAvatar !== false && (
        <AvatarRingPulse left="81.3%" top="55.6%" diameterPct={11.1} color={primary}
          speed={speed} active={fxActive} scale={s} />
      )}
      {/* Real event-user avatar clipped into the artwork's circular slot */}
      {settings.showAvatar !== false && (
        <div
          className="absolute z-10"
          style={{
            left: '81.3%',
            top: '55.6%',
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(56,189,248,0.55), 0 0 ${Math.round(24 * s)}px rgba(56,189,248,0.45)`,
          }}
        >
          <Avatar user={eventUser} size={avatarPx} shape="circle" />
        </div>
      )}
    </motion.div>
    </motion.div>
  );
};
