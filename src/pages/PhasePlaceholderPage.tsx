import React, { useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations, Translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';

interface PhasePlaceholderPageProps {
  navKey: keyof Translations['nav'];
  descKey: keyof Translations['pageDescriptions'];
  showSampleWidget?: boolean;
}

export const PhasePlaceholderPage: React.FC<PhasePlaceholderPageProps> = ({
  navKey,
  descKey,
  showSampleWidget = false,
}) => {
  const { language, account, tiktokUsername, widgets } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const [pulseCount, setPulseCount] = useState(0);

  const likeCfg = widgets.like ?? {
    accentColor: '#E50914',
    fontSize: 18,
    duration: 5,
    showAvatar: true,
    soundEnabled: true,
    animationStyle: 'neon' as const,
    customLabel: 'أرسل إعجاب',
  };

  return (
    <DashboardLayout title={t.nav[navKey]} description={t.pageDescriptions[descKey]}>
      {showSampleWidget ? (
        <WidgetCard
          widgetId="like"
          title={L('ودجت تنبيه الإعجاب', 'Like alert widget', "Widget alerte J'aime")}
          icon={<Heart className="w-4 h-4 fill-current" />}
          obsUrl={buildObsWidgetUrl('like', account.uid, tiktokUsername)}
          onTest={() => setPulseCount((c) => c + 1)}
          showReset
          onReset={() => setPulseCount(0)}
        >
          <div className="flex flex-wrap items-center justify-center gap-4 max-w-full">
            {likeCfg.showAvatar && (
              <div
                className="w-16 h-16 rounded-full border-2 flex items-center justify-center bg-[#18181E] text-white font-bold shadow-crimson"
                style={{ borderColor: likeCfg.accentColor }}
              >
                DZ
              </div>
            )}
            <div>
              <div
                className="font-bold tracking-wide"
                style={{ fontSize: `${likeCfg.fontSize}px`, color: '#c084fc' }}
              >
                {tiktokUsername ? `@${tiktokUsername}` : L('معاينة', 'Preview', 'Aperçu')}
              </div>
              <div className="text-sm text-zinc-300 flex items-center gap-1.5 mt-0.5">
                <Heart className="w-4 h-4 text-[#E50914] fill-current" />
                <span>{likeCfg.customLabel || 'أرسل إعجاب'}</span>
                {pulseCount > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#22C55E]/20 text-[#22C55E] font-mono">
                    ×{pulseCount}
                  </span>
                )}
              </div>
            </div>
          </div>
        </WidgetCard>
      ) : (
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-8 text-center">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <Sparkles className="w-8 h-8 text-[#E50914] mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
            {t.common.comingSoonNote}
          </p>
        </div>
      )}
    </DashboardLayout>
  );
};
