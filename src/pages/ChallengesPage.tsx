import React, { useEffect, useState } from 'react';
import { Timer, Disc, Plus } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';

const WHEEL_PRIZES = ['VIP Badge', '+5 Min', 'Song Request', 'Shoutout', 'Rose ×10', 'Mystery'];

export const ChallengesPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];

  // Subathon Timer
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const [running, setRunning] = useState(true);

  // Spin Wheel
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const formatTime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  };

  const handleSpin = () => {
    const extra = 720 + Math.floor(Math.random() * 360);
    const nextRot = rotation + extra;
    setRotation(nextRot);
    const idx = Math.floor(((360 - (nextRot % 360)) / 360) * WHEEL_PRIZES.length) % WHEEL_PRIZES.length;
    setTimeout(() => setWinner(WHEEL_PRIZES[idx]), 1200);
  };

  return (
    <DashboardLayout title={t.nav.challenges} description={t.pageDescriptions.challenges}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Subathon Timer */}
        <WidgetCard
          widgetId="timer"
          title="Subathon Gift Timer"
          icon={<Timer className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('timer', account.uid, tiktokUsername)}
          showReset
          onReset={() => setSecondsLeft(1800)}
          onTest={() => setSecondsLeft((s) => s + 120)}
        >
          <div className="text-center space-y-3">
            <div
              dir="ltr"
              className="text-4xl font-extrabold font-mono text-white tracking-wider drop-shadow-[0_0_16px_rgba(229,9,20,0.8)]"
            >
              {formatTime(secondsLeft)}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="px-3 py-1 rounded-lg bg-[#18181E] border border-[#2a2a34] text-xs text-zinc-200"
              >
                {running ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={() => setSecondsLeft((s) => s + 60)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#E50914] text-xs font-bold text-white"
              >
                <Plus className="w-3 h-3" /> 1m
              </button>
            </div>
          </div>
        </WidgetCard>

        {/* Spin Wheel */}
        <WidgetCard
          widgetId="wheel"
          title="Spin Wheel"
          icon={<Disc className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('wheel', account.uid, tiktokUsername)}
          onTest={handleSpin}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <div className="w-3 h-3 bg-[#F5B700] rotate-45 mx-auto -mb-1.5 z-10 relative" />
              <div
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: 'transform 1.2s cubic-bezier(0.22, 1, 0.36, 1)',
                  background:
                    'conic-gradient(#E50914 0deg 60deg, #18181E 60deg 120deg, #9333EA 120deg 180deg, #23232A 180deg 240deg, #D99B16 240deg 300deg, #2563EB 300deg 360deg)',
                }}
                className="w-32 h-32 rounded-full border-4 border-white/20 shadow-crimson flex items-center justify-center"
              >
                <div className="w-8 h-8 rounded-full bg-black border-2 border-white flex items-center justify-center text-[10px] font-bold">
                  DZ
                </div>
              </div>
            </div>
            {winner && (
              <div className="px-3 py-1 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 text-xs font-bold text-[#22C55E]">
                Winner: {winner}
              </div>
            )}
          </div>
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
