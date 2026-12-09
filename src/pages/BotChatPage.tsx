import React, { useState } from 'react';
import { Bot, Plus, Trash2, ShieldAlert, Clock } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

interface BotCommand {
  id: string;
  cmd: string;
  reply: string;
}

export const BotChatPage: React.FC = () => {
  const { language } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const [commands, setCommands] = useState<BotCommand[]>([
    { id: '1', cmd: '!discord', reply: 'Join our Discord: discord.gg/dzoverlay' },
    { id: '2', cmd: '!rules', reply: 'Respect everyone in chat & enjoy the stream!' },
  ]);
  const [newCmd, setNewCmd] = useState('');
  const [newReply, setNewReply] = useState('');
  const [timerMsg, setTimerMsg] = useState('Follow the host & tap the screen!');
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [bannedWords, setBannedWords] = useState('spam, scam, http://');

  const handleAddCmd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCmd.trim() || !newReply.trim()) return;
    setCommands((prev) => [
      ...prev,
      { id: `${Date.now()}`, cmd: newCmd.trim(), reply: newReply.trim() },
    ]);
    setNewCmd('');
    setNewReply('');
    showToast(t.common.saved, 'success');
  };

  return (
    <DashboardLayout title={t.nav.botChat} description={t.pageDescriptions.botChat}>
      <p className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
        {L('هذه الإعدادات محلية فقط: لا توجد واجهة رسمية لإرسال ردود بوت إلى دردشة TikTok، فلا تُرسل الرسائل فعليًا إلى البث.', 'These settings are local only: there is no official API to post bot replies into TikTok chat, so messages are not actually sent to the stream.', "Ces réglages sont locaux : aucune API officielle ne permet de publier des réponses bot dans le chat TikTok.")}
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Custom Commands */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#E50914]" />
            <span>{L('أوامر مخصصة', 'Custom commands', 'Commandes personnalisées')}</span>
          </h3>

          <form onSubmit={handleAddCmd} className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                dir="ltr"
                value={newCmd}
                onChange={(e) => setNewCmd(e.target.value)}
                placeholder="!command"
                className="w-32 min-w-0 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
              />
              <input
                type="text"
                value={newReply}
                onChange={(e) => setNewReply(e.target.value)}
                placeholder={L('رد البوت…', 'Bot reply…', 'Réponse du bot…')}
                className="flex-1 min-w-[10rem] px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="space-y-2 text-xs">
            {commands.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26]"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-[#FF1E2D]" dir="ltr">
                    {c.cmd}
                  </span>
                  <p className="text-zinc-300 mt-0.5 break-words">{c.reply}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCommands((prev) => prev.filter((x) => x.id !== c.id))}
                  className="text-zinc-400 hover:text-[#EF4444] shrink-0" aria-label={L('حذف', 'Delete', 'Supprimer')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Timers & Auto-Mod */}
        <div className="space-y-4">
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-3 text-xs">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#E50914]" />
              <span>{L('رسالة مجدولة', 'Scheduled message', 'Message programmé')}</span>
            </h3>
            <input
              type="text"
              value={timerMsg}
              onChange={(e) => setTimerMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">{L('كل (بالدقائق):', 'Every (minutes):', 'Toutes les (minutes) :')}</span>
              <input
                type="number"
                min={1}
                max={60}
                value={timerMinutes}
                onChange={(e) => setTimerMinutes(Number(e.target.value))}
                className="w-20 px-2 py-1 rounded bg-[#18181E] border border-[#1F1F26] text-center text-white font-mono"
              />
            </div>
          </div>

          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-3 text-xs">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#E50914]" />
              <span>{L('كلمات محظورة', 'Banned words', 'Mots interdits')}</span>
            </h3>
            <textarea
              rows={3}
              value={bannedWords}
              onChange={(e) => setBannedWords(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
