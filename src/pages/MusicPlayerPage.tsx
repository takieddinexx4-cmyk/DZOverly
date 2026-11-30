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
  const { showToast } = useToast();

  const [queue, setQueue] = useState<Track[]>([
    { id: '1', title: 'Cheb Khaled — Aicha (Remix)', requestedBy: '@dz_king' },
    { id: '2', title: 'Soolking — Guerilla', requestedBy: '@amina_dz' },
    { id: '3', title: 'Daft Punk — Harder Better', requestedBy: '@alex_pro' },
  ]);
  const [songInput, setSongInput] = useState('');

  const currentTrack = queue[0] ?? { id: '0', title: 'No track playing', requestedBy: '—' };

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
    showToast('Track added to queue', 'success');
  };

  const handleSkip = () => {
    setQueue((prev) => (prev.length > 1 ? prev.slice(1) : prev));
    showToast('Skipped to next track', 'success');
  };

  return (
    <DashboardLayout title={t.nav.musicPlayer} description={t.pageDescriptions.musicPlayer}>
      <div className="space-y-5">
        <WidgetCard
          widgetId="music"
          title="Now Playing Music Widget"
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
              <div className="text-xs text-zinc-400">Requested by {currentTrack.requestedBy}</div>
            </div>
          </div>
        </WidgetCard>

        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Song Request Queue ({queue.length})</h3>
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#E50914] text-xs font-semibold text-white transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>Next Track</span>
            </button>
          </div>

          <form onSubmit={handleAddTrack} className="flex gap-2 text-xs">
            <input
              type="text"
              value={songInput}
              onChange={(e) => setSongInput(e.target.value)}
              placeholder="Song title or URL..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {queue.map((track, idx) => (
              <div
                key={track.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[#E50914] font-bold">#{idx + 1}</span>
                  <span className="text-white font-medium">{track.title}</span>
                  <span className="text-zinc-500">({track.requestedBy})</span>
                </div>
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => setQueue((prev) => prev.filter((t) => t.id !== track.id))}
                    className="text-zinc-400 hover:text-[#EF4444]"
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
