import React, { useState } from 'react';
import { Crown, Heart, Coins, Layers } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';

interface RankEntry {
  rank: number;
  name: string;
  score: number;
}

const BAR_COLORS = [
  'from-yellow-500/90 to-amber-500/70 border-yellow-400',
  'from-zinc-400/80 to-zinc-500/60 border-zinc-300',
  'from-amber-700/85 to-orange-800/70 border-amber-500',
  'from-blue-600/80 to-blue-800/60 border-blue-400',
  'from-purple-600/80 to-purple-800/60 border-purple-400',
  'from-emerald-600/80 to-emerald-800/60 border-emerald-400',
  'from-rose-700/80 to-rose-900/60 border-rose-500',
  'from-amber-800/80 to-stone-800/60 border-amber-600',
  'from-cyan-700/80 to-slate-800/60 border-cyan-500',
  'from-indigo-700/80 to-slate-900/60 border-indigo-500',
];

function makeInitialEntries(base: number): RankEntry[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    rank: idx + 1,
    name: idx === 0 ? '@dz_king' : idx === 1 ? '@amina_dz' : idx === 2 ? '@yassine' : `User ${idx + 1}`,
    score: base > 0 ? Math.max(0, base - idx * Math.ceil(base / 12)) : 0,
  }));
}

const SteppedRankList: React.FC<{
  entries: RankEntry[];
  unitIcon: React.ReactNode;
}> = ({ entries, unitIcon }) => (
  <div className="w-full flex flex-col items-end gap-1 py-1">
    {entries.map((entry, idx) => {
      const widthPct = Math.max(38, 92 - idx * 5);
      return (
        <div
          key={entry.rank}
          style={{ width: `${widthPct}%` }}
          className={`flex items-center justify-between px-3 py-1 rounded-full border bg-gradient-to-r text-[11px] font-bold text-white transition-all ${BAR_COLORS[idx]}`}
        >
          <div className="flex items-center gap-1.5 font-mono">
            {unitIcon}
            <span>{entry.score.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="truncate max-w-[90px] text-zinc-100">{entry.name}</span>
            <span className="w-5 h-5 rounded-full bg-black/50 flex items-center justify-center text-[10px]">
              {entry.rank === 1 ? <Crown className="w-3 h-3 text-[#F5B700]" /> : entry.rank}
            </span>
          </div>
        </div>
      );
    })}
  </div>
);

export const TopRankingsPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];

  const [likesEntries, setLikesEntries] = useState<RankEntry[]>(() => makeInitialEntries(0));
  const [giftersEntries, setGiftersEntries] = useState<RankEntry[]>(() => makeInitialEntries(0));
  const [combinedEntries, setCombinedEntries] = useState<RankEntry[]>(() => makeInitialEntries(0));

  const bumpList = (
    setter: React.Dispatch<React.SetStateAction<RankEntry[]>>,
    amount: number
  ) => {
    setter((prev) =>
      prev.map((item, idx) => ({
        ...item,
        score: item.score + Math.max(1, Math.floor(amount / (idx + 1))),
      }))
    );
  };

  return (
    <DashboardLayout title={t.nav.top} description={t.pageDescriptions.top}>
      <div className="space-y-5">
        {/* 1. Top Likes Widget */}
        <WidgetCard
          widgetId="top-likes"
          title="Top Likes Widget"
          icon={<Heart className="w-4 h-4 fill-current" />}
          obsUrl={buildObsWidgetUrl('top-likes', account.uid, tiktokUsername)}
          showReset
          onReset={() => setLikesEntries(makeInitialEntries(0))}
          onTest={() => {
            bumpList(setLikesEntries, 150);
            broadcastOverlayEvent({ type: 'like', amount: 150 });
          }}
        >
          <SteppedRankList
            entries={likesEntries}
            unitIcon={<Heart className="w-3 h-3 text-rose-200 fill-current" />}
          />
        </WidgetCard>

        {/* 2. Top Gifters Widget */}
        <WidgetCard
          widgetId="top-gifters"
          title="Top Gifters Widget"
          icon={<Coins className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('top-gifters', account.uid, tiktokUsername)}
          showReset
          onReset={() => setGiftersEntries(makeInitialEntries(0))}
          onTest={() => {
            bumpList(setGiftersEntries, 500);
            broadcastOverlayEvent({ type: 'gift', amount: 500 });
          }}
        >
          <SteppedRankList
            entries={giftersEntries}
            unitIcon={<Coins className="w-3 h-3 text-yellow-200" />}
          />
        </WidgetCard>

        {/* 3. Combined Likes + Gifts + Shares (Single Link) */}
        <WidgetCard
          widgetId="top-combined"
          title="Combined Likes + Gifts + Shares (Single Link)"
          icon={<Layers className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('top-combined', account.uid, tiktokUsername)}
          showReset
          onReset={() => setCombinedEntries(makeInitialEntries(0))}
          onTest={() => {
            bumpList(setCombinedEntries, 300);
            broadcastOverlayEvent({ type: 'share', amount: 300 });
          }}
        >
          <SteppedRankList
            entries={combinedEntries}
            unitIcon={<Crown className="w-3 h-3 text-amber-200" />}
          />
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
