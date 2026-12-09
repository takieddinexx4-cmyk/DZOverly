import React, { useState } from 'react';
import { Trophy, Search, Download, ArrowUpDown } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

/**
 * Supporters from REAL session events only (gift value / likes aggregated
 * by the Connection Manager). Simulated events never appear here, and no
 * demo rows are seeded — empty means Not Available yet.
 */
export const SupportersPage: React.FC = () => {
  const { language, realStats, connection } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'coins' | 'likes'>('coins');

  const byUser = new Map<string, { username: string; displayName: string; coins: number; likes: number; gifts: number; lastSeen: number }>();
  for (const e of realStats?.supporters ?? []) {
    byUser.set(`${e.user.platform}:${e.user.userId}`, {
      username: e.user.username ? `@${e.user.username}` : e.user.displayName,
      displayName: e.user.displayName,
      coins: e.giftValue,
      likes: e.likeCount,
      gifts: e.giftCount,
      lastSeen: e.lastEventAt,
    });
  }
  for (const e of realStats?.likers ?? []) {
    const key = `${e.user.platform}:${e.user.userId}`;
    const prev = byUser.get(key);
    if (prev) {
      prev.likes = Math.max(prev.likes, e.likeCount);
      prev.lastSeen = Math.max(prev.lastSeen, e.lastEventAt);
    } else {
      byUser.set(key, {
        username: e.user.username ? `@${e.user.username}` : e.user.displayName,
        displayName: e.user.displayName,
        coins: e.giftValue,
        likes: e.likeCount,
        gifts: e.giftCount,
        lastSeen: e.lastEventAt,
      });
    }
  }

  const rows = [...byUser.values()]
    .filter((r) => r.username.toLowerCase().includes(query.toLowerCase()) || r.displayName.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b[sortBy] - a[sortBy]);

  const handleExportCsv = () => {
    if (rows.length === 0) {
      showToast(L('لا داعمون حقيقيون للتصدير بعد', 'No real supporters to export yet', 'Aucun soutien réel à exporter'), 'error');
      return;
    }
    const header = 'Username,DisplayName,Coins,Likes,Gifts,LastSeen\n';
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const body = rows
      .map((r) => [esc(r.username), esc(r.displayName), r.coins, r.likes, r.gifts, new Date(r.lastSeen).toISOString()].join(','))
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dzoverlay-supporters.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(L('تم تصدير CSV (بيانات حقيقية)', 'CSV exported (real data)', 'CSV exporté (données réelles)'), 'success');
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
              placeholder={L('ابحث باسم المستخدم…', 'Search @username…', 'Rechercher @pseudo…')}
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
              <span>{L('الترتيب:', 'Sort:', 'Tri :')} {sortBy === 'coins' ? L('العملات', 'Coins', 'Pièces') : L('الإعجاب', 'Likes', "J'aime")}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{L('تصدير CSV', 'Export CSV', 'Exporter CSV')}</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-zinc-500">
          {L(
            `بيانات حقيقية من أحداث الجلسة فقط — الحالة: ${connection.state}. المحاكاة لا تؤثر هنا.`,
            `Real session events only — state: ${connection.state}. Simulated events never affect this page.`,
            `Événements réels uniquement — état : ${connection.state}. La simulation n'affecte pas cette page.`,
          )}
        </p>
        {rows.length === 0 ? (
          <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-6 text-center text-xs text-zinc-500">
            {L('غير متاح — لا داعمون حقيقيون بعد. اتصل وبثّ مباشرة لتصل الهدايا والإعجابات.', 'Not Available — no real supporters yet. Connect while live to receive gifts and likes.', 'Non disponible — aucun soutien réel. Connectez-vous en direct.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-xs text-start">
              <thead>
                <tr className="border-b border-[#1F1F26] text-zinc-400">
                  <th className="py-2.5 px-3 text-start">{L('الداعم', 'Supporter', 'Soutien')}</th>
                  <th className="py-2.5 px-3 text-start">{L('العملات', 'Coins', 'Pièces')}</th>
                  <th className="py-2.5 px-3 text-start">{L('الإعجاب', 'Likes', "J'aime")}</th>
                  <th className="py-2.5 px-3 text-start">{L('الهدايا', 'Gifts', 'Cadeaux')}</th>
                  <th className="py-2.5 px-3 text-start">{L('آخر ظهور', 'Last seen', 'Dernière visite')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F26]">
                {rows.map((r) => (
                  <tr key={r.username} className="hover:bg-[#18181E]/60">
                    <td className="py-2.5 px-3 font-mono font-bold text-white" dir="ltr">
                      <span className="inline-flex items-center gap-1.5">
                        <Trophy className="w-3 h-3 text-[#F5B700]" />
                        {r.username}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#F5B700]">{r.coins.toLocaleString()}</td>
                    <td className="py-2.5 px-3 font-mono text-rose-400">{r.likes.toLocaleString()}</td>
                    <td className="py-2.5 px-3 font-mono text-zinc-200">{r.gifts.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-zinc-400 font-mono">{new Date(r.lastSeen).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
