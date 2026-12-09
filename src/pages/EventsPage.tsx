import React, { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastStreamEvent } from '../utils/broadcast';
import { makeSimulatedEvent, simulatedBurst } from '../engine/simulator';
import type { StreamEvent, StreamEventType } from '../engine/types';
import { connectionManager } from '../connection/connectionManager';

const SIMULATIONS: { key: StreamEventType | 'burst'; ar: string; en: string; fr: string }[] = [
  { key: 'follow', ar: 'متابعة', en: 'Follow', fr: 'Abonnement' },
  { key: 'gift', ar: 'هدية', en: 'Gift', fr: 'Cadeau' },
  { key: 'like', ar: 'إعجاب', en: 'Like', fr: "J'aime" },
  { key: 'chat', ar: 'تعليق', en: 'Comment', fr: 'Commentaire' },
  { key: 'share', ar: 'مشاركة', en: 'Share', fr: 'Partage' },
  { key: 'burst', ar: 'دفعة أحداث', en: 'Event burst', fr: "Salve d'événements" },
];

export const EventsPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const connection = useAppStore((s) => s.connection);
  const [realEvents, setRealEvents] = useState<StreamEvent[]>(() => connectionManager.getRealEvents());
  useEffect(() => {
    const sync = () => setRealEvents(connectionManager.getRealEvents());
    const unsub = connectionManager.onEvent((e) => { if (!e.simulated) sync(); });
    sync();
    return unsub;
  }, []);
  const t = translations[language];
  const { showToast } = useToast();
  const ar = language === 'ar';
  const fr = language === 'fr';

  const fireSimulated = (type: StreamEventType | 'burst') => {
    if (type === 'burst') {
      simulatedBurst().forEach((ev, i) => setTimeout(() => broadcastStreamEvent(ev), i * 300));
    } else {
      broadcastStreamEvent(makeSimulatedEvent(type));
    }
    showToast(
      ar ? 'أُرسل حدث محاكاة إلى الودجتات' : fr ? 'Événement simulé envoyé aux widgets' : 'Simulated event sent to widgets',
      'success',
    );
  };

  return (
    <DashboardLayout title={t.nav.latestEvents} description={t.pageDescriptions.latestEvents}>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center gap-2">
          <FlaskConical className="w-4 h-4 text-[#F5B700]" />
          <h2 className="text-sm font-bold text-white">
            {ar ? 'محاكي الأحداث' : fr ? "Simulateur d'événements" : 'Event simulator'}
          </h2>
          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          {ar
            ? 'أحداث اختبار موسومة SIMULATED.'
            : fr
              ? "Événements de test étiquetés SIMULATED."
              : 'Labelled SIMULATED test events.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {SIMULATIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => fireSimulated(s.key)}
              className="px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-xs text-zinc-100 font-semibold transition-colors"
            >
              {ar ? s.ar : fr ? s.fr : s.en}
            </button>
          ))}
        </div>
      </div>

      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold text-white">
            {ar ? 'أحدث الأحداث الحقيقية' : fr ? 'Derniers événements réels' : 'Latest real events'}
          </h2>
          <span className="font-mono text-[11px] text-zinc-400" dir="ltr">{connection.state}</span>
        </div>
        {realEvents.length === 0 ? (
          <p className="text-xs text-zinc-500">
            {ar ? 'غير متاح — لا أحداث حقيقية بعد. المحاكاة أعلاه لا تُحتسب هنا.' : fr ? 'Non disponible — aucun événement réel. La simulation ne compte pas ici.' : 'Not Available — no real events yet. The simulator above does not count here.'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-[320px] overflow-y-auto">
            {[...realEvents].slice(-20).reverse().map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs">
                <span className="font-mono text-zinc-200 truncate" dir="ltr">@{ev.user.username || ev.user.displayName}</span>
                <span className="text-zinc-400 shrink-0">{ev.type}</span>
                <span className="font-mono text-zinc-500 shrink-0">{new Date(ev.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
