import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz12-comment-highlight-frame.webp';
import baseArtwork from '../../assets/dz12-comment-highlight-base.webp';
import blueprintJson from './blueprints/dz12-comment-highlight/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { AvatarRingPulse, BreathingGlow, revealProps } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-12 — Comment Highlight / إبراز التعليق
 *
 * Artwork-first flagship: original glossy dark glass chat speech
 * bubble with a hot-pink/magenta/violet neon rim (cyan highlights),
 * speech tail bottom-left, empty circular avatar slot merged into
 * the bubble's left edge, completely empty dark violet glass comment
 * area, and a large faceted pink heart gem in silver filigree
 * overlapping the top-right rim. No text/people baked in; dynamic
 * layers only: comment author's real avatar, display name,
 * @username, the comment text, and the configurable label.
 *
 * Real data only: sim.comment is set (OBS + studio) ONLY on chat
 * events, from the author's real avatar/displayName/username/
 * message — gifts/follows/likes shimmer but never replace the
 * highlighted comment, and the streamer's image is never substituted.
 * Live mode with no comment yet shows the waiting state; non-live
 * preview with no comment shows a labelled SIMULATED Arabic comment.
 *
 * Animation identity from blueprints/dz12-comment-highlight/
 * animation-blueprint.json — ONE harmonized 3.2s speech-bubble beat:
 * the whole bubble floats (speech rising), neon energy travels the
 * measured bubble outline (heart -> top rim -> avatar ring -> tail
 * -> bottom rim -> right rim), the heart gem pulses on the same
 * beat, ring/corner gems glint in sequence. A new comment pops the
 * bubble in and types/reveals word-by-word with a caret (Arabic
 * shaping-safe), capped at the blueprint typing duration.
 *
 * Measured on frame asset (1600x640): avatar inner circle centre
 * 15.2%x46.2%, diameter 19.2% of frame width (avatar rendered at
 * 18.6% inside the ring); glass interior x28.6%-94.2%, y24%-73%;
 * text zone x31%-91.5% (label y31%, name y42%, comment y52%-70%);
 * heart gem centre 92.5%x24% (name row stops at x84% to clear it).
 * Footprint: aspect 2.50 vs DZ-01 4.71 -> rendered at 62% width
 * centred, height approx 1.17x DZ-01 (harmonized footprint).
 * Typography proportional: 1 unit = 1% frame width; long Arabic /
 * Latin comments wrap to two lines and shrink to fit the glass.
 */

const W = 1600;
const H = 640;
const FOOTPRINT_WIDTH_PCT = 62;
const RHYTHM_SEC = blueprint.commentRhythm?.durationSec ?? 3.2;
const TYPING_MAX_SEC = blueprint.commentRhythm?.typingMaxSec ?? 1.6;
const AVATAR_CX = blueprint.bubble?.avatarCenterPct?.[0] ?? 15.2;
const AVATAR_CY = blueprint.bubble?.avatarCenterPct?.[1] ?? 46.2;
const AVATAR_DIAM_PCT = blueprint.bubble?.avatarDiameterPctWidth ?? 18.6;
const TEXT_X = blueprint.bubble?.textZoneXPct?.[0] ?? 31;
const TEXT_W = (blueprint.bubble?.textZoneXPct?.[1] ?? 91.5) - TEXT_X;

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

const SIMULATED_COMMENT = {
  id: 'dz12-simulated-preview',
  displayName: 'لينا (محاكاة)',
  username: 'lina_sim',
  avatarUrl: 'https://i.pravatar.cc/128?img=47',
  userId: 'sim-1',
  text: 'تعليق اختبار',
  simulated: true,
};

export const CommentHighlight: React.FC<{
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
  const primary = settings.primaryColor || '#EC4899';
  const accent = settings.accentColor || '#FBCFE8';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Clamped inside the measured glass text zone (x31%-91.5%, y27%-71%).
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -3, 3);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -4, 4);
  const textAlign = settings.textAlign ?? 'start';
  const still = reduceMotion || sim.paused || settings.idle === 'none';
  const speed = Math.max(0.4, settings.speed || 1);

  // Latest real chat comment only. Preview (non-live) without one
  // shows the labelled simulated comment; live invents nothing.
  const comment = sim.comment ?? (sim.live ? undefined : SIMULATED_COMMENT);
  const simulated = Boolean(comment?.simulated || sim.simulated);
  const label = (settings.title || '').trim() || 'تعليق مميز';
  const waitingText = (settings.subtitle || '').trim() || 'بانتظار تعليق من البث…';

  const displayName = comment?.displayName || '';
  const username = (comment?.username || '').replace(/^@+/, '');
  const commentText = comment?.text || '';
  const nameArabic = ARABIC.test(displayName);
  const commentArabic = ARABIC.test(commentText);
  const labelArabic = ARABIC.test(label);

  // Proportional fit: shrink (never distort the frame) so long
  // names/comments stay inside the measured glass zone.
  const fitLine = (text: string, zoneEm: number, baseEm: number, perChar: number) =>
    clamp(zoneEm / Math.max(1, [...text].length * perChar * baseEm * fontScale), 0.38, 1.05);
  const labelFit = fitLine(label, 40, 2.2, labelArabic ? 0.58 : 0.62);
  // Name row stops at x84% so it never runs under the heart gem.
  const nameZoneEm = 84 - TEXT_X - Math.abs(textOffsetX);
  const nameFit = fitLine(
    displayName + (username ? ` @${username}` : ''),
    nameZoneEm, 3.6, nameArabic ? 0.55 : 0.62,
  );
  // Comment: two lines inside the glass; fit by total capacity.
  const commentBaseEm = 3.15;
  const commentPerChar = commentArabic ? 0.58 : 0.74;
  const commentCapacity = (TEXT_W - Math.abs(textOffsetX)) * 2 * 0.90
    / (commentPerChar * commentBaseEm * fontScale);
  const commentFit = clamp(
    Math.sqrt(commentCapacity / Math.max(1, [...commentText].length)), 0.42, 1.05,
  );
  const waitingFit = fitLine(waitingText, TEXT_W - 4, 3.0, ARABIC.test(waitingText) ? 0.55 : 0.6);

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const arabicFont = "'Changa', 'Cairo', 'Almarai', sans-serif";
  const latinFont = "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif";
  const labelFont = customFont ?? (labelArabic ? arabicFont : latinFont);
  const nameFont = customFont ?? (nameArabic ? arabicFont : latinFont);
  const commentFont = customFont
    ?? (commentArabic ? "'Cairo', 'Almarai', 'Changa', sans-serif"
      : "'Exo 2', 'Rajdhani', 'Cairo', sans-serif");
  const usernameFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";

  const eventUser = useMemo(() => ({
    platform: 'unknown' as const,
    userId: comment?.userId || username || 'comment-author',
    username, displayName, avatarUrl: comment?.avatarUrl,
  }), [comment?.userId, comment?.avatarUrl, username, displayName]);

  const entrance = useMemo(() => {
    switch (settings.entrance) {
      case 'slideLeft': return { initial: { opacity: 0, x: -56 }, animate: { opacity: 1, x: 0 } };
      case 'zoomSpin': return { initial: { opacity: 0, scale: 0.7, rotate: -5 }, animate: { opacity: 1, scale: 1, rotate: 0 } };
      case 'glitch': return { initial: { opacity: 0.3, skewX: 10 }, animate: { opacity: 1, skewX: 0 } };
      case 'slideUp': return { initial: { opacity: 0, y: 34 }, animate: { opacity: 1, y: 0 } };
      default: return { initial: { opacity: 0, scale: 0.86, y: 12 }, animate: { opacity: 1, scale: 1, y: 0 } };
    }
  }, [settings.entrance]);

  const fxActive = !still;
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const isChatEvent = sim.eventType === 'chat';
  const reactionIntensity = isChatEvent ? 1.3
    : sim.eventType === 'subscribe' || sim.eventType === 'member' ? 1.2
    : sim.eventType === 'gift' ? gift.amplitude * 0.8
    : sim.eventType === 'like' ? 0.5 : 0.9;
  // Bubble float is the identity idle; other studio choices layer on.
  const bodyAnimate = !fxActive
    ? { y: 0, scale: 1, rotateX: 0, rotateY: 0 }
    : settings.idle === 'pulse'
      ? { y: [0, -4, 0], scale: [1, 1.014, 1], rotateX: 0, rotateY: 0 }
      : settings.idle === 'tilt3d'
        ? { y: [0, -4, 0], scale: 1, rotateX: [0, 2, 0, -2, 0], rotateY: [0, -2.6, 0, 2.6, 0] }
        : settings.idle === 'shimmer'
          ? { y: [0, -3, 0], scale: 1, rotateX: 0, rotateY: 0 }
          : { y: [0, -7, 0], scale: 1, rotateX: 0, rotateY: 0 };

  const textAlignCss = textAlign === 'start' ? 'start'
    : textAlign === 'end' ? 'end' : 'center';

  // Typing reveal: word-by-word (Arabic shaping-safe), total capped.
  const words = commentText.split(/\s+/).filter(Boolean);
  const wordDelay = words.length
    ? Math.min(0.11, TYPING_MAX_SEC / words.length) / speed : 0;
  const typingKey = comment?.id || `${username}|${commentText}`;

  const avatarPx = W * (AVATAR_DIAM_PCT / 100) * s;

  return (
    <motion.div
      ref={rootRef}
      dir="ltr"
      role="img"
      aria-label={comment ? `${displayName}: ${commentText}` : waitingText}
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
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(42,10,46,0.6))`,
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
          eventActive={Boolean(sim.eventType)} />

        <FrameEnergyPath blueprint={blueprint} color={accent} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          waves={reactionIntensity > 1.25 ? 2 : 1} />
        <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
          active={fxActive} speed={speed} reactionKey={sim.pulseKey}
          particles={settings.particles} cycleSec={RHYTHM_SEC} />

        {/* Comment author's real avatar inside the measured ring.
            Waiting state: empty slot with a faint heart, never a
            substituted streamer/random picture. */}
        {settings.showAvatar !== false && (
          <AvatarRingPulse left={`${AVATAR_CX}%`} top={`${AVATAR_CY}%`}
            diameterPct={AVATAR_DIAM_PCT + 1.2} color={primary}
            speed={speed} active={fxActive} scale={s} />
        )}
        {settings.showAvatar !== false && (
          <div className="absolute z-10 flex items-center justify-center" style={{
            left: `${AVATAR_CX}%`, top: `${AVATAR_CY}%`,
            transform: 'translate(-50%, -50%)', borderRadius: '50%',
            boxShadow: `inset 0 0 ${Math.round(30 * s)}px rgba(236,72,153,0.45), 0 0 ${Math.round(24 * s)}px rgba(236,72,153,0.4)`,
          }}>
            {comment ? (
              <Avatar user={eventUser} size={avatarPx}
                shape={settings.avatarShape === 'circle' ? 'circle' : settings.avatarShape} />
            ) : (
              <div aria-hidden="true" className="flex items-center justify-center rounded-full"
                style={{
                  width: avatarPx, height: avatarPx,
                  background: 'radial-gradient(circle at 35% 30%, rgba(236,72,153,0.28), rgba(42,10,46,0.85) 70%)',
                }}>
                <Heart style={{
                  width: avatarPx * 0.34, height: avatarPx * 0.34, color: primary,
                  opacity: 0.75, filter: `drop-shadow(0 0 ${Math.round(14 * s)}px ${primary})`,
                }} />
              </div>
            )}
          </div>
        )}

        {/* Label + name + comment inside the measured glass zone */}
        <div className="absolute inset-0 z-10" style={{
          transform: `translate(${textOffsetX}em, ${textOffsetY * (H / W)}em)`,
          pointerEvents: 'none',
        }}>
          <div className="absolute flex flex-col justify-center" dir="ltr"
            style={{
              left: `${TEXT_X}%`, width: `${TEXT_W}%`, top: '49%',
              transform: 'translateY(-50%)',
              alignItems: textAlign === 'center' ? 'center' : 'flex-start',
            }}>
            <motion.div
              {...revealProps(0, !!still, speed)}
              dir="ltr"
              className="flex items-center"
              style={{
                gap: '0.4em', width: `${(nameZoneEm / TEXT_W) * 100}%`, maxWidth: '100%',
                justifyContent: textAlign === 'center' ? 'center'
                  : (labelArabic === (textAlign === 'start') ? 'flex-end' : 'flex-start'),
                fontFamily: labelFont, fontWeight: 800,
                fontSize: `${2.2 * fontScale * labelFit}em`, lineHeight: 1.3,
                letterSpacing: labelArabic ? 0 : '0.14em',
                color: accent, whiteSpace: 'nowrap',
                textShadow: `0 0 ${Math.round(16 * s)}px ${primary}, 0 ${Math.round(3 * s)}px ${Math.round(8 * s)}px rgba(42,10,46,0.95)`,
              }}
            >
              <Heart aria-hidden="true" style={{
                width: '0.95em', height: '0.95em', color: primary, flexShrink: 0,
                filter: `drop-shadow(0 0 ${Math.round(10 * s)}px ${primary})`,
              }} />
              <bdi>{label}</bdi>
            </motion.div>

            {comment ? (
              <>
                <motion.div
                  {...revealProps(1, !!still, speed)}
                  dir={nameArabic ? 'rtl' : 'ltr'}
                  className="flex items-baseline"
                  style={{
                    gap: '0.45em', marginTop: '0.35em', width: `${(nameZoneEm / TEXT_W) * 100}%`,
                    maxWidth: '100%',
                    justifyContent: textAlign === 'center' ? 'center' : 'flex-start',
                  }}
                >
                  <span className="truncate" style={{
                    fontFamily: nameFont, fontWeight: 900,
                    fontSize: `${3.6 * fontScale * nameFit}em`,
                    lineHeight: nameArabic ? 1.35 : 1.15,
                    paddingBottom: nameArabic ? '0.05em' : undefined,
                    letterSpacing: nameArabic ? 0 : '0.03em', color: '#FFFFFF',
                    textShadow: `0 0 ${Math.round(22 * s)}px rgba(236,72,153,0.85), 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(42,10,46,0.95)`,
                  }}><bdi>{displayName}</bdi></span>
                  {username && (
                    <bdi dir="ltr" className="truncate" style={{
                      fontFamily: usernameFont, fontWeight: 700,
                      fontSize: `${2.3 * fontScale * nameFit}em`, lineHeight: 1.2,
                      color: accent, opacity: 0.95, letterSpacing: '0.02em',
                      textShadow: `0 0 ${Math.round(14 * s)}px rgba(236,72,153,0.7)`,
                    }}>@{username}</bdi>
                  )}
                </motion.div>

                <div
                  key={typingKey}
                  dir={commentArabic ? 'rtl' : 'ltr'}
                  style={{
                    marginTop: '0.5em', width: '100%', textAlign: textAlignCss,
                    fontFamily: commentFont, fontWeight: 700,
                    fontSize: `${commentBaseEm * fontScale * commentFit}em`,
                    lineHeight: commentArabic ? 1.45 : 1.3,
                    color: '#FDF2F8', overflowWrap: 'break-word',
                    display: '-webkit-box', WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    textShadow: `0 ${Math.round(3 * s)}px ${Math.round(10 * s)}px rgba(42,10,46,0.95)`,
                  }}
                >
                  {still
                    ? <bdi>{commentText}</bdi>
                    : words.map((word, i) => (
                      <React.Fragment key={i}>
                        <motion.span
                          initial={{ opacity: 0, y: '0.35em' }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.28 / speed,
                            delay: (0.25 + i * wordDelay * speed) / speed,
                            ease: 'easeOut',
                          }}
                          style={{ display: 'inline-block' }}
                        >
                          {word}
                        </motion.span>
                        {i < words.length - 1 ? ' ' : ''}
                      </React.Fragment>
                    ))}
                  {!still && (
                    <motion.span aria-hidden="true"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0, 1, 0] }}
                      transition={{
                        duration: RHYTHM_SEC / speed, repeat: Infinity,
                        delay: (0.25 + words.length * wordDelay * speed) / speed,
                        ease: 'easeInOut',
                      }}
                      style={{ color: primary, fontWeight: 900 }}
                    >
                      {' ▍'}
                    </motion.span>
                  )}
                </div>
              </>
            ) : (
              <motion.div
                {...revealProps(1, !!still, speed)}
                dir={ARABIC.test(waitingText) ? 'rtl' : 'ltr'}
                style={{
                  marginTop: '0.6em', width: '100%', textAlign: textAlignCss,
                  fontFamily: ARABIC.test(waitingText) ? arabicFont : latinFont,
                  fontWeight: 800,
                  fontSize: `${3.0 * fontScale * waitingFit}em`, lineHeight: 1.4,
                  color: accent, overflowWrap: 'break-word',
                  textShadow: `0 0 ${Math.round(18 * s)}px ${primary}, 0 ${Math.round(4 * s)}px ${Math.round(10 * s)}px rgba(42,10,46,0.95)`,
                }}
              >
                <bdi>{waitingText}</bdi>
              </motion.div>
            )}
          </div>
        </div>

        {simulated && (
          <div aria-hidden="true" className="absolute" style={{
            right: '2%', top: '4%', zIndex: 20, padding: '0.25em 0.7em',
            borderRadius: 999, background: 'rgba(42,10,46,0.9)',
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
