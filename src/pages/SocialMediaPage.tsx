import React, { useEffect, useState } from 'react';
import { Share2, Link as LinkIcon, Instagram, Youtube, MessageCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { WidgetCard } from '../components/ui/WidgetCard';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { broadcastOverlayEvent } from '../utils/broadcast';

const SOCIAL_ITEMS = [
  { platform: 'Instagram', handle: '@dzoverlay', color: '#EC4899', icon: Instagram },
  { platform: 'YouTube', handle: 'DZOverlay Live', color: '#EF4444', icon: Youtube },
  { platform: 'Discord', handle: 'discord.gg/dzoverlay', color: '#6366F1', icon: MessageCircle },
];

export const SocialMediaPage: React.FC = () => {
  const { language, account, tiktokUsername, widgets } = useAppStore();
  const t = translations[language];
  const [activeIdx, setActiveIdx] = useState(0);

  const supportCfg = widgets['support-link'] ?? {
    accentColor: '#E50914',
    fontSize: 22,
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
        {/* 1. Social Media Display */}
        <WidgetCard
          widgetId="social"
          title="Social Media Display"
          icon={<Share2 className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('social', account.uid, tiktokUsername)}
          onTest={() => {
            setActiveIdx((i) => (i + 1) % SOCIAL_ITEMS.length);
            broadcastOverlayEvent({ type: 'social' });
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={current.platform}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-4"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center border-2 bg-black"
                style={{
                  borderColor: current.color,
                  boxShadow: `0 0 24px ${current.color}88`,
                }}
              >
                <CurrentIcon className="w-7 h-7 text-white" />
              </div>
              <div className="border-s-2 border-white/30 ps-4">
                <div className="text-[11px] uppercase tracking-widest text-rose-400 font-bold">
                  FOLLOW ME • {current.platform}
                </div>
                <div className="text-xl font-extrabold text-white mt-0.5" dir="ltr">
                  {tiktokUsername ? `@${tiktokUsername}` : current.handle}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </WidgetCard>

        {/* 2. Support Link */}
        <WidgetCard
          widgetId="support-link"
          title="Support Link"
          icon={<LinkIcon className="w-4 h-4" />}
          obsUrl={buildObsWidgetUrl('support-link', account.uid, tiktokUsername)}
          onTest={() => broadcastOverlayEvent({ type: 'social', widgetId: 'support-link' })}
        >
          <div
            className="font-extrabold tracking-wide text-center px-4"
            style={{
              fontSize: `${supportCfg.fontSize || 22}px`,
              color: supportCfg.accentColor || '#FF1E2D',
              textShadow: `0 0 18px ${supportCfg.accentColor || '#E50914'}`,
            }}
          >
            {supportCfg.customLabel || 'رابط الدعم في البايو'}
          </div>
        </WidgetCard>
      </div>
    </DashboardLayout>
  );
};
