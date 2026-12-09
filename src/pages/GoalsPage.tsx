import React, { useState } from 'react';
import { Heart, UserPlus, Flame, ChevronLeft, ChevronRight, Crown } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';

const FOLLOW_THEMES = [
  { nameAr: 'أزرق نيون', nameEn: 'Neon Blue', nameFr: 'Bleu néon', color: '#2563EB', glow: 'rgba(37,99,235,0.65)' },
  { nameAr: 'بنفسجي نيون', nameEn: 'Neon Purple', nameFr: 'Violet néon', color: '#9333EA', glow: 'rgba(147,51,234,0.65)' },
  { nameAr: 'زمردي', nameEn: 'Emerald', nameFr: 'Émeraude', color: '#22C55E', glow: 'rgba(34,197,94,0.65)' },
];

const LIKE_THEMES = [
  { nameAr: 'أحمر قرمزي', nameEn: 'Crimson Red', nameFr: 'Rouge cramoisi', color: '#E50914', glow: 'rgba(229,9,20,0.65)' },
  { nameAr: 'وردي', nameEn: 'Hot Pink', nameFr: 'Rose vif', color: '#EC4899', glow: 'rgba(236,72,153,0.65)' },
  { nameAr: 'ذهبي', nameEn: 'Cyber Gold', nameFr: 'Doré', color: '#F5B700', glow: 'rgba(245,183,0,0.65)' },
];

export const GoalsPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);

  const [heartMeCount, setHeartMeCount] = useState(0);
  const [heartMeTarget] = useState(100);

  const [followCount, setFollowCount] = useState(0);
  const [followTarget] = useState(100);
  const [followThemeIdx, setFollowThemeIdx] = useState(0);

  const [likesCount, setLikesCount] = useState(0);
  const [likesTarget] = useState(1000);
  const [likesThemeIdx, setLikesThemeIdx] = useState(0);

  const fTheme = FOLLOW_THEMES[followThemeIdx];
  const lTheme = LIKE_THEMES[likesThemeIdx];

  return (
    <DashboardLayout title={t.nav.goals} description={t.pageDescriptions.goals}>
      <div className="space-y-5">
        {/* 1. Heart Me Gift Goal */}
        <WidgetCard
          widgetId="goal-heart"
          title={L('هدف هدية Heart Me', 'Heart Me gift goal', 'Objectif cadeau Heart Me')}
          icon={<Heart className="w-4 h-4 fill-current" />}
          obsUrl={buildObsWidgetUrl('goal-heart', account.uid, tiktokUsername)}
          showReset
          onReset={() => setHeartMeCount(0)}
          onTest={() => {
            setHeartMeCount((c) => Math.min(heartMeTarget, c + 1));
            broadcastOverlayEvent({ type: 'goal', widgetId: 'goal-heart', amount: 1, simulated: true });
          }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <Crown className="w-6 h-6 text-[#F5B700] mx-auto mb-1 drop-shadow-[0_0_8px_rgba(245,183,0,0.8)]" />
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-rose-400 via-[#E50914] to-rose-700 flex items-center justify-center shadow-[0_0_28px_rgba(229,9,20,0.75)]">
                <Heart className="w-10 h-10 text-white fill-current" />
              </div>
            </div>
            <div className="px-4 py-1 rounded-full bg-[#E50914] text-white text-sm font-extrabold font-mono shadow-crimson-sm">
              {heartMeCount} / {heartMeTarget}
            </div>
          </div>
        </WidgetCard>

        {/* 2. Follow Goal */}
        <WidgetCard
          widgetId="goal-follow"
          title={L('هدف المتابعين', 'Follow goal', 'Objectif abonnés')}
          icon={<UserPlus className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('goal-follow', account.uid, tiktokUsername, {
            theme: followThemeIdx,
          })}
          showReset
          onReset={() => setFollowCount(0)}
          onTest={() => {
            setFollowCount((c) => Math.min(followTarget, c + 5));
            broadcastOverlayEvent({ type: 'goal', widgetId: 'goal-follow', amount: 5, simulated: true });
          }}
        >
          <div className="w-full flex items-center justify-between gap-3 px-2">
            <button
              type="button"
              onClick={() =>
                setFollowThemeIdx((i) => (i - 1 + FOLLOW_THEMES.length) % FOLLOW_THEMES.length)
              }
              className="w-8 h-8 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0 hover:brightness-110"
              aria-label={L('اللون السابق', 'Previous color', 'Couleur précédente')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 max-w-md mx-auto">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5" style={{ color: fTheme.color }}>
                <span>{L('المتابعون', 'Followers', 'Abonnés')} ({L(fTheme.nameAr, fTheme.nameEn, fTheme.nameFr)})</span>
                <span className="font-mono">
                  {followCount} / {followTarget}
                </span>
              </div>
              <div
                className="h-5 rounded-full bg-black border-2 overflow-hidden p-0.5"
                style={{ borderColor: fTheme.color, boxShadow: `0 0 18px ${fTheme.glow}` }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (followCount / followTarget) * 100)}%`,
                    backgroundColor: fTheme.color,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFollowThemeIdx((i) => (i + 1) % FOLLOW_THEMES.length)}
              className="w-8 h-8 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0 hover:brightness-110"
              aria-label={L('اللون التالي', 'Next color', 'Couleur suivante')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </WidgetCard>

        {/* 3. Likes Goal */}
        <WidgetCard
          widgetId="goal-likes"
          title={L('هدف الإعجاب', 'Likes goal', "Objectif J'aime")}
          icon={<Flame className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('goal-likes', account.uid, tiktokUsername, {
            theme: likesThemeIdx,
          })}
          showReset
          onReset={() => setLikesCount(0)}
          onTest={() => {
            setLikesCount((c) => Math.min(likesTarget, c + 50));
            broadcastOverlayEvent({ type: 'goal', widgetId: 'goal-likes', amount: 50, simulated: true });
          }}
        >
          <div className="w-full flex items-center justify-between gap-3 px-2">
            <button
              type="button"
              onClick={() =>
                setLikesThemeIdx((i) => (i - 1 + LIKE_THEMES.length) % LIKE_THEMES.length)
              }
              className="w-8 h-8 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0 hover:brightness-110"
              aria-label={L('اللون السابق', 'Previous color', 'Couleur précédente')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 max-w-md mx-auto">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5" style={{ color: lTheme.color }}>
                <span>{L('الإعجاب', 'Likes', "J'aime")} ({L(lTheme.nameAr, lTheme.nameEn, lTheme.nameFr)})</span>
                <span className="font-mono">
                  {likesCount} / {likesTarget}
                </span>
              </div>
              <div
                className="h-5 rounded-full bg-black border-2 overflow-hidden p-0.5"
                style={{ borderColor: lTheme.color, boxShadow: `0 0 18px ${lTheme.glow}` }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (likesCount / likesTarget) * 100)}%`,
                    backgroundColor: lTheme.color,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLikesThemeIdx((i) => (i + 1) % LIKE_THEMES.length)}
              className="w-8 h-8 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0 hover:brightness-110"
              aria-label={L('اللون التالي', 'Next color', 'Couleur suivante')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
