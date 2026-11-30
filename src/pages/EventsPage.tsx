import React, { useState } from 'react';
import { History, RotateCw, Heart, Gift, UserPlus, Share2 } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastOverlayEvent } from '../utils/broadcast';

interface LiveEventItem {
  id: string;
  type: 'gift' | 'follow' | 'like' | 'share';
  user: string;
  detail: string;
  time: string;
}

const INITIAL_EVENTS: LiveEventItem[] = [
  { id: 'e1', type: 'gift', user: '@dz_king', detail: 'Lion Gift (29,999)', time: '1m ago' },
  { id: 'e2', type: 'follow', user: '@amina_live', detail: 'New Follower', time: '2m ago' },
  { id: 'e3', type: 'like', user: '@yassine_16', detail: 'Sent 200 likes', time: '4m ago' },
  { id: 'e4', type: 'share', user: '@nina_tv', detail: 'Shared the live stream', time: '5m ago' },
  { id: 'e5', type: 'gift', user: '@sam_pro', detail: 'Rose ×10', time: '7m ago' },
];

export const EventsPage: React.FC = () => {
  const { language } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'gift' | 'follow' | 'like' | 'share'>('all');

  const filtered =
    filter === 'all' ? INITIAL_EVENTS : INITIAL_EVENTS.filter((e) => e.type === filter);

  const handleReplay = (ev: LiveEventItem) => {
    broadcastOverlayEvent({
      type: ev.type,
      username: ev.user,
      message: ev.detail,
    });
    showToast(`Replayed ${ev.type} from ${ev.user}`, 'success');
  };

  return (
    <DashboardLayout title={t.nav.latestEvents} description={t.pageDescriptions.latestEvents}>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <History className="w-4 h-4 text-[#E50914]" />
            <span>{t.nav.latestEvents}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(['all', 'gift', 'follow', 'like', 'share'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg capitalize border ${
                  filter === f
                    ? 'bg-[#E50914] border-[#E50914] text-white font-bold'
                    : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs"
            >
              <div className="flex items-center gap-3">
                {ev.type === 'gift' && <Gift className="w-4 h-4 text-[#F5B700]" />}
                {ev.type === 'follow' && <UserPlus className="w-4 h-4 text-purple-400" />}
                {ev.type === 'like' && <Heart className="w-4 h-4 text-rose-500 fill-current" />}
                {ev.type === 'share' && <Share2 className="w-4 h-4 text-blue-400" />}
                <div>
                  <span className="font-mono font-bold text-white" dir="ltr">
                    {ev.user}
                  </span>
                  <span className="text-zinc-400 ms-2">{ev.detail}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-zinc-500">{ev.time}</span>
                <button
                  type="button"
                  onClick={() => handleReplay(ev)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#E50914] text-zinc-100 font-semibold transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};
