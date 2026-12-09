import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import frameArtwork from '../../assets/dz10-social-card-frame.webp';
import baseArtwork from '../../assets/dz10-social-card-base.webp';
import blueprintJson from './blueprints/dz10-social-card/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { BreathingGlow } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-10 — Streamer Social Accounts Card / بطاقة حسابات صاحب البث
 *
 * Artwork-first flagship: original purple neon violet glass card with a
 * golden crown (top-centre), empty circular avatar ring (left), two
 * empty dark glass plates (centre) and an empty violet follow-button
 * pill (right). No text/logos/people are baked into the artwork;
 * platform glyphs are generic dynamic text symbols (♪ ▶ ◎ ✕ @), never
 * brand logos.
 *
 * Real configured data only: accounts come from
 * settings.socialAccounts (Studio → Content, one per line
 * `Platform:@handle` or `Platform|Display Name|@handle`), falling back
 * to the configured title/username as a single TikTok account. Live
 * mode with nothing configured shows a waiting state — it invents no
 * handles. Non-live preview with nothing configured rotates a
 * labelled SIMULATED list. The avatar ring shows the streamer's
 * initial letter only — never a viewer/event avatar.
 *
 * Animation identity from blueprints/dz10-social-card/
 * animation-blueprint.json — ONE harmonized 4s social rhythm: crown
 * floats, neon energy circuits the card edge, gems cascade
 * crown→corners→button, and at each beat the account content flips to
 * the next configured account while the follow button pulses.
 *
 * Measured on frame asset (1600x751): card x3%-97%, y26%-93%; crown
 * centre 50%x15%; avatar ring centre 17.3%x58%; name plate
 * x31.5%-67.5%, y39%-57.5%; handle plate x31.5%-67.5%, y62.5%-81%;
 * follow button x70.5%-93.5%, y51%-68.5%, centre 82%x59.8%.
 * Footprint: aspect 2.13 vs DZ-01 4.71 -> rendered at 52% width
 * centred, height approx 1.15x DZ-01. Typography proportional:
 * 1 unit = 1% frame width.
 */

const W = 1600;
const H = 751;
const FOOTPRINT_WIDTH_PCT = 52;
const RHYTHM_SEC = blueprint.socialRhythm?.durationSec ?? 4;
const ROTATION_SEC = blueprint.socialRhythm?.rotationSec ?? 4;
const FLIP_SEC = blueprint.socialRhythm?.flipSec ?? 0.55;

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export interface SocialAccount { platform: string; name?: string; handle: string }

/** Parse `Platform:@handle` / `Platform|Display Name|@handle` lines. */
export function parseSocialAccounts(raw: string): SocialAccount[] {
  return (raw || '')
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (line.includes('|')) {
        const [platform, name, handle] = line.split('|').map((s) => s.trim());
        return { platform: platform || 'TikTok', name: name || undefined, handle: handle || '' };
      }
      const idx = line.indexOf(':');
      if (idx > 0) return { platform: line.slice(0, idx).trim(), handle: line.slice(idx + 1).trim() };
      return { platform: 'TikTok', handle: line };
    })
    .filter((a) => a.handle.length > 0)
    .slice(0, 8);
}

/** Generic dynamic glyph per platform — symbols, not brand logos. */
const glyphFor = (platform: string): string => {
  const p = platform.toLowerCase();
  if (p.includes('tiktok')) return '♪';
  if (p.includes('youtube')) return '▶';
  if (p.includes('instagram')) return '◎';
  if (p.includes('twitch')) return '▣';
  if (p === 'x' || p.includes('twitter')) return '✕';
  if (p.includes('discord')) return '◉';
  if (p.includes('kick')) return '⬢';
  return '@';
};
const tintFor = (platform: string): string => {
  const p = platform.toLowerCase();
  if (p.includes('youtube')) return '#F87171';
  if (p.includes('instagram')) return '#F0ABFC';
  if (p.includes('twitch')) return '#C4B5FD';
  if (p.includes('kick')) return '#86EFAC';
  return '#E9D5FF';
};

const SIMULATED_ACCOUNTS: SocialAccount[] = [
  { platform: 'TikTok', handle: '@dz_streamer' },
  { platform: 'YouTube', handle: '@DZStreamer' },
  { platform: 'Instagram', handle: '@dz.streamer' },
];

export const SocialAccountsCard: React.FC<{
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
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -3, 3);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -4, 4);
  const still = reduceMotion || sim.paused || settings.idle === 'none';
  const speed = Math.max(0.4, settings.speed || 1);

  // Real configured accounts only (see header).
  const configured = useMemo(() => parseSocialAccounts(settings.socialAccounts || ''), [settings.socialAccounts]);
  const username = (settings.username || '').trim();
  const hasUsername = username.length > 0 && username !== '@username';
  const title = (settings.title || '').trim();
  const accounts: SocialAccount[] = configured.length
    ? configured
    : hasUsername
      ? [{ platform: 'TikTok', handle: username.startsWith('@') ? username : `@${username}` }]
      : sim.live
        ? []
        : SIMULATED_ACCOUNTS;
  const simulated = !configured.length && !hasUsername && !sim.live;
  const waiting = accounts.length === 0;

  const accountsKey = accounts.map((a) => `${a.platform}:${a.handle}`).join('|');
  const [index, setIndex] = useState(0);
  useEffect(() => { setIndex(0); }, [accountsKey]);
  useEffect(() => {
    if (still || accounts.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % accounts.length),
      (ROTATION_SEC * 1000) / speed,
    );
    return () => window.clearInterval(timer);
  }, [still, accounts.length, accountsKey, speed]);

  const account = accounts[Math.min(index, Math.max(0, accounts.length - 1))];
  const displayName = waiting
    ? 'أضف حساباتك من الاستوديو'
    : account?.name || title || (simulated ? 'DZ Streamer' : account?.handle.replace(/^@/, '') || '');
  const handleText = waiting ? 'المحتوى ← حسابات التواصل' : account?.handle || '';
  const platform = waiting ? '' : account?.platform || '';
  const followLabel = (settings.subtitle || '').trim() || 'تابعني';
  const initial = [...displayName.replace(/^@/, '')][0]?.toUpperCase() || '★';

  const fit = (text: string, zoneEm: number, baseEm: number, perChar: number) =>
    Math.max(0.38, Math.min(1.05, zoneEm / Math.max(1, [...text].length * perChar * baseEm * fontScale)));
  const nameArabic = ARABIC.test(displayName);
  const nameFit = fit(displayName, 31, 3.4, nameArabic ? 0.60 : 0.62);
  const handleFit = fit(`${platform} ${handleText}`, 30, 2.7, 0.55);
  const followFit = fit(followLabel, 20, 2.6, ARABIC.test(followLabel) ? 0.46 : 0.62);

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFont = customFont ??
    (nameArabic ? "'Changa', 'Cairo', 'Almarai', sans-serif" : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const handleFont = customFont ?? "'Rajdhani', 'Exo 2', 'Changa', sans-serif";
  const followFont = customFont ??
    (ARABIC.test(followLabel) ? "'Changa', 'Cairo', sans-serif" : "'Orbitron', 'Rajdhani', sans-serif");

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
  const flipKey = `${index}-${platform}-${handleText}`;
  // Keyed flip-in per account (no exit phase: plates never sit blank).
  const flipProps = still
    ? { initial: false as const, animate: { rotateX: 0, opacity: 1 } }
    : {
        initial: { rotateX: 88, opacity: 0 },
        animate: { rotateX: [88, -12, 0], opacity: [0, 1, 1] },
        transition: { duration: FLIP_SEC / speed, ease: 'easeOut' as const },
      };

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={waiting ? 'Social accounts: waiting for configuration' : `${platform} ${handleText}`}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(46,16,101,0.6))`,
      }}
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
        eventActive={isFollowEvent || sim.eventType === 'gift'} />

      <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        waves={reactionIntensity > 1.3 ? 2 : 1} />
      <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey}
        particles={settings.particles} cycleSec={RHYTHM_SEC} />

      {/* Streamer initial inside the measured avatar ring — never a
          viewer/event avatar. */}
      <div aria-hidden="true" className="absolute flex items-center justify-center rounded-full"
        style={{
          left: '17.3%', top: '58%', width: '15.5%', aspectRatio: '1',
          transform: 'translate(-50%, -50%)', zIndex: 10,
          background: 'radial-gradient(circle at 35% 30%, rgba(168,85,247,0.55), rgba(46,16,101,0.92) 72%)',
          boxShadow: `inset 0 0 ${Math.round(24 * s)}px rgba(168,85,247,0.65)`,
        }}>
        <span style={{
          fontFamily: nameFont, fontWeight: 900, fontSize: `${6.4 * fontScale}em`,
          lineHeight: 1, color: '#FFFFFF',
          textShadow: `0 0 ${Math.round(22 * s)}px ${primary}`,
        }}>{initial}</span>
      </div>
      {/* Dynamic platform glyph badge on the ring (generic symbol). */}
      {!waiting && (
        <div aria-hidden="true" className="absolute flex items-center justify-center rounded-full"
          style={{
            left: '24.6%', top: '72%', width: '5.2%', aspectRatio: '1',
            transform: 'translate(-50%, -50%)', zIndex: 11,
            background: 'linear-gradient(135deg, #7C3AED, #DB2777)',
            border: `${Math.max(1, 2 * s)}px solid ${accent}`,
            boxShadow: `0 0 ${Math.round(14 * s)}px ${primary}`,
            color: '#FFFFFF', fontSize: `${2.4 * fontScale}em`, lineHeight: 1,
          }}>
          <motion.span key={flipKey} {...flipProps}>{glyphFor(platform)}</motion.span>
        </div>
      )}

      <div className="absolute inset-0 z-10" style={{
        transform: `translate(${textOffsetX}em, ${textOffsetY * (H / W)}em)`,
        pointerEvents: 'none',
      }}>
        {/* Name plate x31.5%-67.5%, centre y48.2% — flips per account */}
        <div className="absolute flex items-center justify-center"
          style={{ left: '31.5%', width: '36%', top: '48.2%', transform: 'translateY(-50%)', perspective: 600 }}>
            <motion.div key={flipKey} {...flipProps} dir="auto" className="text-center text-white"
              style={{
                maxWidth: '34em', fontFamily: nameFont, fontWeight: 800,
                fontSize: `${3.4 * fontScale * nameFit}em`,
                lineHeight: nameArabic ? 1.35 : 1.15, whiteSpace: 'nowrap',
                letterSpacing: nameArabic ? 0 : '0.04em',
                textShadow: `0 0 ${Math.round(20 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(46,16,101,0.95)`,
              }}>
              <bdi>{displayName}</bdi>
            </motion.div>
        </div>

        {/* Handle plate x31.5%-67.5%, centre y71.8% */}
        <div className="absolute flex items-center justify-center"
          style={{ left: '31.5%', width: '36%', top: '71.8%', transform: 'translateY(-50%)', perspective: 600 }}>
            <motion.div key={flipKey} {...flipProps} dir="ltr" className="flex items-center"
              style={{ gap: '0.45em', whiteSpace: 'nowrap' }}>
              {!waiting && (
                <>
                  <span aria-hidden="true" style={{
                    color: tintFor(platform), fontSize: `${2.6 * fontScale * handleFit}em`, lineHeight: 1,
                    textShadow: `0 0 ${Math.round(16 * s)}px ${primary}`,
                  }}>{glyphFor(platform)}</span>
                  <span style={{
                    fontFamily: handleFont, fontWeight: 700,
                    fontSize: `${2.3 * fontScale * handleFit}em`, lineHeight: 1.15,
                    color: tintFor(platform), letterSpacing: '0.06em',
                  }}>{platform}</span>
                </>
              )}
              <span dir="auto" style={{
                fontFamily: handleFont, fontWeight: 800,
                fontSize: `${2.7 * fontScale * handleFit}em`, lineHeight: 1.2, color: '#FFFFFF',
                textShadow: `0 0 ${Math.round(18 * s)}px ${primary}`,
              }}><bdi>{handleText}</bdi></span>
            </motion.div>
        </div>

        {/* Follow button x70.5%-93.5%, centre 82%x59.8% — pulses on flip */}
        <div className="absolute flex items-center justify-center"
          style={{ left: '70.5%', width: '23%', top: '59.8%', transform: 'translateY(-50%)' }}>
          <motion.div key={flipKey} dir="auto" className="text-center text-white"
            initial={false}
            animate={still ? { scale: 1 } : { scale: [1, 1.09, 1] }}
            transition={{ duration: FLIP_SEC / speed, ease: 'easeOut' }}
            style={{
              fontFamily: followFont, fontWeight: 900,
              fontSize: `${2.6 * fontScale * followFit}em`, lineHeight: 1.2,
              whiteSpace: 'nowrap',
              textShadow: `0 ${Math.round(3 * s)}px ${Math.round(10 * s)}px rgba(46,16,101,0.9)`,
            }}>
            <bdi>{followLabel}</bdi>
          </motion.div>
        </div>

        {/* Rotation dots under the handle plate */}
        {accounts.length > 1 && (
          <div aria-hidden="true" className="absolute flex items-center justify-center"
            style={{ left: '31.5%', width: '36%', top: '85.5%', gap: '0.55em' }}>
            {accounts.map((a, i) => (
              <span key={`${a.platform}-${a.handle}`} style={{
                width: '0.85em', height: '0.85em', borderRadius: 999,
                background: i === index ? accent : 'rgba(233,213,255,0.35)',
                boxShadow: i === index ? `0 0 ${Math.round(10 * s)}px ${primary}` : undefined,
              }} />
            ))}
          </div>
        )}
      </div>

      {(simulated || sim.simulated) && (
        <div aria-hidden="true" className="absolute" style={{
          left: '4.5%', top: '28.5%', zIndex: 20, padding: '0.25em 0.7em',
          borderRadius: 999, background: 'rgba(46,16,101,0.9)',
          border: `${Math.max(1, 1.5 * s)}px solid ${accent}`,
          fontFamily: "'Rajdhani', sans-serif", fontWeight: 800,
          fontSize: `${1.5 * fontScale}em`, lineHeight: 1.2, color: '#F0ABFC',
          letterSpacing: '0.12em',
        }}>SIMULATED</div>
      )}
    </motion.div>
  );
};
