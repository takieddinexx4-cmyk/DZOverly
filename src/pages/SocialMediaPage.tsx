import React, { useEffect, useState } from 'react';
import { Share2, Link as LinkIcon, Instagram, Youtube, MessageCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';
import { playAlertSound } from '../utils/soundFx';

const SOCIAL_ITEMS = [
  { platform: 'Instagram', handle: '@dzoverlay', color: '#EC4899', icon: Instagram },
  { platform: 'YouTube', handle: 'DZOverlay Live', color: '#EF4444', icon: Youtube },
  { platform: 'Discord', handle: 'discord.gg/dzoverlay', color: '#6366F1', icon: MessageCircle },
];

export const SocialMediaPage: React.FC = () => {
  const { language, account, tiktokUsername, widgets } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const [activeIdx, setActiveIdx] = useState(0);

  const supportCfg = widgets['support-link'] ?? {
    accentColor: '#E50914',
    fontSize: 24,
    customLabel: 'رابط الدعم في البايو',
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((i) => (i + 1) % SOCIAL_ITEMS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const current = SOCIAL_ITEMS[activeIdx];
  const CurrentIcon = current.icon;

  return (
    <DashboardLayout title={t.nav.socialMedia} description={t.pageDescriptions.socialMedia}>
      <div className="space-y-5">
        {/* 1. Social Media Display with Sunburst Rays */}
        <WidgetCard
          widgetId="social"
          title={L('ودجت حسابات التواصل', 'Social accounts widget', 'Widget réseaux sociaux')}
          icon={<Share2 className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('social', account.uid, tiktokUsername)}
          onTest={() => {
            playAlertSound('share', true);
            setActiveIdx((i) => (i + 1) % SOCIAL_ITEMS.length);
            broadcastOverlayEvent({ type: 'social', simulated: true });
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={current.platform}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.28 }}
              className="flex flex-wrap items-center justify-center gap-5 max-w-full"
            >
              <div className="relative w-20 h-20 flex items-center justify-center">
                {/* Animated Sunburst Halo */}
                <div
                  className="absolute inset-0 rounded-full dz-spin-slow opacity-70"
                  style={{
                    background: `repeating-conic-gradient(from 0deg, ${current.color} 0deg 8deg, transparent 8deg 20deg)`,
                    filter: 'blur(3px)',
                  }}
                />
                <div
                  className="relative w-14 h-14 rounded-full flex items-center justify-center border-2 bg-black"
                  style={{
                    borderColor: current.color,
                    boxShadow: `0 0 24px ${current.color}`,
                  }}
                >
                  <CurrentIcon className="w-7 h-7 text-white" />
                </div>
              </div>
              <div className="border-s-2 border-white/40 ps-4">
                <div className="text-[11px] uppercase tracking-widest text-rose-400 font-extrabold">
                  {L('تابعني', 'Follow me', 'Suivez-moi')} • {current.platform}
                </div>
                <div className="text-2xl font-black text-white mt-0.5 tracking-tight break-all" dir="ltr">
                  {tiktokUsername ? `@${tiktokUsername}` : current.handle}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </WidgetCard>

        {/* 2. Support Link with Animated Crimson Flame Pulse */}
        <WidgetCard
          widgetId="support-link"
          title={L('ودجت رابط الدعم', 'Support link widget', 'Widget lien de soutien')}
          icon={<LinkIcon className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('support-link', account.uid, tiktokUsername)}
          onTest={() => {
            playAlertSound('like', true);
            broadcastOverlayEvent({ type: 'social', widgetId: 'support-link', simulated: true });
          }}
        >
          <div
            className="font-black tracking-wide text-center px-4 dz-flame-text"
            style={{
              fontSize: `${supportCfg.fontSize || 26}px`,
              color: supportCfg.accentColor || '#FF1E2D',
            }}
          >
            {supportCfg.customLabel || 'رابط الدعم في البايو'}
          </div>
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
