import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { LibraryWidgetSettings, SimEventState, SimLeader } from '../types';
import { Avatar } from '../../engine/Avatar';
import frameArtwork from '../../assets/dz05-diamond-podium-frame.webp';
import baseArtwork from '../../assets/dz05-diamond-podium-base.webp';
import blueprintJson from './blueprints/dz05-diamond-podium/animation-blueprint.json';
import {
  BlueprintElements, FrameEnergyPath, GemActivation, giftLevelFor,
  type AnimationBlueprint,
} from './elementAnimation';
import { AvatarRingPulse, BreathingGlow, IdentityParticles } from './animationLayers';

const blueprint = blueprintJson as unknown as AnimationBlueprint;

/**
 * DZ-05 — Diamond Podium Top Supporters / أفضل الداعمين: منصة الماس
 *
 * Artwork-first flagship: diamond-blue crystal winged Top-3 podium,
 * gold crown above the champion ring. Dynamic layers only: real top
 * supporters (avatar/name/score) from leaderboard aggregation of real
 * session events (giftValue; see ObsLibraryWidgetView), rank badges
 * 1/2/3, Arabic title. Live mode invents nobody — empty slots show a
 * waiting state. Non-live preview uses labelled simulated supporters.
 * Animation identity from blueprints/dz05-diamond-podium/
 * animation-blueprint.json — wings expand from inner joints, crown
 * coronation above #1, sapphire cascade sides->center, entrant rise,
 * champion confetti burst (DESIGN-RULES §11).
 *
 * Measured on frame asset (1600×900): champion ring centre
 * 50.1% × 45.5%, inner diameter 18% of width; side rings
 * 24.9%/75.1% × 55.8%, diameter 14.2%; name plates centred
 * y 68.6% (champion) / 70.5% (sides). Typography proportional:
 * 1 unit = 1% frame width. Top-3 chosen over Top-5 (roadmap) to
 * keep avatars large and readable without clutter.
 */

const W = 1600;
const H = 900;

const SLOTS = [
  { rank: 1, x: 50.1, y: 45.5, d: 18, plateX: 50, plateY: 69.8, plateW: 27, nameU: 3.1, scoreU: 2.5 },
  { rank: 2, x: 24.9, y: 55.8, d: 14.2, plateX: 24.9, plateY: 71.4, plateW: 20, nameU: 2.5, scoreU: 2.1 },
  { rank: 3, x: 75.1, y: 55.8, d: 14.2, plateX: 75.1, plateY: 71.4, plateW: 20, nameU: 2.5, scoreU: 2.1 },
] as const;

const RANK_STYLE = [
  'linear-gradient(135deg,#FDE68A,#F5B700 55%,#B45309)',
  'linear-gradient(135deg,#F8FAFC,#94A3B8 55%,#475569)',
  'linear-gradient(135deg,#FDBA74,#D97706 55%,#92400E)',
];

const SIMULATED_SUPPORTERS: SimLeader[] = [
  { name: 'Lina', userId: 'sim-lina', pts: 12400 },
  { name: 'Omar', userId: 'sim-omar', pts: 8800 },
  { name: 'Nour', userId: 'sim-nour', pts: 5600 },
];

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const formatScore = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : `${Math.round(n)}`;

export const DiamondPodiumTopSupporters: React.FC<{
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
  const primary = settings.primaryColor || '#38BDF8';
  const accent = settings.accentColor || '#E0F2FE';
  const glow = Math.max(0, Math.min(100, settings.glowIntensity));
  const clamp = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
  const fontScale = clamp(settings.fontSize / 15, 0.6, 1.4);
  // Text controls shift the plates group, clamped so text stays on plates.
  const textOffsetX = clamp(settings.textOffsetXPct ?? 0, -4, 4);
  const textOffsetY = clamp(settings.textOffsetYPct ?? 0, -3, 3);
  const still = reduceMotion || sim.paused;
  const speed = Math.max(0.4, settings.speed || 1);

  const leaders = useMemo(() => {
    const real = [...(sim.leaders ?? [])]
      .filter((l) => l && l.name)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 3);
    if (real.length) return real;
    return sim.live ? [] : SIMULATED_SUPPORTERS;
  }, [sim.leaders, sim.live]);

  // Champion-change celebration: burst when #1 identity changes.
  const championId = leaders[0]?.userId || leaders[0]?.name || '';
  const prevChampion = useRef(championId);
  const [burstKey, setBurstKey] = useState(0);
  useEffect(() => {
    if (championId && prevChampion.current && championId !== prevChampion.current) {
      setBurstKey((k) => k + 1);
    }
    if (championId) prevChampion.current = championId;
  }, [championId]);

  const fxActive = !still && settings.idle !== 'none';
  const gift = giftLevelFor(blueprint, sim.giftCoins);
  const celebrating = burstKey > 0 || sim.eventType === 'gift' || sim.eventType === 'subscribe';
  const reactionIntensity = sim.eventType === 'like' ? 0.45
    : sim.eventType === 'subscribe' ? 1.3
    : sim.eventType === 'gift' ? gift.amplitude
    : celebrating ? 1.3 : 1;

  const customFont =
    settings.fontFamily && settings.fontFamily !== 'inherit' ? settings.fontFamily : undefined;
  const nameFontFor = (name: string) => customFont ??
    (ARABIC.test(name) ? "'Changa', 'Cairo', 'Almarai', sans-serif"
      : "'Orbitron', 'Exo 2', 'Rajdhani', sans-serif");
  const scoreFont = customFont ?? "'Rajdhani', 'Exo 2', 'Cairo', sans-serif";
  const titleFont = customFont ?? "'Cairo', 'Almarai', 'Changa', sans-serif";
  const title = settings.subtitle || 'أفضل الداعمين';

  const confetti = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 13 + (i % 5) * 2.4;
    return {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.72 - 4,
      color: ['#38BDF8', '#F5B700', '#E0F2FE', '#818CF8'][i % 4],
      delay: (i % 6) * 0.045, size: 0.55 + (i % 3) * 0.22,
    };
  }), []);

  return (
    <motion.div
      ref={rootRef}
      dir="rtl"
      role="img"
      aria-label={`${title}: ${leaders.map((l, i) => `${i + 1}. ${l.name}`).join('، ') || 'بانتظار الداعمين'}`}
      initial={still ? false : { opacity: 0, y: 34, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, transition: { duration: 0.35 / speed } }}
      transition={still ? { duration: 0 }
        : { duration: 0.65 / speed, type: 'spring', stiffness: 170, damping: 20 }}
      className="relative w-full select-none"
      style={{
        maxWidth: compact ? 560 : undefined,
        marginInline: 'auto',
        containerType: 'inline-size',
        fontSize: u,
        aspectRatio: `${W} / ${H}`,
        perspective: 900,
        transform: compact ? undefined
          : `translate(${settings.offsetX ?? 0}px, ${settings.offsetY ?? 0}px) scale(${settings.scale}) rotate(${settings.rotation}deg)`,
        filter: `drop-shadow(0 0 ${Math.round(glow * 0.55 * Math.max(s, 0.35))}px ${primary}73) drop-shadow(0 ${Math.round(14 * s)}px ${Math.round(26 * s)}px rgba(2,12,40,0.6))`,
      }}
    >
      <BreathingGlow variant="frost" color={primary} intensity={glow} speed={speed} active={fxActive} />
      <img src={baseArtwork} alt="" aria-hidden="true" draggable={false}
        className="absolute inset-0 h-full w-full"
        style={{ opacity: Math.max(0.35, settings.bgOpacity / 100), objectFit: 'contain', zIndex: 1 }} />
      <BlueprintElements src={frameArtwork} blueprint={blueprint}
        opacity={Math.max(0.35, settings.bgOpacity / 100)} active={fxActive}
        speed={speed} reactionKey={sim.pulseKey + burstKey * 1000} intensity={reactionIntensity}
        durationMultiplier={sim.eventType === 'gift' ? gift.durationMultiplier : 1}
        eventActive={celebrating} />
      <FrameEnergyPath blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
        waves={reactionIntensity > 1.25 ? 2 : 1} />
      <GemActivation blueprint={blueprint} color={primary} glowIntensity={glow}
        active={fxActive} speed={speed} reactionKey={sim.pulseKey + burstKey * 1000}
        particles={settings.particles} />
      {settings.particles && (
        <IdentityParticles variant="frost" color={primary} accent={accent}
          speed={speed} active={fxActive} scale={s} />
      )}

      {/* Champion confetti burst on new #1 / gift celebration */}
      {fxActive && settings.particles && celebrating && (
        <div key={`burst-${burstKey}-${sim.pulseKey}`} aria-hidden="true"
          className="pointer-events-none absolute" style={{ left: '50.1%', top: '45.5%', zIndex: 6 }}>
          {confetti.map((c, i) => (
            <motion.span key={i} className="absolute rounded-full"
              style={{ width: `${c.size}em`, height: `${c.size}em`, background: c.color,
                boxShadow: `0 0 0.7em ${c.color}` }}
              initial={{ opacity: 0, x: '-50%', y: '-50%', scale: 0.4 }}
              animate={{ opacity: [0, 1, 0], x: `calc(-50% + ${c.x}em)`, y: `calc(-50% + ${c.y}em)`, scale: [0.4, 1.15, 0.6] }}
              transition={{ duration: 1.25 / speed, delay: c.delay / speed, ease: 'easeOut' }} />
          ))}
        </div>
      )}

      {SLOTS.map((slot, i) => {
        const leader = leaders[i];
        const isArabic = leader ? ARABIC.test(leader.name) : true;
        const nameFit = leader
          ? Math.max(0.38, Math.min(1.1,
            (slot.plateW * 0.92) / Math.max(1, [...leader.name].length * (isArabic ? 0.42 : 0.74) * slot.nameU * fontScale)))
          : 1;
        return (
          <React.Fragment key={slot.rank}>
            <AvatarRingPulse left={`${slot.x}%`} top={`${slot.y}%`} diameterPct={slot.d + 2.5}
              color={slot.rank === 1 ? '#F5B700' : primary}
              speed={speed} active={fxActive} scale={s} />
              <motion.div
                key={leader ? (leader.userId || leader.name) : `empty-${slot.rank}`}
                className="absolute z-10"
                style={{ left: `${slot.x}%`, top: `${slot.y}%`,
                  width: W * (slot.d / 100) * s, height: W * (slot.d / 100) * s,
                  marginLeft: -(W * (slot.d / 100) * s) / 2,
                  marginTop: -(W * (slot.d / 100) * s) / 2 }}
                initial={still ? false : { opacity: 0, y: 26, scale: 0.82 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={still ? { duration: 0 }
                  : { duration: 0.55 / speed, delay: (i * 0.12) / speed, type: 'spring', stiffness: 210, damping: 19 }}
              >
                <div style={{ borderRadius: '50%',
                  boxShadow: `inset 0 0 ${Math.round(26 * s)}px rgba(56,189,248,0.5), 0 0 ${Math.round(22 * s)}px rgba(56,189,248,0.4)` }}>
                  <Avatar
                    user={{
                      platform: 'unknown',
                      userId: leader?.userId || leader?.name || `empty-${slot.rank}`,
                      username: leader?.name || '',
                      displayName: leader?.name || '؟',
                      avatarUrl: leader?.avatarUrl,
                    }}
                    size={W * (slot.d / 100) * s}
                    shape="circle"
                  />
                </div>
                {/* Rank badge */}
                <div dir="ltr" className="absolute flex items-center justify-center rounded-full"
                  style={{
                    left: '86%', top: '10%',
                    transform: 'translate(-50%, -50%)',
                    width: `${slot.rank === 1 ? 3.4 : 2.9}em`, height: `${slot.rank === 1 ? 3.4 : 2.9}em`,
                    background: RANK_STYLE[i],
                    border: `${Math.max(1, 2.5 * s)}px solid #FEF9C3`,
                    boxShadow: `0 0 ${Math.round(20 * s)}px rgba(245,183,0,0.65)`,
                    fontFamily: scoreFont, fontWeight: 800,
                    fontSize: `${(slot.rank === 1 ? 2.1 : 1.8) * fontScale}em`,
                    color: '#1E293B', lineHeight: 1,
                  }}>
                  {slot.rank}
                </div>
              </motion.div>

            {/* Name + score plate text */}
            <div className="absolute z-10 flex flex-col items-center justify-center text-center"
              style={{
                left: `${slot.plateX}%`, top: `${slot.plateY}%`, width: `${slot.plateW}%`,
                transform: `translate(calc(-50% + ${textOffsetX}em), calc(-50% + ${textOffsetY * (H / W)}em))`,
              }}>
                <motion.div key={leader ? (leader.userId || leader.name) : `wait-${slot.rank}`}
                  className="flex flex-col items-center"
                  initial={still ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={still ? { duration: 0 } : { duration: 0.4 / speed, delay: (i * 0.1) / speed }}>
                  <div dir="auto" className="truncate text-white"
                    style={{
                      maxWidth: `${slot.plateW * 0.94}em`,
                      fontFamily: leader ? nameFontFor(leader.name) : titleFont,
                      fontWeight: 800,
                      fontSize: `${slot.nameU * fontScale * nameFit}em`,
                      lineHeight: isArabic ? 1.3 : 1.15,
                      letterSpacing: isArabic ? 0 : '0.03em',
                      color: leader ? '#FFFFFF' : 'rgba(224,242,254,0.65)',
                      textShadow: `0 0 ${Math.round(22 * s)}px rgba(56,189,248,0.85), 0 2px 8px rgba(2,12,40,0.95)`,
                    }}>
                    <bdi>{leader ? leader.name : (slot.rank === 1 ? 'بانتظار الداعمين…' : '—')}</bdi>
                  </div>
                  {leader && (
                    <div dir="ltr" className="flex items-center"
                      style={{ gap: '0.28em', fontFamily: scoreFont, fontWeight: 800,
                        fontSize: `${slot.scoreU * fontScale}em`, lineHeight: 1.15, color: '#FDE68A',
                        textShadow: `0 0 ${Math.round(16 * s)}px rgba(245,183,0,0.8)` }}>
                      <span aria-hidden="true">🪙</span>{formatScore(leader.pts)}
                    </div>
                  )}
                </motion.div>
            </div>
          </React.Fragment>
        );
      })}

      {/* Arabic title pill on podium base */}
      <div dir="rtl" className="absolute z-10 flex items-center"
        style={{
          left: '50%', top: '93.5%', transform: 'translate(-50%, -50%)',
          gap: '0.35em', padding: '0.16em 0.9em', borderRadius: 999,
          fontFamily: titleFont, fontWeight: 800,
          fontSize: `${2.6 * fontScale}em`, lineHeight: 1.2, color: '#E0F2FE',
          background: 'linear-gradient(135deg, rgba(12,35,80,0.92), rgba(29,78,216,0.75))',
          border: `${Math.max(1, 2.5 * s)}px solid ${primary}`,
          boxShadow: `0 0 ${Math.round(24 * s)}px rgba(56,189,248,0.65)`,
          textShadow: `0 0 ${Math.round(14 * s)}px rgba(56,189,248,0.9)`,
          whiteSpace: 'nowrap',
        }}>
        <Crown aria-hidden="true" style={{ width: '0.95em', height: '0.95em', color: '#FDE68A' }} />
        {title}
      </div>
    </motion.div>
  );
};
