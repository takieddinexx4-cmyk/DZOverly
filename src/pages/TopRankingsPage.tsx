import React, { useState } from 'react';
import { Crown, Heart, Coins, Layers, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';
import { playAlertSound } from '../utils/soundFx';

interface RankEntry {
  rank: number;
  name: string;
  score: number;
}

type LeaderboardStyle = 'stepped' | 'cards' | 'cyber';

const BAR_COLORS = [
  'from-yellow-500/95 to-amber-500/75 border-yellow-400 shadow-[0_0_16px_rgba(245,183,0,0.45)]',
  'from-zinc-400/85 to-zinc-500/65 border-zinc-300',
  'from-amber-700/85 to-orange-800/70 border-amber-500',
  'from-blue-600/80 to-blue-800/60 border-blue-400',
  'from-purple-600/80 to-purple-800/60 border-purple-400',
  'from-emerald-600/80 to-emerald-800/60 border-emerald-400',
  'from-rose-700/80 to-rose-900/60 border-rose-500',
  'from-amber-800/80 to-stone-800/60 border-amber-600',
  'from-cyan-700/80 to-slate-800/60 border-cyan-500',
  'from-indigo-700/80 to-slate-900/60 border-indigo-500',
];

// Rankings come from REAL session events only (Connection Manager
// aggregates). No seeded names/scores; empty = waiting for real events.
function toEntries(rows: Array<{ name: string; score: number }>): RankEntry[] {
  return rows
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((r, idx) => ({ rank: idx + 1, name: r.name, score: r.score }));
}

const AnimatedRankList: React.FC<{
  entries: RankEntry[];
  unitIcon: React.ReactNode;
  styleMode: LeaderboardStyle;
}> = ({ entries, unitIcon, styleMode }) => {
  if (entries.length === 0) {
    return (
      <div className="w-full py-8 text-center text-xs text-zinc-500">
        Not Available — waiting for real events (simulated tests do not enter rankings)
      </div>
    );
  }
  if (styleMode === 'cards') {
    return (
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 py-1">
        {entries.slice(0, 6).map((entry, idx) => (
          <motion.div
            key={entry.rank}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`relative overflow-hidden flex items-center justify-between px-3 py-2 rounded-xl border bg-gradient-to-r ${BAR_COLORS[idx]}`}
          >
            {idx === 0 && (
              <div className="pointer-events-none absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent dz-shimmer-sweep" />
            )}
            <div className="flex items-center gap-2 relative z-10">
              <span className="w-6 h-6 rounded-full bg-black/50 flex items-center justify-center text-[11px] font-black">
                {entry.rank === 1 ? <Crown className="w-3.5 h-3.5 text-[#F5B700]" /> : entry.rank}
              </span>
              <span className="text-xs font-bold text-white truncate max-w-[100px]" dir="ltr">
                {entry.name}
              </span>
            </div>
            <div className="flex items-center gap-1 font-mono text-xs font-extrabold text-white relative z-10">
              {unitIcon}
              <span>{entry.score.toLocaleString()}</span>
            </div>
          </motion.div>
        ))}
      </div>
    );
  }

  if (styleMode === 'cyber') {
    return (
      <div className="w-full space-y-1.5 py-1 max-w-md mx-auto">
        {entries.slice(0, 8).map((entry, idx) => (
          <motion.div
            key={entry.rank}
            layout
            className={`flex items-center justify-between px-3.5 py-1.5 rounded-lg border bg-[#0c0c12]/90 text-xs ${
              idx === 0
                ? 'border-[#F5B700] shadow-gold'
                : idx === 1
                ? 'border-zinc-400/70'
                : idx === 2
                ? 'border-amber-600/70'
                : 'border-[#E50914]/35'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="font-mono font-black text-[#FF1E2D] w-5">#{entry.rank}</span>
              <span className="font-bold text-white truncate max-w-[110px]" dir="ltr">
                {entry.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono font-bold text-[#F5B700]">
              {unitIcon}
              <span>{entry.score.toLocaleString()}</span>
            </div>
          </motion.div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-end gap-1 py-1">
      {entries.map((entry, idx) => {
        const widthPct = Math.max(38, 94 - idx * 5);
        return (
          <motion.div
            key={entry.rank}
            layout
            style={{ width: `${widthPct}%` }}
            className={`relative overflow-hidden flex items-center justify-between px-3 py-1 rounded-full border bg-gradient-to-r text-[11px] font-bold text-white transition-all ${BAR_COLORS[idx]}`}
          >
            {idx === 0 && (
              <div className="pointer-events-none absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent dz-shimmer-sweep" />
            )}
            <div className="flex items-center gap-1.5 font-mono relative z-10">
              {unitIcon}
              <span>{entry.score.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2 relative z-10">
              <span className="truncate max-w-[90px] text-zinc-100" dir="ltr">
                {entry.name}
              </span>
              <span className="w-5 h-5 rounded-full bg-black/50 flex items-center justify-center text-[10px]">
                {entry.rank === 1 ? <Crown className="w-3 h-3 text-[#F5B700]" /> : entry.rank}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

export const TopRankingsPage: React.FC = () => {
  const { language, account, tiktokUsername, realStats } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);

  const [styleMode, setStyleMode] = useState<LeaderboardStyle>('stepped');
  // Local baselines: Reset zeroes the display from now on without
  // deleting real session history.
  const [baselines, setBaselines] = useState<Record<string, Record<string, number>>>({});

  const applyBaseline = (key: string, rows: Array<{ name: string; score: number }>) =>
    toEntries(rows.map((r) => ({ name: r.name, score: Math.max(0, r.score - (baselines[key]?.[r.name] ?? 0)) })));

  const nameOf = (e: { user: { username: string; displayName: string } }) =>
    e.user.username ? `@${e.user.username}` : e.user.displayName;

  const likesRows = (realStats?.likers ?? []).map((e) => ({ name: nameOf(e), score: e.likeCount }));
  const giftRows = (realStats?.supporters ?? []).map((e) => ({ name: nameOf(e), score: e.giftValue }));
  const combinedMap = new Map<string, number>();
  for (const r of [...likesRows, ...giftRows]) combinedMap.set(r.name, (combinedMap.get(r.name) ?? 0) + r.score);
  const combinedRows = [...combinedMap.entries()].map(([name, score]) => ({ name, score }));

  const likesEntries = applyBaseline('likes', likesRows);
  const giftersEntries = applyBaseline('gifts', giftRows);
  const combinedEntries = applyBaseline('combined', combinedRows);

  const resetList = (key: string, rows: Array<{ name: string; score: number }>) => {
    setBaselines((prev) => ({
      ...prev,
      [key]: Object.fromEntries(rows.map((r) => [r.name, r.score])),
    }));
  };

  return (
    <DashboardLayout title={t.nav.top} description={t.pageDescriptions.top}>
      {/* Visual Style Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121216] border border-[#1F1F26] px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sparkles className="w-4 h-4 text-[#F5B700]" />
          <span>{L('تصميم قائمة المتصدرين:', 'Leaderboard style:', 'Style du classement :')}</span>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: 'stepped', label: L('أشرطة متدرجة', 'Stepped bars', 'Barres étagées') },
              { id: 'cards', label: L('بطاقات', 'Cards', 'Cartes') },
              { id: 'cyber', label: L('زجاجي', 'Glass', 'Verre') },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStyleMode(s.id)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                styleMode === s.id
                  ? 'bg-[#E50914] border-[#E50914] text-white shadow-crimson-sm'
                  : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {/* 1. Top Likes Widget */}
        <WidgetCard
          widgetId="top-likes"
          title={L('ودجت متصدري الإعجاب', 'Top likers widget', "Widget top J'aime")}
          icon={<Heart className="w-4 h-4 fill-current" />}
          obsUrl={buildObsWidgetUrl('top-likes', account.uid, tiktokUsername, { style: styleMode })}
          showReset
          onReset={() => resetList('likes', likesRows)}
          onTest={() => {
            playAlertSound('rank', true);
            broadcastOverlayEvent({ type: 'like', amount: 150, simulated: true });
          }}
        >
          <AnimatedRankList
            entries={likesEntries}
            styleMode={styleMode}
            unitIcon={<Heart className="w-3 h-3 text-rose-200 fill-current" />}
          />
        </WidgetCard>

        {/* 2. Top Gifters Widget */}
        <WidgetCard
          widgetId="top-gifters"
          title={L('ودجت متصدري الهدايا', 'Top gifters widget', 'Widget top cadeaux')}
          icon={<Coins className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('top-gifters', account.uid, tiktokUsername, { style: styleMode })}
          showReset
          onReset={() => resetList('gifts', giftRows)}
          onTest={() => {
            playAlertSound('rank', true);
            broadcastOverlayEvent({ type: 'gift', amount: 500, simulated: true });
          }}
        >
          <AnimatedRankList
            entries={giftersEntries}
            styleMode={styleMode}
            unitIcon={<Coins className="w-3 h-3 text-yellow-200" />}
          />
        </WidgetCard>

        {/* 3. Combined Likes + Gifts + Shares (Single Link) */}
        <WidgetCard
          widgetId="top-combined"
          title={L('ودجت المتصدرين الموحّد (إعجاب + هدايا + مشاركات)', 'Combined leaderboard widget (likes + gifts + shares)', 'Widget classement combiné (J\'aime + cadeaux + partages)')}
          icon={<Layers className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('top-combined', account.uid, tiktokUsername, { style: styleMode })}
          showReset
          onReset={() => resetList('combined', combinedRows)}
          onTest={() => {
            playAlertSound('rank', true);
            broadcastOverlayEvent({ type: 'share', amount: 300, simulated: true });
          }}
        >
          <AnimatedRankList
            entries={combinedEntries}
            styleMode={styleMode}
            unitIcon={<Crown className="w-3 h-3 text-amber-200" />}
          />
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
