import React, { useEffect, useState } from 'react';
import {
  Radio,
  Gift,
  Heart,
  MessageSquare,
  EyeOff,
  Eye,
  VolumeX,
  Ban,
  UserPlus,
  Send,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastOverlayEvent } from '../utils/broadcast';
import { ConnectionPanel } from '../components/connection/ConnectionPanel';
import { connectionManager } from '../connection/connectionManager';
import type { StreamEvent } from '../engine/types';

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
}

const ACTORS = ['@dz_king', '@sara_live', '@mehdi_16', '@lina_tv'];

/**
 * Simulator room: every event here is a labelled test event. Nothing is
 * seeded, and simulated events never feed the real session counters.
 */
export const LiveRoomPage: React.FC = () => {
  const { language, tiktokUsername, connectionStatus, connection, realStats } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();
  const ar = language === 'ar';
  const fr = language === 'fr';
  const pick = (a: string, e: string, f: string) => (ar ? a : fr ? f : e);

  const [hideComments, setHideComments] = useState(false);
  const [mutedUsers, setMutedUsers] = useState<string[]>([]);
  const [bannedUsers, setBannedUsers] = useState<string[]>([]);
  const [simInput, setSimInput] = useState('');
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [interactions, setInteractions] = useState<LiveInteraction[]>([]);
  const [realEvents, setRealEvents] = useState<StreamEvent[]>(() => connectionManager.getRealEvents());

  useEffect(() => {
    const sync = () => setRealEvents(connectionManager.getRealEvents());
    const unsubSnap = connectionManager.subscribe(sync);
    const unsubEvents = connectionManager.onEvent((e) => { if (!e.simulated) sync(); });
    sync();
    return () => { unsubSnap(); unsubEvents(); };
  }, []);

  const interactionLabel = (type: LiveInteraction['type']) =>
    type === 'gift'
      ? pick('هدية', 'Gift', 'Cadeau')
      : type === 'follow'
        ? pick('متابعة', 'Follow', 'Abonnement')
        : pick('إعجاب', 'Like', "J'aime");

  const simulateEvent = (kind: LiveInteraction['type']) => {
    const actor = ACTORS[Math.floor(Math.random() * ACTORS.length)];
    setInteractions((p) => [{ id: `${Date.now()}`, user: actor, type: kind }, ...p.slice(0, 12)]);
    if (kind === 'like') broadcastOverlayEvent({ type: 'like', username: actor, amount: 25, simulated: true });
    else if (kind === 'gift') broadcastOverlayEvent({ type: 'gift', username: actor, amount: 100, giftName: 'Galaxy', simulated: true });
    else broadcastOverlayEvent({ type: 'follow', username: actor, simulated: true });
    showToast(pick('أُرسل حدث محاكاة', 'Simulated event sent', 'Événement simulé envoyé'), 'success');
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
    broadcastOverlayEvent({ type: 'chat', username: newComment.user, message: newComment.text, simulated: true });
    setSimInput('');
  };

  const toggleMute = (user: string) => {
    const isMuted = mutedUsers.includes(user);
    setMutedUsers((prev) => (isMuted ? prev.filter((u) => u !== user) : [...prev, user]));
    showToast(
      `${user} ${isMuted ? pick('أُلغي كتمه', 'unmuted', 'son réactivé') : pick('كُتم', 'muted', 'mis en sourdine')}`,
      'success',
    );
  };

  const banUser = (user: string) => {
    setBannedUsers((prev) => (prev.includes(user) ? prev : [...prev, user]));
    setComments((prev) => prev.filter((c) => c.user !== user));
    showToast(`${user} ${pick('حُظر من الدردشة', 'banned from chat', 'banni du chat')}`, 'error');
  };

  const panelHead = 'px-4 py-3 border-b border-[#1F1F26] flex items-center justify-between gap-2';
  const panelTitle = 'flex items-center gap-2 text-sm font-bold text-white min-w-0';
  const emptyBox =
    'h-full min-h-[160px] flex items-center justify-center text-center text-xs text-zinc-500 px-3';

  return (
    <DashboardLayout title={t.nav.liveRoom} description={t.pageDescriptions.liveRoom}>
      {/* Real monitoring — real events only; simulated never feeds this */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
          <Radio className="w-4 h-4 text-[#22C55E]" />
          <span>{pick('مراقبة البث الحقيقية', 'Real live monitoring', 'Surveillance réelle')}</span>
          <span className="font-mono text-[11px] text-zinc-400" dir="ltr">{connection.state}</span>
        </div>
        <ConnectionPanel />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
          {([
            [pick('المشاهدون', 'Viewers', 'Spectateurs'), connection.viewers ?? realStats?.viewers],
            [pick('الإعجاب', 'Likes', "J'aime"), connection.totalLikes ?? realStats?.likes],
            [pick('المتابعون', 'Followers', 'Abonnés'), realStats?.followers],
            [pick('عملات الهدايا', 'Gift coins', 'Pièces cadeaux'), realStats ? realStats.giftCoins : null],
            [pick('الهدايا', 'Gifts', 'Cadeaux'), realStats ? realStats.giftCount : null],
            [pick('التعليقات', 'Comments', 'Commentaires'), realStats ? realStats.comments : null],
            [pick('أحداث حقيقية', 'Real events', 'Événements réels'), realStats ? realStats.events : null],
            [pick('آخر حدث', 'Last event', 'Dernier événement'), connection.lastEventType],
          ] as Array<[string, number | string | null | undefined]>).map(([label, value]) => (
            <div key={label} className="px-2.5 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26]">
              <div className="text-[10px] text-zinc-500">{label}</div>
              <div className="font-mono font-bold text-zinc-100">
                {value === null || value === undefined ? pick('غير متاح', 'Not Available', 'Non disponible') : typeof value === 'number' ? value.toLocaleString() : value}
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-1.5 max-h-[260px] overflow-y-auto">
            <div className="text-[11px] font-bold text-zinc-300">{pick('أحدث الأحداث الحقيقية', 'Latest real events', 'Derniers événements réels')}</div>
            {realEvents.length === 0 ? (
              <p className="text-[11px] text-zinc-500">{pick('لا أحداث حقيقية بعد. اتصل وبثّ مباشرة لتصل الأحداث.', 'No real events yet. Connect while live to receive events.', 'Aucun événement réel. Connectez-vous en direct.')}</p>
            ) : (
              [...realEvents].slice(-15).reverse().map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded bg-[#121216] border border-[#1F1F26]">
                  <span className="font-mono text-zinc-200 truncate" dir="ltr">@{ev.user.username || ev.user.displayName}</span>
                  <span className="text-zinc-400 shrink-0">{ev.type}{ev.type === 'chat' && ev.message ? `: ${ev.message}` : ''}</span>
                  <span className="font-mono text-zinc-500 shrink-0">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>
          <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-1.5 max-h-[260px] overflow-y-auto">
            <div className="text-[11px] font-bold text-zinc-300">{pick('أفضل الداعمين (حقيقي)', 'Top supporters (real)', 'Top soutiens (réel)')}</div>
            {!realStats || realStats.supporters.length === 0 ? (
              <p className="text-[11px] text-zinc-500">{pick('غير متاح — لا هدايا حقيقية بعد.', 'Not Available — no real gifts yet.', 'Non disponible — aucun cadeau réel.')}</p>
            ) : (
              realStats.supporters.map((e, i) => (
                <div key={`${e.user.platform}:${e.user.userId}`} className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded bg-[#121216] border border-[#1F1F26]">
                  <span className="font-mono text-zinc-200 truncate" dir="ltr">#{i + 1} @{e.user.username || e.user.displayName}</span>
                  <span className="font-mono text-[#F5B700] shrink-0">{e.giftValue.toLocaleString()} 🪙</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Simulator */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className={panelHead}>
            <div className={panelTitle}>
              <Radio className="w-4 h-4 text-[#E50914] shrink-0" />
              <span className="truncate">{pick('محاكي الأحداث', 'Event simulator', "Simulateur d'événements")}</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black shrink-0">SIMULATED</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                connectionStatus === 'connected'
                  ? 'bg-[#22C55E]/20 text-[#22C55E]'
                  : connectionStatus === 'connecting'
                    ? 'bg-amber-400/15 text-amber-300'
                    : 'bg-[#EF4444]/20 text-[#EF4444]'
              }`}
            >
              {t.common[connectionStatus]}
            </span>
          </div>

          <div className="p-4 flex flex-col gap-4">
            <div className="rounded-xl bg-black border border-[#1F1F26] flex flex-col items-center justify-center p-5 text-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] flex items-center justify-center text-white text-lg font-extrabold shadow-crimson mb-3">
                DZ
              </div>
              {tiktokUsername ? (
                <div className="text-sm font-bold text-white break-all" dir="ltr">
                  @{tiktokUsername}
                </div>
              ) : (
                <div className="text-sm font-bold text-zinc-300">{t.common.enterUsernameFirst}</div>
              )}
              <p className="text-xs text-zinc-400 mt-1">
                {pick(
                  'أزرار المحاكاة ترسل أحداث اختبار إلى الودجتات.',
                  'The buttons send test events to the widgets.',
                  'Les boutons envoient des événements de test aux widgets.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => simulateEvent('like')}
                className="py-2 px-1 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-rose-400 flex items-center justify-center gap-1"
              >
                <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="truncate">{pick('إعجاب', 'Like', "J'aime")}</span>
              </button>
              <button
                type="button"
                onClick={() => simulateEvent('gift')}
                className="py-2 px-1 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-[#F5B700] flex items-center justify-center gap-1"
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{pick('هدية', 'Gift', 'Cadeau')}</span>
              </button>
              <button
                type="button"
                onClick={() => simulateEvent('follow')}
                className="py-2 px-1 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-semibold text-purple-400 flex items-center justify-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{pick('متابعة', 'Follow', 'Abonnement')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Simulated interactions */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className={panelHead}>
            <div className={panelTitle}>
              <Gift className="w-4 h-4 text-[#E50914] shrink-0" />
              <span className="truncate">{pick('التفاعلات', 'Interactions', 'Interactions')}</span>
            </div>
          </div>
          <div className="p-4">
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-2 max-h-[340px] overflow-y-auto">
              {interactions.length === 0 ? (
                <div className={emptyBox}>
                  {pick('لا تفاعلات بعد. جرّب أزرار المحاكاة.', 'No interactions yet. Try the simulator buttons.', "Aucune interaction. Essayez les boutons du simulateur.")}
                </div>
              ) : (
                interactions.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#121216] border border-[#1F1F26] text-xs"
                  >
                    <span className="font-mono text-zinc-200 truncate" dir="ltr">
                      {item.user}
                    </span>
                    <span
                      className={`shrink-0 ${
                        item.type === 'gift' ? 'text-[#F5B700]' : item.type === 'follow' ? 'text-purple-400' : 'text-rose-400'
                      }`}
                    >
                      {interactionLabel(item.type)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Test comments + moderation */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden flex flex-col">
          <div className="h-[2px] w-full dz-card-top-glow" />
          <div className={panelHead}>
            <div className={panelTitle}>
              <MessageSquare className="w-4 h-4 text-[#E50914] shrink-0" />
              <span className="truncate">{pick('تعليقات الاختبار', 'Test comments', 'Commentaires de test')}</span>
            </div>
            <button
              type="button"
              onClick={() => setHideComments((h) => !h)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181E] border border-[#1F1F26] text-[11px] text-zinc-300 hover:text-white shrink-0"
            >
              {hideComments ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{hideComments ? pick('إظهار', 'Show', 'Afficher') : pick('إخفاء', 'Hide', 'Masquer')}</span>
            </button>
          </div>

          <div className="p-4 flex flex-col gap-3">
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-2.5 space-y-2 max-h-[300px] overflow-y-auto">
              {hideComments ? (
                <div className={emptyBox}>{pick('التعليقات مخفية', 'Comments hidden', 'Commentaires masqués')}</div>
              ) : comments.filter((c) => !bannedUsers.includes(c.user)).length === 0 ? (
                <div className={emptyBox}>
                  {pick('لا تعليقات بعد. أرسل تعليق اختبار بالأسفل.', 'No comments yet. Send a test comment below.', 'Aucun commentaire. Envoyez-en un ci-dessous.')}
                </div>
              ) : (
                comments
                  .filter((c) => !bannedUsers.includes(c.user))
                  .map((c) => {
                    const isMuted = mutedUsers.includes(c.user);
                    return (
                      <div
                        key={c.id}
                        className={`p-2.5 rounded-lg bg-[#121216] border border-[#1F1F26] text-xs space-y-1 ${isMuted ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-rose-400 truncate" dir="ltr">
                            {c.user}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] text-zinc-500 font-mono">{c.time}</span>
                            <button
                              type="button"
                              onClick={() => toggleMute(c.user)}
                              title={pick('كتم', 'Mute', 'Sourdine')}
                              aria-label={pick('كتم', 'Mute', 'Sourdine')}
                              className="p-1 rounded bg-[#18181E] text-zinc-400 hover:text-[#F5B700]"
                            >
                              <VolumeX className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => banUser(c.user)}
                              title={pick('حظر', 'Ban', 'Bannir')}
                              aria-label={pick('حظر', 'Ban', 'Bannir')}
                              className="p-1 rounded bg-[#18181E] text-zinc-400 hover:text-[#EF4444]"
                            >
                              <Ban className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-zinc-200 break-words">{c.text}</p>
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
                placeholder={pick('تعليق اختبار…', 'Test comment…', 'Commentaire de test…')}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
              />
              <button
                type="submit"
                aria-label={pick('إرسال', 'Send', 'Envoyer')}
                className="p-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white shrink-0"
              >
                <Send className="w-3.5 h-3.5 rtl:-scale-x-100" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
