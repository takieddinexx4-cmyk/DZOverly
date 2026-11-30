import React, { useState } from 'react';
import { Trophy, Search, Download, ArrowUpDown } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

interface SupporterRow {
  username: string;
  coins: number;
  likes: number;
  tier: 'VIP' | 'Gold' | 'Silver';
  lastSeen: string;
}

const SUPPORTERS: SupporterRow[] = [
  { username: '@dz_king', coins: 29999, likes: 12400, tier: 'VIP', lastSeen: '2026-11-30' },
  { username: '@amina_live', coins: 8400, likes: 9200, tier: 'Gold', lastSeen: '2026-11-30' },
  { username: '@yassine_tv', coins: 4200, likes: 15100, tier: 'Gold', lastSeen: '2026-11-29' },
  { username: '@sam_pro', coins: 1500, likes: 3800, tier: 'Silver', lastSeen: '2026-11-29' },
  { username: '@nina_99', coins: 950, likes: 6400, tier: 'Silver', lastSeen: '2026-11-28' },
];

export const SupportersPage: React.FC = () => {
  const { language } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'coins' | 'likes'>('coins');

  const rows = SUPPORTERS.filter((r) =>
    r.username.toLowerCase().includes(query.toLowerCase())
  ).sort((a, b) => b[sortBy] - a[sortBy]);

  const handleExportCsv = () => {
    const header = 'Username,Coins,Likes,Tier,LastSeen\n';
    const body = rows
      .map((r) => `${r.username},${r.coins},${r.likes},${r.tier},${r.lastSeen}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dzoverlay-supporters.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Supporters CSV exported', 'success');
  };

  return (
    <DashboardLayout title={t.nav.supporters} description={t.pageDescriptions.supporters}>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-xs">
            <Search className="w-4 h-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search @username..."
              className="w-full px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-white"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSortBy((s) => (s === 'coins' ? 'likes' : 'coins'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-200"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#E50914]" />
              <span>Sort: {sortBy}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-[#1F1F26] text-zinc-400">
                <th className="py-2.5 px-3 text-start">Supporter</th>
                <th className="py-2.5 px-3 text-start">Coins</th>
                <th className="py-2.5 px-3 text-start">Likes</th>
                <th className="py-2.5 px-3 text-start">Tier</th>
                <th className="py-2.5 px-3 text-start">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1F26]">
              {rows.map((r) => (
                <tr key={r.username} className="hover:bg-[#18181E]/60">
                  <td className="py-2.5 px-3 font-mono font-bold text-white" dir="ltr">
                    {r.username}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#F5B700]">{r.coins.toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-mono text-rose-400">{r.likes.toLocaleString()}</td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#18181E] border border-[#2a2a34] text-zinc-200">
                      <Trophy className="w-3 h-3 text-[#F5B700]" />
                      {r.tier}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-zinc-400 font-mono">{r.lastSeen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};
