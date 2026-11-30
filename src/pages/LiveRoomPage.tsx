import React, { useState } from 'react';
import {
  Radio,
  Gift,
  Heart,
  MessageSquare,
  EyeOff,
  Eye,
  VolumeX,
  Ban,
  Play,
  Package,
  Coins,
  Send,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastOverlayEvent } from '../utils/broadcast';

interface LiveComment {
  id: string;
  user: string;
  text: string;
  time: string;
}

interface LiveInteraction {
  id: string;
  user: string;
  type: 'gift' | 'like' | 'follow';
  detail: string;
}

export const LiveRoomPage: React.FC = () => {
  const { language, tiktokUsername, connectionStatus, liveStats, updateLiveStats } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const [hideComments, setHideComments] = useState(false);
  const [mutedUsers, setMutedUsers] = useState<string[]>([]);
  const [bannedUsers, setBannedUsers] = useState<string[]>([]);
  const [treasureBoxes, setTreasureBoxes] = useState(3);
  const [coinBags, setCoinBags] = useState(7);
  const [simInput, setSimInput] = useState('');

  const [comments, setComments] = useState<LiveComment[]>([
    { id: 'c1', user: '@yassine_dz', text: 'بالتوفيق في البث 🔥', time: '13:32' },
    { id: 'c2', user: '@amina_live', text: 'Great stream setup!', time: '13:33' },
    { id: 'c3', user: '@karim_tv', text: 'Super overlay DZ!', time: '13:34' },
  ]);

  const [interactions, setInteractions] = useState<LiveInteraction[]>([
    { id: 'i1', user: '@sam_dz', type: 'gift', detail: 'Rose ×5 (5 coins)' },
    { id: 'i2', user: '@nina_99', type: 'follow', detail: 'Followed the host' },
    { id: 'i3', user: '@alex_pro', type: 'like', detail: 'Sent 50 likes' },
  ]);

  const simulateEvent = (kind: 'like' | 'gift' | 'follow') => {
    const actors = ['@dz_king', '@sara_live', '@mehdi_16', '@lina_tv'];
    const actor = actors[Math.floor(Math.random() * actors.length)];

    if (kind === 'like') {
      updateLiveStats({ likes: liveStats.likes + 25 });
      setInteractions((p) => [{ id: `${Date.now()}`, user: actor, type: 'like', detail: 'Sent 25 likes' }, ...p.slice(0, 12)]);
      broadcastOverlayEvent({ type: 'like', username: actor, amount: 25 });
    } else if (kind === 'gift') {
      updateLiveStats({ diamonds: liveStats.diamonds + 100 });
      setCoinBags((b) => b + 1);
      setInteractions((p) => [{ id: `${Date.now()}`, user: actor, type: 'gift', detail: 'Galaxy Gift (+100)' }, ...p.slice(0, 12)]);
      broadcastOverlayEvent({ type: 'gift', username: actor, amount: 100, giftName: 'Galaxy' });
    } else {
      updateLiveStats({ followers: liveStats.followers + 1 });
      setInteractions((p) => [{ id: `${Date.now()}`, user: actor, type: 'follow', detail: 'New Follower' }, ...p.slice(0, 12)]);
      broadcastOverlayEvent({ type: 'follow', username: actor });
    }
    showToast(t.common.testSent, 'success');
  };

  const handleSendSimComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simInput.trim()) return;
    const newComment: LiveComment = {
      id: `${Date.now()}`,
      user: tiktokUsername ? `@${tiktokUsername}` : '@host_test',
      text: simInput.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setComments((p) => [newComment, ...p.slice(0, 18)]);
    broadcastOverlayEvent({ type: 'chat', username: newComment.user, message: newComment.text });
    setSimInput('');
  };

  const toggleMute = (user: string) => {
    setMutedUsers((prev) =>
      prev.includes(user) ? prev.filter((u) => u !== user) : [...prev, user]
    );
    showToast(`${user} ${mutedUsers.includes(user) ? 'unmuted' : 'muted'}`, 'success');
  };

  const banUser = (user: string) => {
    setBannedUsers((prev) => (prev.includes(user) ? prev : [...prev, user]));
    setComments((prev) => prev.filter((c) => c.user !== user));
    showToast(`${user} banned from live chat`, 'error');
  };

  return (
    <DashboardLayout title={t.nav.liveRoom} description={t.pageDescriptions.liveRoom}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel 1: Stream Preview + Simulator */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className="px-4 py-3 border-b border-[#1F1F26] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Radio className="w-4 h-4 text-[#E50914]" />
              <span>{language === 'ar' ? 'معاينة البث والمحاكي' : 'Stream Preview & Simulator'}</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                connectionStatus === 'connected'
                  ? 'bg-[#22C55E]/20 text-[#22C55E]'
                  : 'bg-[#EF4444]/20 text-[#EF4444]'
              }`}
            >
              {t.common[connectionStatus]}
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-4">
            <div className="relative rounded-xl bg-black border border-[#1F1F26] aspect-[9/12] max-h-[300px] flex flex-col items-center justify-center p-4 text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] flex items-center justify-center text-white text-xl font-extrabold shadow-crimson mb-3">
                DZ
              </div>
              <div className="text-sm font-bold text-white" dir="ltr">
                {tiktokUsername ? `@${tiktokUsername}` : '@tiktok_streamer'}
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                {language === 'ar'
                  ? 'استخدم أزرار المحاكاة بالأسفل لتجربة التفاعلات المباشرة'
                  : 'Use simulator buttons below to test live stream events'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => simulateEvent('like')}
                className="py-2 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-rose-400 flex items-center justify-center gap-1"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>Like</span>
              </button>
              <button
                type="button"
                onClick={() => simulateEvent('gift')}
                className="py-2 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-[#F5B700] flex items-center justify-center gap-1"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Gift</span>
              </button>
              <button
                type="button"
                onClick={() => simulateEvent('follow')}
                className="py-2 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-purple-400 flex items-center justify-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Follow</span>
              </button>
            </div>
          </div>
        </div>

        {/* Panel 2: Interactions + Treasure Box & Coin Bag */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className="px-4 py-3 border-b border-[#1F1F26] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Gift className="w-4 h-4 text-[#E50914]" />
              <span>{language === 'ar' ? 'التفاعلات والصناديق' : 'Interactions & Drops'}</span>
            </div>
          </div>

          <div className="p-4 space-y-3 flex-1 flex flex-col">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#18181E] border border-[#1F1F26] p-3 flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#F5B700]" />
                <div>
                  <div className="text-[10px] text-zinc-400">Treasure Box</div>
                  <div className="text-base font-extrabold font-mono text-white">{treasureBoxes}</div>
                </div>
              </div>
              <div className="rounded-xl bg-[#18181E] border border-[#1F1F26] p-3 flex items-center gap-2.5">
                <Coins className="w-5 h-5 text-[#22C55E]" />
                <div>
                  <div className="text-[10px] text-zinc-400">Coin Bag</div>
                  <div className="text-base font-extrabold font-mono text-white">{coinBags}</div>
                </div>
              </div>
            </div>

            <div className="flex-1 rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-2 max-h-[300px] overflow-y-auto">
              {interactions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#121216] border border-[#1F1F26] text-xs"
                >
                  <span className="font-mono text-zinc-200" dir="ltr">
                    {item.user}
                  </span>
                  <span
                    className={
                      item.type === 'gift'
                        ? 'text-[#F5B700]'
                        : item.type === 'follow'
                        ? 'text-purple-400'
                        : 'text-rose-400'
                    }
                  >
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel 3: Live Comments + Moderation */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className="px-4 py-3 border-b border-[#1F1F26] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquare className="w-4 h-4 text-[#E50914]" />
              <span>{language === 'ar' ? 'التعليقات الحية' : 'Live Comments'}</span>
            </div>
            <button
              type="button"
              onClick={() => setHideComments((h) => !h)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181E] border border-[#1F1F26] text-[11px] text-zinc-300 hover:text-white"
            >
              {hideComments ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{hideComments ? (language === 'ar' ? 'إظهار' : 'Show') : (language === 'ar' ? 'إخفاء' : 'Hide')}</span>
            </button>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex-1 rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-2 max-h-[300px] overflow-y-auto">
              {hideComments ? (
                <div className="h-full min-h-[160px] flex items-center justify-center text-xs text-zinc-500">
                  {language === 'ar' ? 'التعليقات مخفية مؤقتاً' : 'Comments hidden'}
                </div>
              ) : (
                comments
                  .filter((c) => !bannedUsers.includes(c.user))
                  .map((c) => {
                    const isMuted = mutedUsers.includes(c.user);
                    return (
                      <div
                        key={c.id}
                        className={`p-2.5 rounded-lg bg-[#121216] border border-[#1F1F26] text-xs space-y-1 ${
                          isMuted ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-rose-400" dir="ltr">
                            {c.user}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleMute(c.user)}
                              title="Mute"
                              className="p-1 rounded bg-[#18181E] text-zinc-400 hover:text-[#F5B700]"
                            >
                              <VolumeX className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => banUser(c.user)}
                              title="Ban"
                              className="p-1 rounded bg-[#18181E] text-zinc-400 hover:text-[#EF4444]"
                            >
                              <Ban className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-zinc-200">{c.text}</p>
                      </div>
                    );
                  })
              )}
            </div>

            <form onSubmit={handleSendSimComment} className="flex items-center gap-2">
              <input
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder={language === 'ar' ? 'أرسل تعليقاً تجريبياً...' : 'Send test comment...'}
                className="flex-1 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-white focus:outline-none focus:border-[#E50914]"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
