import React, { useState } from 'react';
import { MessageSquare, MonitorPlay } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';

export const CommentsPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];

  const [sampleComments, setSampleComments] = useState([
    { id: '1', user: '@yassine_dz', text: 'أحلى بث في تيك توك 🔥' },
    { id: '2', user: '@amina_live', text: 'Love the crimson overlay!' },
  ]);

  const triggerComment = () => {
    const newMsg = {
      id: `${Date.now()}`,
      user: '@dz_viewer',
      text: 'تحية كبيرة من الجزائر 🇩🇿',
    };
    setSampleComments((prev) => [...prev.slice(-3), newMsg]);
    broadcastOverlayEvent({ type: 'chat', username: newMsg.user, message: newMsg.text });
  };

  return (
    <DashboardLayout title={t.nav.comments} description={t.pageDescriptions.comments}>
      <div className="space-y-5">
        <WidgetCard
          widgetId="comments"
          title="Live Comments"
          icon={<MessageSquare className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('comments', account.uid, tiktokUsername)}
          onTest={triggerComment}
        >
          <div className="w-full max-w-md space-y-2">
            {sampleComments.map((c) => (
              <div
                key={c.id}
                className="px-3.5 py-2 rounded-xl bg-[#121216]/90 border border-[#1F1F26] text-xs flex items-center gap-2"
              >
                <span className="font-mono font-bold text-[#FF1E2D]" dir="ltr">
                  {c.user}:
                </span>
                <span className="text-zinc-100">{c.text}</span>
              </div>
            ))}
          </div>
        </WidgetCard>

        <WidgetCard
          widgetId="obs-docks"
          title="OBS Docks"
          icon={<MonitorPlay className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('comments', account.uid, tiktokUsername, { dock: 1 })}
          onTest={triggerComment}
        >
          <div className="w-full rounded-xl bg-[#121216] border border-[#1F1F26] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between border-b border-[#1F1F26] pb-2">
              <span className="font-bold text-[#E50914]">dzoverlay</span>
              <span className="text-zinc-400">
                {language === 'ar' ? 'المشاهدون الآن • إجمالي المشاهدين' : 'Live Viewers • Total'}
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
