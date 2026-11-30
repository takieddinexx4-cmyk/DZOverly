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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Custom Commands */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#E50914]" />
            <span>Custom Commands</span>
          </h3>

          <form onSubmit={handleAddCmd} className="space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={newCmd}
                onChange={(e) => setNewCmd(e.target.value)}
                placeholder="!command"
                className="w-32 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
              />
              <input
                type="text"
                value={newReply}
                onChange={(e) => setNewReply(e.target.value)}
                placeholder="Bot reply..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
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
                <div>
                  <span className="font-mono font-bold text-[#FF1E2D]" dir="ltr">
                    {c.cmd}
                  </span>
                  <p className="text-zinc-300 mt-0.5">{c.reply}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCommands((prev) => prev.filter((x) => x.id !== c.id))}
                  className="text-zinc-400 hover:text-[#EF4444]"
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
              <span>Scheduled Timer Message</span>
            </h3>
            <input
              type="text"
              value={timerMsg}
              onChange={(e) => setTimerMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Interval (minutes):</span>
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
              <span>Auto-Mod Banned Words</span>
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
