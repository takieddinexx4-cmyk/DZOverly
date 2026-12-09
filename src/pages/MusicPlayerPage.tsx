import React, { useState } from 'react';
import { Music, Plus, SkipForward, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { useToast } from '../components/ui/ToastProvider';

interface Track {
  id: string;
  title: string;
  requestedBy: string;
}

export const MusicPlayerPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  // No seeded fake requests — the queue starts empty (Not Available).
  const [queue, setQueue] = useState<Track[]>([]);
  const [songInput, setSongInput] = useState('');

  const currentTrack = queue[0] ?? { id: '0', title: L('لا مقطع في القائمة', 'No track in queue', 'Aucun titre dans la file'), requestedBy: '—' };

  const handleAddTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!songInput.trim()) return;
    setQueue((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        title: songInput.trim(),
        requestedBy: tiktokUsername ? `@${tiktokUsername}` : '@host',
      },
    ]);
    setSongInput('');
    showToast(L('أُضيف إلى القائمة', 'Added to queue', 'Ajouté à la file'), 'success');
  };

  const handleSkip = () => {
    if (queue.length <= 1) {
      showToast(L('لا يوجد مقطع تالٍ', 'No next track', 'Aucun titre suivant'), 'error');
      return;
    }
    setQueue((prev) => prev.slice(1));
    showToast(L('المقطع التالي', 'Next track', 'Titre suivant'), 'success');
  };

  return (
    <DashboardLayout title={t.nav.musicPlayer} description={t.pageDescriptions.musicPlayer}>
      <div className="space-y-5">
        <WidgetCard
          widgetId="music"
          title={L('ودجت المقطع الحالي', 'Current track widget', 'Widget titre actuel')}
          icon={<Music className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('music', account.uid, tiktokUsername)}
          onTest={handleSkip}
        >
          <div className="flex items-center gap-4 px-5 py-3 rounded-2xl bg-[#121216] border border-[#E50914]/40 shadow-crimson-sm">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] flex items-center justify-center text-white animate-pulse">
              <Music className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">{currentTrack.title}</div>
              <div className="text-xs text-zinc-400">{L('طلبته', 'Requested by', 'Demandé par')} <span dir="ltr">{currentTrack.requestedBy}</span></div>
            </div>
          </div>
        </WidgetCard>

        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">{L('قائمة الطلبات', 'Request queue', 'File des demandes')} ({queue.length})</h3>
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#E50914] text-xs font-semibold text-white transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>{L('التالي', 'Next', 'Suivant')}</span>
            </button>
          </div>

          <form onSubmit={handleAddTrack} className="flex gap-2 text-xs">
            <input
              type="text"
              value={songInput}
              onChange={(e) => setSongInput(e.target.value)}
              placeholder={L('عنوان المقطع أو رابطه…', 'Track title or URL…', 'Titre ou URL…')}
              className="flex-1 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>{L('إضافة', 'Add', 'Ajouter')}</span>
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {queue.map((track, idx) => (
              <div
                key={track.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[#E50914] font-bold">#{idx + 1}</span>
                  <span className="text-white font-medium truncate">{track.title}</span>
                  <span className="text-zinc-500 shrink-0" dir="ltr">({track.requestedBy})</span>
                </div>
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => setQueue((prev) => prev.filter((t) => t.id !== track.id))}
                    className="text-zinc-400 hover:text-[#EF4444] shrink-0" aria-label={L('حذف', 'Delete', 'Supprimer')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
