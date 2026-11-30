import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, FileText, Headphones, X } from 'lucide-react';
import { DZLogo } from '../brand/DZLogo';
import { NAV_ITEMS } from './navItems';
import { useAppStore } from '../../store/useAppStore';
import { translations } from '../../i18n';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { language } = useAppStore();
  const t = translations[language];
  const location = useLocation();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'support' | null>(null);

  const renderLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-1.5 py-2 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          location.pathname === item.path ||
          (location.pathname === '/' && item.path === '/overlays');

        return (
          <NavLink
            key={item.id}
            to={item.path}
            onClick={() => isMobile && onCloseMobile()}
            className={`relative flex ${
              isMobile ? 'flex-row gap-3 px-3 py-2.5' : 'flex-col gap-1 px-1 py-2'
            } items-center justify-center rounded-xl transition-colors group ${
              isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={isMobile ? 'activeSidebarGlowMobile' : 'activeSidebarGlow'}
                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                className="absolute inset-0 rounded-xl bg-[#E50914]/15 border border-[#E50914]/40 shadow-crimson-sm"
              />
            )}

            {item.isNew && (
              <span
                className={`relative z-10 px-1.5 py-0.2 rounded-full bg-[#22C55E] text-[9px] font-bold text-black leading-tight ${
                  isMobile ? 'order-last ms-auto' : 'absolute top-1 end-1'
                }`}
              >
                {t.common.newBadge}
              </span>
            )}

            <Icon
              className={`relative z-10 w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                isActive ? 'text-[#FF1E2D]' : 'text-zinc-400 group-hover:text-zinc-200'
              }`}
            />
            <span
              className={`relative z-10 leading-tight font-medium ${
                isMobile ? 'text-xs' : 'text-[10px] text-center line-clamp-2'
              }`}
            >
              {t.nav[item.id]}
            </span>
          </NavLink>
        );
      })}
    </nav>
  );

  const renderFooter = () => (
    <div className="p-2 border-t border-[#1F1F26] space-y-1.5 text-[10px]">
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] text-zinc-400 hover:text-white transition-colors"
        >
          <Shield className="w-3.5 h-3.5" />
          <span className="truncate max-w-full px-1">{t.common.privacy}</span>
        </button>
        <button
          type="button"
          onClick={() => setLegalModal('terms')}
          className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] text-zinc-400 hover:text-white transition-colors"
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="truncate max-w-full px-1">{t.common.terms}</span>
        </button>
      </div>
      <button
        type="button"
        onClick={() => setLegalModal('support')}
        className="w-full flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#E50914]/15 hover:bg-[#E50914]/25 border border-[#E50914]/30 text-[#FF1E2D] font-semibold transition-colors"
      >
        <Headphones className="w-3.5 h-3.5" />
        <span>{t.common.support}</span>
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (92px) */}
      <aside className="hidden lg:flex flex-col w-[92px] shrink-0 bg-[#0C0C0F] border-e border-[#1F1F26] h-screen sticky top-0 z-30">
        <div className="flex flex-col items-center justify-center py-3 border-b border-[#1F1F26]">
          <DZLogo variant="icon" className="w-11 h-8" />
          <span className="text-[10px] font-bold tracking-wide text-zinc-200 mt-1">
            {t.common.brandName}
          </span>
        </div>
        {renderLinks(false)}
        {renderFooter()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: document.documentElement.dir === 'rtl' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: document.documentElement.dir === 'rtl' ? '100%' : '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-64 max-w-[80vw] bg-[#0C0C0F] border-e border-[#1F1F26] h-full flex flex-col"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#1F1F26]">
                <div className="flex items-center gap-2">
                  <DZLogo variant="icon" className="w-9 h-7" />
                  <span className="text-sm font-bold text-white">{t.common.brandName}</span>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderLinks(true)}
              {renderFooter()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Info Modal (Privacy / Terms / Support) */}
      <AnimatePresence>
        {legalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLegalModal(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden shadow-2xl"
            >
              <div className="h-[2px] w-full dz-card-top-glow" />
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F1F26]">
                <h3 className="text-base font-bold text-white">{t.common[legalModal]}</h3>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="p-1 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 text-sm text-zinc-300 space-y-3 leading-relaxed">
                {legalModal === 'privacy' && (
                  <p>
                    DZOverlay stores all widget configurations, scenes, and automation rules locally
                    in your browser (localStorage). No passwords are ever requested; TikTok Live
                    connection uses only your public @username via the local bridge.
                  </p>
                )}
                {legalModal === 'terms' && (
                  <p>
                    DZOverlay is a creator companion tool for TikTok Live and OBS Studio. You are
                    responsible for complying with TikTok community guidelines and streaming rules.
                  </p>
                )}
                {legalModal === 'support' && (
                  <p>
                    Need help setting up OBS Browser Sources or the local-bridge on Windows? Visit
                    the Account page to download the local bridge or export your JSON settings
                    backup.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
