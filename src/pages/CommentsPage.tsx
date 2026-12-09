import React, { useEffect, useState } from 'react';
import { MessageSquare, MonitorPlay } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';
import { connectionManager } from '../connection/connectionManager';

export const CommentsPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);

  // Real comments only by default; the test button adds a labelled
  // SIMULATED comment. No seeded fake viewers.
  const [sampleComments, setSampleComments] = useState<Array<{ id: string; user: string; text: string; simulated?: boolean }>>([]);
  useEffect(() => {
    const sync = () => {
      const real = connectionManager.getRealEvents()
        .filter((ev) => ev.type === 'chat' && ev.message)
        .slice(-5)
        .map((ev) => ({ id: ev.id, user: ev.user.username ? `@${ev.user.username}` : ev.user.displayName, text: ev.message as string }));
      setSampleComments((prev) => [...real, ...prev.filter((c) => c.simulated)].slice(-5));
    };
    const unsub = connectionManager.onEvent((e) => { if (!e.simulated) sync(); });
    sync();
    return unsub;
  }, []);

  const triggerComment = () => {
    const newMsg = {
      id: `${Date.now()}`,
      user: '@simulated_viewer',
      text: 'تحية كبيرة من الجزائر 🇩🇿',
    };
    setSampleComments((prev) => [...prev.slice(-4), { ...newMsg, simulated: true }]);
    broadcastOverlayEvent({ type: 'chat', username: newMsg.user, message: newMsg.text, simulated: true });
  };

  return (
    <DashboardLayout title={t.nav.comments} description={t.pageDescriptions.comments}>
      <div className="space-y-5">
        <WidgetCard
          widgetId="comments"
          title={L('ودجت التعليقات المباشرة', 'Live comments widget', 'Widget commentaires en direct')}
          icon={<MessageSquare className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('comments', account.uid, tiktokUsername)}
          onTest={triggerComment}
        >
          <div className="w-full max-w-md space-y-2">
            {sampleComments.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-4">{L('غير متاح — لا تعليقات حقيقية بعد', 'Not Available — no real comments yet', 'Non disponible — aucun commentaire réel')}</p>
            )}
            {sampleComments.map((c) => (
              <div
                key={c.id}
                className="px-3.5 py-2 rounded-xl bg-[#121216]/90 border border-[#1F1F26] text-xs flex items-center gap-2 min-w-0"
              >
                <span className="font-mono font-bold text-[#FF1E2D] shrink-0" dir="ltr">
                  {c.user}:
                </span>
                <span className="text-zinc-100 break-words min-w-0">{c.text}</span>
                {c.simulated && <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black shrink-0">SIMULATED</span>}
              </div>
            ))}
          </div>
        </WidgetCard>

        <WidgetCard
          widgetId="obs-docks"
          title={L('لوحة التعليقات في OBS (Dock)', 'OBS comments dock', 'Dock commentaires OBS')}
          icon={<MonitorPlay className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('comments', account.uid, tiktokUsername, { dock: 1 })}
          onTest={triggerComment}
        >
          <div className="w-full rounded-xl bg-[#121216] border border-[#1F1F26] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between border-b border-[#1F1F26] pb-2">
              <span className="font-bold text-[#E50914]">dzoverlay</span>
              <span className="text-zinc-400">
                {L('المشاهدون الآن • الإجمالي', 'Live viewers • Total', 'Spectateurs en direct • Total')}
              </span>
            </div>
            <div className="text-center py-6 text-zinc-500">
              {sampleComments[sampleComments.length - 1]?.text}
            </div>
          </div>
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
