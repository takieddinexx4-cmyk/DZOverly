import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Gamepad2 } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import frameArtwork from '../../assets/dz13-gaming-hud-frame.webp';
import baseArtwork from '../../assets/dz13-gaming-hud-base.webp';
import blueprintJson from './blueprints/dz13-gaming-hud/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { AvatarRingPulse, BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-13 — Gaming HUD / واجهة الألعاب
 *
 * Artwork-first flagship: original glossy 3D cyberpunk cat-ear gaming
 * headphones (left, neon purple cat ears, ear cups with circuit disc,
 * mic boom), empty neon-ring avatar slot, and a wide angular dark
 * violet glass HUD banner with neon purple/magenta edges, cyan circuit
 * traces and three completely empty glass plates. No text/people/logos
 * baked in; dynamic layers only: configured streamer name/@handle
 * (name plate), configured game (game plate), configured status
 * (status plate), and the streamer's initial in the avatar ring.
 *
 * Real configured data only: name = settings.title (fallback the
 * streamer's own @username handle), game = settings.gameTitle,
 * status = settings.streamStatus — all set in the studio and carried
 * in the OBS URL. A viewer's/event avatar or name is NEVER substituted
 * for the streamer's identity. Live mode with nothing configured shows
 * empty plates/ring with a setup hint and invents nothing; non-live
 * preview unconfigured shows a labelled SIMULATED Arabic identity.
 * Real events only react: gift = bass drop scaled by real gift value,
 * follow/subscribe = cat-ear sequence + circuit, like = soft pulse.
 *
 * Animation identity from blueprints/dz13-gaming-hud/
 * animation-blueprint.json — ONE harmonized 2.4s gaming beat: left cat
 * ear glows, right cat ear answers, both ear cups pulse together like
 * bass, neon circuit energy travels the measured banner outline and
 * around the avatar ring (one circuit per two beats), circuit nodes
 * glint in sequence.
 *
 * Measured on frame asset (1600x640): headphones x1.5%-28.5%; avatar
 * ring centre 34.4%x49%, avatar rendered at 15.6% of frame width;
 * name plate x45%-92.2% y23.5%-43%; game plate x45%-68.4% and status
 * plate x69.7%-92.2%, both y48.5%-76.5%. Footprint: aspect 2.50
 * rendered at 64% width centred, height approx 1.21x DZ-01.
 * Typography proportional: 1 unit = 1% frame width; long Arabic /
 * Latin values shrink to fit their plate, never distorting the frame.
 */

const W = 1600;
const H = 640;
const FOOTPRINT_WIDTH_PCT = 64;
const RHYTHM_SEC = blueprint.gamingRhythm?.durationSec ?? 2.4;
const AVATAR_CX = blueprint.hud?.avatarCenterPct?.[0] ?? 34.4;
const AVATAR_CY = blueprint.hud?.avatarCenterPct?.[1] ?? 49;
const AVATAR_DIAM_PCT = blueprint.hud?.avatarDiameterPctWidth ?? 15.6;
const NAME_X = blueprint.hud?.namePlateXPct ?? [47, 90.2];
const GAME_X = blueprint.hud?.gamePlateXPct ?? [47, 66.4];
const STATUS_X = blueprint.hud?.statusPlateXPct ?? [71.7, 90.2];
const NAME_CY = blueprint.hud?.nameCenterYPct ?? 33.3;
const LOWER_CY = blueprint.hud?.lowerCenterYPct ?? 62.5;

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

const SIMULATED_IDENTITY = {
  name: 'سارة اللاعبة (محاكاة)',
  handle: '@sara_gamer_sim',
  game: 'لعبة المغامرات الكبرى',
  status: 'مباشر الآن — انضموا للعب 🎮',
};

export const GamingHud: React.FC<{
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
  // Clamped so text stays inside the measured plates.
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -2, 2);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -3, 3);
  const textAlign = settings.textAlign ?? 'center';
  const still = reduceMotion || sim.paused || settings.idle === 'none';
  const speed = Math.max(0.4, settings.speed || 1);

  // Configured streamer identity only (see header).
  const configuredName = (settings.title || '').trim();
  const rawHandle = (settings.username || '').trim();
  const handle = rawHandle && rawHandle !== '@username'
    ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`) : '';
  const configuredGame = (settings.gameTitle || '').trim();
  const configuredStatus = (settings.streamStatus || '').trim();
  const configured = Boolean(configuredName || handle || configuredGame || configuredStatus);
  const simulatedIdentity = !configured && !sim.live;
  const waiting = !configured && Boolean(sim.live);

  const name = configuredName || (simulatedIdentity ? SIMULATED_IDENTITY.name : '');
  const handleText = handle || (simulatedIdentity ? SIMULATED_IDENTITY.handle : '');
  const game = configuredGame || (simulatedIdentity ? SIMULATED_IDENTITY.game : '');
  const status = configuredStatus || (simulatedIdentity ? SIMULATED_IDENTITY.status : '');
  const displayName = name || handleText;
  const simulated = simulatedIdentity || Boolean(sim.simulated);
  const initial = [...displayName.replace(/^@/, '')][0]?.toUpperCase() || '';

  const nameArabic = ARABIC.test(displayName);
  const gameArabic = ARABIC.test(game);
  const statusArabic = ARABIC.test(status);

  // Proportional fit: shrink (never distort the frame) so long values
  // stay inside their measured plate.
  const fitLine = (text: string, zoneEm: number, baseEm: number, perChar: number) =>
    clamp(zoneEm / Math.max(1, [...text].length * perChar * baseEm * fontScale), 0.38, 1.05);
  const nameZone = NAME_X[1] - NAME_X[0] - Math.abs(textOffsetX);
  const nameFit = fitLine(displayName, nameZone, 3.9, nameArabic ? 0.58 : 0.62);
  const handleFit = fitLine(handleText, nameZone, 2.1, 0.55);
  const gameZone = GAME_X[1] - GAME_X[0] - Math.abs(textOffsetX);
  const statusZone = STATUS_X[1] - STATUS_X[0] - Math.abs(textOffsetX);
  // Lower plates: up to two lines, fit by total capacity.
  const fitBlock = (text: string, zoneEm: number, baseEm: number, arabic: boolean) => {
    const perChar = arabic ? 0.60 : 0.70;
    // Two wrapped lines (0.85 word-wrap efficiency), icon reserved.
    const available = Math.max(6, zoneEm - 3.2) * 2 * 0.85;
    return clamp(available
      / Math.max(1, [...text].length * perChar * baseEm * fontScale), 0.34, 1.05);
  };
  const gameFit = fitBlock(game, gameZone, 3.1, gameArabic);
  const statusFit = fitBlock(status, statusZone, 3.1, statusArabic);
  const waitingFit = fitLine('أضف اسمك ولعبتك من الاستوديو', nameZone, 2.8, 0.58);

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const arabicFont = "'Changa', 'Cairo', 'Almarai', sans-serif";
  const latinFont = "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif";
  const nameFont = customFont ?? (nameArabic ? arabicFont : latinFont);
  const gameFont = customFont ?? (gameArabic ? arabicFont : latinFont);
  const statusFont = customFont
    ?? (statusArabic ? "'Cairo', 'Almarai', 'Changa', sans-serif" : "'Exo 2', 'Rajdhani', sans-serif");
  const handleFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideUp': return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      case 'pop': return { initial: { opacity: 0, scale: 0.86, y: 12 }, animate: { opacity: 1, scale: 1, y: 0 } };
      default: return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
    }
  }, [settings.entrance]);

  const fxActive = !still;
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const isPremiumEvent = sim.eventType === 'subscribe' || sim.eventType === 'member';
  const reactionIntensity = isPremiumEvent ? 1.25
    : sim.eventType === 'gift' ? gift.amplitude
    : sim.eventType === 'follow' ? 1.1
    : sim.eventType === 'like' ? 0.55 : 0.85;
  const eventActive = Boolean(sim.eventType);
  // Gentle body motion on the same beat; studio idle choices layer on.
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'float'
      ? { y: [0, -6, 0], scale: 1, rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: [0, -3, 0], scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.4, 0, 2.4, 0] }
        : settings.idle === 'shimmer'
          ? { y: [0, -3, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -3, 0], scale: [1, 1.01, 1], rotateX: 0, rotateY: 0 };

  const alignItems = textAlign === 'center' ? 'center'
    : textAlign === 'end' ? 'flex-end' : 'flex-start';
  const textAlignCss = textAlign === 'start' ? 'start'
    : textAlign === 'end' ? 'end' : 'center';

  const plateText = (
    text: string, arabic: boolean, font: string, baseEm: number, fit: number,
    color: string, order: number, zone: [number, number], centerY: number,
    extra?: React.ReactNode,
  ) => (
    <div
      className="absolute"
      style={{
        left: `${zone[0]}%`, width: `${zone[1] - zone[0]}%`, top: `${centerY}%`,
        transform: 'translateY(-50%)', pointerEvents: 'none',
      }}
    >
    <motion.div
      {...revealProps(order, !!still, speed)}
      dir={arabic ? 'rtl' : 'ltr'}
      className="flex flex-col justify-center"
      style={{ alignItems }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.35em',
        justifyContent: textAlign === 'center' ? 'center' : 'flex-start',
        maxWidth: '100%',
      }}>
        {extra}
        <span style={{
          fontFamily: font, fontWeight: 900,
          fontSize: `${baseEm * fontScale * fit}em`,
          lineHeight: arabic ? 1.4 : 1.2,
          letterSpacing: arabic ? 0 : '0.03em', color,
          textAlign: textAlignCss, overflowWrap: 'break-word',
          display: '-webkit-box', WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
          textShadow: `0 0 ${Math.round(20 * s)}px rgba(168,85,247,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(21,8,38,0.95)`,
        }}><bdi>{text}</bdi></span>
      </div>
    </motion.div>
    </div>
  );

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={waiting
        ? 'Gaming HUD: waiting for streamer configuration'
        : `${displayName} — ${game} — ${status}`}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(21,8,38,0.6))`,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={bodyAnimate}
        transition={fxActive
          ? { duration: RHYTHM_SEC / speed, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.3 }}
      >
        <BreathingGlow variant="twilight" color={primary} intensity={glow} speed={speed}
          active={fxActive} cycleSec={RHYTHM_SEC} />

        <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 2 }} />
        <BlueprintElements src={frameArtwork} blueprint={blueprint}
          opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
          speed={speed} reactionKey={sim.pulseKey} intensity={reactionIntensity}
          durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
          eventActive={eventActive} />

        <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          waves={reactionIntensity > 1.2 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} cycleSec={RHYTHM_SEC} />

        {/* Streamer's initial inside the measured avatar ring — never a
            viewer/event avatar. Empty ring + gamepad when unconfigured. */}
        {settings.showAvatar !== false && (
          <AvatarRingPulse left={`${AVATAR_CX}%`} top={`${AVATAR_CY}%`}
            diameterPct={AVATAR_DIAM_PCT + 1.2} color={primary}
            speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div aria-hidden="true" className="absolute z-10 flex items-center justify-center rounded-full"
            style={{
              left: `${AVATAR_CX}%`, top: `${AVATAR_CY}%`,
              width: `${AVATAR_DIAM_PCT}%`, aspectRatio: '1',
              transform: 'translate(-50%, -50%)',
              background: 'radial-gradient(circle at 35% 30%, rgba(168,85,247,0.55), rgba(46,16,101,0.92) 72%)',
              boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(168,85,247,0.65), 0 0 ${Math.round(24 * s)}px rgba(168,85,247,0.45)`,
            }}>
            {initial ? (
              <span style={{
                fontFamily: nameFont, fontWeight: 900,
                fontSize: `${6.8 * fontScale}em`, lineHeight: 1, color: '#FFFFFF',
                textShadow: `0 0 ${Math.round(24 * s)}px ${primary}`,
              }}>{initial}</span>
            ) : (
              <Gamepad2 style={{
                width: '42%', height: '42%', color: accent, opacity: 0.8,
                filter: `drop-shadow(0 0 ${Math.round(14 * s)}px ${primary})`,
              }} />
            )}
          </div>
        )}

        {/* Configured identity inside the measured plates */}
        <div className="absolute inset-0 z-10" style={{
          transform: `translate(${textOffsetX}em, ${textOffsetY * (H / W)}em)`,
          pointerEvents: 'none',
        }}>
          {waiting ? (
            plateText('أضف اسمك ولعبتك من الاستوديو', true, arabicFont, 2.8,
              waitingFit, accent, 0, NAME_X, NAME_CY)
          ) : (
            <>
              <div className="absolute" style={{
                left: `${NAME_X[0]}%`, width: `${NAME_X[1] - NAME_X[0]}%`,
                top: `${NAME_CY}%`, transform: 'translateY(-50%)',
              }}>
              <motion.div
                {...revealProps(0, !!still, speed)}
                className="flex flex-col justify-center"
                style={{ alignItems }}
              >
                <div dir={nameArabic ? 'rtl' : 'ltr'} className="truncate" style={{
                  maxWidth: '100%', fontFamily: nameFont, fontWeight: 900,
                  fontSize: `${3.9 * fontScale * nameFit}em`,
                  lineHeight: nameArabic ? 1.35 : 1.15,
                  letterSpacing: nameArabic ? 0 : '0.03em', color: '#FFFFFF',
                  textAlign: textAlignCss,
                  textShadow: `0 0 ${Math.round(22 * s)}px rgba(168,85,247,0.9), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(21,8,38,0.95)`,
                }}><bdi>{displayName}</bdi></div>
                {name && handleText && (
                  <bdi dir="ltr" className="truncate" style={{
                    maxWidth: '100%', fontFamily: handleFont, fontWeight: 700,
                    fontSize: `${2.1 * fontScale * handleFit}em`, lineHeight: 1.25,
                    color: accent, letterSpacing: '0.04em',
                    textShadow: `0 0 ${Math.round(14 * s)}px rgba(168,85,247,0.75)`,
                  }}>{handleText}</bdi>
                )}
              </motion.div>
              </div>

              {game && plateText(game, gameArabic, gameFont, 3.1, gameFit,
                '#F5F3FF', 1, GAME_X, LOWER_CY,
                <Gamepad2 aria-hidden="true" style={{
                  width: `${3.1 * fontScale * gameFit}em`,
                  height: `${3.1 * fontScale * gameFit}em`,
                  color: primary, flexShrink: 0,
                  filter: `drop-shadow(0 0 ${Math.round(12 * s)}px ${primary})`,
                }} />)}

              {status && plateText(status, statusArabic, statusFont, 3.1,
                statusFit, accent, 2, STATUS_X, LOWER_CY,
                <motion.span aria-hidden="true"
                  initial={false}
                  animate={fxActive
                    ? { opacity: [1, 0.35, 1], scale: [1, 0.82, 1] }
                    : { opacity: 0.9, scale: 1 }}
                  transition={fxActive
                    ? { duration: RHYTHM_SEC / speed, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0 }}
                  style={{
                    width: `${1.5 * fontScale * statusFit}em`,
                    height: `${1.5 * fontScale * statusFit}em`,
                    borderRadius: '50%', background: '#F0ABFC', flexShrink: 0,
                    boxShadow: `0 0 ${Math.round(16 * s)}px ${primary}`,
                  }} />)}
            </>
          )}
        </div>

        {simulated && (
          <div aria-hidden="true" className="absolute" style={{
            right: '2%', top: '4%', zIndex: 20, padding: '0.25em 0.7em',
            borderRadius: 999, background: 'rgba(21,8,38,0.9)',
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
