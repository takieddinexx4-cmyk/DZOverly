import React from 'react';
import { Heart } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export interface LikeVisualProps {
  username: string;
  label: string;
  theme: 'butterfly' | 'hearts' | 'fiery-rose';
  direction: 'left' | 'right';
  fontFamily: string;
  nameSize: number;
  messageSize: number;
  nameColor: string;
  messageColor: string;
  hueRotate: number;
  showAvatar: boolean;
  pulseKey: number;
}

export const LikeOverlayVisual: React.FC<LikeVisualProps> = ({
  username,
  label,
  theme,
  direction,
  fontFamily,
  nameSize,
  messageSize,
  nameColor,
  messageColor,
  hueRotate,
  showAvatar,
  pulseKey,
}) => {
  const isRight = direction === 'right';

  return (
    <motion.div
      key={pulseKey}
      initial={{ scale: 0.86, opacity: 0.5 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 18 }}
      style={{ fontFamily }}
      className={`flex items-center gap-5 will-change-transform ${
        isRight ? 'flex-row-reverse text-end' : 'flex-row text-start'
      }`}
    >
      {showAvatar && (
        <div
          className="relative w-20 h-20 flex items-center justify-center shrink-0"
          style={{ filter: `hue-rotate(${hueRotate}deg)` }}
        >
          {theme === 'hearts' ? (
            <>
              <div className="absolute inset-0 rounded-full border-2 border-[#FF1E2D] shadow-[0_0_24px_rgba(229,9,20,0.8)]" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#2a0a0e] to-black flex items-center justify-center text-white font-extrabold text-lg">
                DZ
              </div>
              <span className="absolute -top-1.5 -end-1 text-base animate-bounce">❤️</span>
              <span className="absolute -bottom-1 -start-1 text-xs animate-pulse">💖</span>
            </>
          ) : theme === 'butterfly' ? (
            <>
              <div className="absolute inset-0 rounded-2xl border-2 border-orange-500 shadow-[0_0_26px_rgba(249,115,22,0.85)] dz-spin-slow" />
              <div className="relative w-16 h-16 rounded-xl bg-gradient-to-br from-[#2d1208] to-[#0a0a0d] border border-amber-400/60 flex items-center justify-center text-white font-extrabold text-lg">
                DZ
              </div>
              <span className="absolute -top-2.5 -start-2 text-lg animate-pulse">🦋</span>
              <span className="absolute -bottom-2 -end-2 text-base animate-bounce">🌹</span>
            </>
          ) : (
            <>
              <div className="absolute inset-0 rounded-2xl border-2 border-amber-500 shadow-[0_0_26px_rgba(245,183,0,0.8)] dz-spin-slow" />
              <div className="relative w-16 h-16 rounded-xl bg-gradient-to-br from-[#2a120a] to-black border border-rose-500/60 flex items-center justify-center text-white font-extrabold text-lg">
                DZ
              </div>
              <span className="absolute -top-2 -end-2 text-base">🌹</span>
              <span className="absolute -bottom-2 -start-2 text-base">🔥</span>
            </>
          )}
        </div>
      )}

      <div>
        <div
          className="font-extrabold leading-tight"
          style={{
            fontSize: `${Math.max(1, Math.min(3.5, nameSize))}rem`,
            color: nameColor,
            textShadow: `0 0 16px ${nameColor}aa`,
          }}
        >
          {username}
        </div>
        <div
          className={`flex items-center gap-1.5 mt-1 font-semibold ${
            isRight ? 'justify-end' : 'justify-start'
          }`}
          style={{
            fontSize: `${Math.max(0.8, Math.min(2.4, messageSize))}rem`,
            color: messageColor,
          }}
        >
          <Heart className="w-4 h-4 text-[#E50914] fill-current shrink-0 animate-pulse" />
          <span>{label}</span>
        </div>
      </div>
    </motion.div>
  );
};

export interface TotalFollowersVisualProps {
  theme: 'arc' | 'classic';
  accentColor: string;
  streamerName: string;
  label: string;
  count: number;
}

export const TotalFollowersVisual: React.FC<TotalFollowersVisualProps> = ({
  theme,
  accentColor,
  streamerName,
  label,
  count,
}) => {
  if (theme === 'arc') {
    return (
      <div className="relative w-full max-w-md py-6 px-3 flex items-center justify-center">
        {/* Glowing Horizontal Light Beam */}
        <div
          className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-[3px] rounded-full"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accentColor} 30%, #ffffff 50%, ${accentColor} 70%, transparent 100%)`,
            boxShadow: `0 0 22px ${accentColor}, 0 0 42px ${accentColor}`,
          }}
        />

        <div className="relative z-10 w-full flex items-center justify-between gap-3">
          <div
            className="text-xl sm:text-2xl font-black font-mono tracking-tight"
            style={{ color: accentColor, textShadow: `0 0 14px ${accentColor}` }}
          >
            {count.toLocaleString()}
          </div>

          <div
            className="w-16 h-16 rounded-full bg-black border-2 flex items-center justify-center text-white font-extrabold text-base shrink-0"
            style={{
              borderColor: accentColor,
              boxShadow: `0 0 28px ${accentColor}`,
            }}
          >
            DZ
          </div>

          <div
            className="text-xs sm:text-sm font-bold truncate max-w-[130px]"
            style={{ color: accentColor, textShadow: `0 0 10px ${accentColor}aa` }}
          >
            {label}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-52 rounded-2xl border-2 p-4 text-center space-y-1.5 bg-gradient-to-b from-[#1a0a0d] via-[#0c0c10] to-black"
      style={{
        borderColor: `${accentColor}99`,
        boxShadow: `0 0 30px ${accentColor}55`,
      }}
    >
      <div
        className="w-14 h-14 rounded-full mx-auto bg-[#18181E] border-2 flex items-center justify-center text-sm font-extrabold text-white"
        style={{ borderColor: accentColor, boxShadow: `0 0 14px ${accentColor}88` }}
      >
        DZ
      </div>
      <div className="text-xs font-bold text-white truncate">{streamerName}</div>
      <div className="text-[11px] text-zinc-300">{label}</div>
      <motion.div
        key={count}
        initial={{ scale: 1.18 }}
        animate={{ scale: 1 }}
        className="text-2xl font-black font-mono"
        style={{ color: accentColor, textShadow: `0 0 14px ${accentColor}` }}
      >
        {count.toLocaleString()}
      </motion.div>
    </div>
  );
};

export interface CoinJarVisualProps {
  theme: 'jar' | 'vase';
  total: number;
  showTotal: boolean;
  fallingCoins: Array<{ id: number; x: number; emoji: string }>;
}

export const CoinJarVisual: React.FC<CoinJarVisualProps> = ({
  theme,
  total,
  showTotal,
  fallingCoins,
}) => {
  const isJar = theme === 'jar';

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-[185px]">
      {/* Falling Coins */}
      <AnimatePresence>
        {fallingCoins.map((coin) => (
          <motion.div
            key={coin.id}
            initial={{ y: -70, opacity: 1, scale: 1.15 }}
            animate={{ y: 24, opacity: 0.9, scale: 0.9 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeIn' }}
            style={{ left: `${coin.x}%` }}
            className="absolute top-6 text-lg pointer-events-none"
          >
            {coin.emoji}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Side Donor Pills */}
      <div
        className={`absolute start-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full text-[11px] hidden sm:flex items-center gap-1 border ${
          isJar
            ? 'bg-fuchsia-950/80 border-fuchsia-400/70 text-fuchsia-100 shadow-[0_0_12px_rgba(232,121,249,0.5)]'
            : 'bg-[#18181E]/90 border-[#2a2a34] text-zinc-200'
        }`}
      >
        <span>Sam</span>
        <span className="text-[#F5B700] font-bold">300 🪙</span>
      </div>

      <div
        className={`absolute end-3 bottom-9 px-2.5 py-1 rounded-full text-[11px] hidden sm:flex items-center gap-1 border ${
          isJar
            ? 'bg-fuchsia-950/80 border-fuchsia-400/70 text-fuchsia-100 shadow-[0_0_12px_rgba(232,121,249,0.5)]'
            : 'bg-[#18181E]/90 border-[#2a2a34] text-zinc-200'
        }`}
      >
        <span>Alex</span>
        <span className="text-[#F5B700] font-bold">5 🌹</span>
      </div>

      {isJar ? (
        /* Neon Mason Jar SVG */
        <svg
          viewBox="0 0 120 120"
          className="w-28 h-28 drop-shadow-[0_0_18px_rgba(232,121,249,0.75)]"
        >
          <rect x="34" y="10" width="52" height="10" rx="3" fill="rgba(255,255,255,0.22)" stroke="#f0abfc" strokeWidth="2" />
          <path
            d="M36 20 H84 L92 34 V98 C92 106 86 112 78 112 H42 C34 112 28 106 28 98 V34 L36 20 Z"
            fill="rgba(217,70,239,0.12)"
            stroke="#f5d0fe"
            strokeWidth="2.5"
          />
          {/* Glowing bottom coins */}
          <ellipse cx="60" cy="98" rx="26" ry="8" fill="rgba(232,121,249,0.55)" />
          <circle cx="48" cy="95" r="4" fill="#f0abfc" />
          <circle cx="60" cy="99" r="5" fill="#F5B700" />
          <circle cx="72" cy="95" r="4" fill="#ec4899" />
        </svg>
      ) : (
        /* Curved Glass Vase SVG */
        <svg viewBox="0 0 120 110" className="w-28 h-24">
          <path
            d="M28 16 H92 C86 24 88 30 96 42 C104 54 100 90 84 96 H36 C20 90 16 54 24 42 C32 30 34 24 28 16 Z"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.52)"
            strokeWidth="2.5"
          />
          <ellipse cx="60" cy="16" rx="32" ry="5" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
        </svg>
      )}

      {showTotal && (
        <div
          className={`mt-1 flex items-center gap-1.5 text-base font-extrabold font-mono px-3 py-0.5 rounded-full ${
            isJar
              ? 'bg-fuchsia-600/80 text-white shadow-[0_0_14px_rgba(217,70,239,0.8)]'
              : 'text-[#F5B700]'
          }`}
        >
          <span>🪙</span>
          <span>{total.toLocaleString()}</span>
        </div>
      )}
    </div>
  );
};
