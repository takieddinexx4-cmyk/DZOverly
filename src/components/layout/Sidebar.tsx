import React, { useLayoutEffect, useRef, useState } from 'react';

let savedSidebarScrollTop = 0;
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, Headphones, X } from 'lucide-react';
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
  const [legalModal, setLegalModal] = useState<'privacy' | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (desktopNavRef.current) {
      desktopNavRef.current.scrollTop = savedSidebarScrollTop;
    }
  }, [location.pathname]);

  const renderLinks = (isMobile = false) => (
    <nav
      ref={isMobile ? undefined : desktopNavRef}
      onScroll={
        isMobile
          ? undefined
          : (e) => {
              savedSidebarScrollTop = e.currentTarget.scrollTop;
            }
      }
      className="flex-1 overflow-y-auto px-1.5 py-2 space-y-1"
    >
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

            <Icon
              className={`relative z-10 w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                isActive ? 'text-[#FF1E2D]' : 'text-zinc-400 group-hover:text-zinc-200'
              }`}
            />
            <span
              className={`relative z-10 leading-[1.2] font-medium break-words ${
                isMobile ? 'text-xs' : 'text-[10px] text-center line-clamp-2 w-full px-0.5'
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
    <div className="p-2 border-t border-[#1F1F26] space-y-2 text-[10px]">
      <div className={`grid gap-1 grid-cols-1`}>
        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="flex flex-col items-center gap-1 py-1.5 rounded-lg bg-[#141419] hover:bg-[#1e1e26] text-zinc-300 hover:text-white transition-colors group"
        >
          <Shield className="w-4 h-4 text-[#FF1E2D] drop-shadow-[0_0_8px_rgba(229,9,20,0.75)] group-hover:scale-110 transition-transform" />
          <span className="truncate max-w-full px-0.5 font-medium">{t.common.privacy}</span>
        </button>
      </div>
      <a
        href="https://t.me/Spi_derGhost"
        target="_blank"
        rel="noopener noreferrer"
        title="Telegram @Spi_derGhost"
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-full bg-gradient-to-r from-[#8F040C] via-[#C80812] to-[#E50914] hover:brightness-110 border border-[#FF2A3B]/50 text-white font-bold shadow-[0_0_16px_rgba(229,9,20,0.55)] transition-all active:scale-95"
      >
        <span>{t.common.support}</span>
        <Headphones className="w-3.5 h-3.5 text-white" />
      </a>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (92px) */}
      <aside className="hidden lg:flex flex-col w-[92px] shrink-0 bg-[#0C0C0F] border-e border-[#1F1F26] h-screen sticky top-0 z-30">
        <div className="flex flex-col items-center justify-center py-3 border-b border-[#1F1F26]">
          <DZLogo variant="icon" className="w-11 h-8" />
          <span className="text-[10px] font-bold text-zinc-200 mt-1" dir="ltr">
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
                  aria-label={t.common.close}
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
                  aria-label={t.common.close}
                  className="p-1 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 text-sm text-zinc-300 leading-relaxed">
                {legalModal === 'privacy' && (
                  <p>
                    {language === 'ar'
                      ? 'تُحفظ الإعدادات محليًا في متصفحك.'
                      : language === 'fr'
                        ? "Les paramètres sont enregistrés localement dans votre navigateur."
                        : 'Settings are saved locally in your browser.'}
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
