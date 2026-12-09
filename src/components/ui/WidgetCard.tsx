import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, Check, RotateCcw, Play, Settings, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { translations } from '../../i18n';
import { useToast } from './ToastProvider';
import { copyObsUrl, missingUsernameWarning, obsLinkMissingUsername } from '../../utils/obsUrl';
import { ObsLinkActions } from './ObsLinkActions';

interface WidgetCardProps {
  widgetId: string;
  title: string;
  icon: React.ReactNode;
  obsUrl: string;
  onTest?: () => void;
  onReset?: () => void;
  showReset?: boolean;
  extraControls?: React.ReactNode;
  customSettingsPanel?: React.ReactNode;
  children: React.ReactNode;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  widgetId,
  title,
  icon,
  obsUrl,
  onTest,
  onReset,
  showReset = false,
  extraControls,
  customSettingsPanel,
  children,
}) => {
  const { language, widgets, updateWidgetConfig } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const config = widgets[widgetId] ?? {
    accentColor: '#E50914',
    fontSize: 18,
    duration: 5,
    showAvatar: true,
    soundEnabled: true,
    animationStyle: 'neon' as const,
    customLabel: '',
  };

  const handleCopy = async () => {
    const r = await copyObsUrl(obsUrl);
    if (!r.ok) {
      showToast(
        language === 'ar' ? `تعذّر النسخ (${r.error ?? ''})` : language === 'fr' ? `Copie impossible (${r.error ?? ''})` : `Copy failed (${r.error ?? ''})`,
        'error',
      );
      return;
    }
    setCopied(true);
    if (obsLinkMissingUsername(obsUrl)) showToast(missingUsernameWarning(language), 'error');
    else showToast(t.common.copied, 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTest = () => {
    if (onTest) {
      onTest();
    }
    showToast(`${t.common.testSent} (SIMULATED)`, 'success');
  };

  const handleReset = () => {
    if (onReset) {
      onReset();
    }
    showToast(t.common.resetDone, 'success');
  };

  return (
    <>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden shadow-lg">
        {/* Top crimson glow line */}
        <div className="h-[2px] w-full dz-card-top-glow" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100 min-w-0">
            <span className="text-[#E50914] shrink-0">{icon}</span>
            <span className="truncate">{title}</span>
          </div>
          {extraControls}
        </div>

        {/* Control Bar */}
        <div className="px-4 pb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] border border-[#2f2f39] text-xs font-medium text-zinc-100 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-300" />
            )}
            <span>{t.common.copy}</span>
          </button>

          <input
            type="text"
            readOnly
            dir="ltr"
            value={obsUrl}
            onClick={(e) => (e.target as HTMLInputElement).select()}
            className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-mono text-zinc-300 focus:outline-none focus:border-[#E50914]/60"
          />

          {showReset && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-semibold text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.common.reset}</span>
            </button>
          )}

          {onTest && (
            <button
              type="button"
              onClick={handleTest}
              title={t.common.test}
              aria-label={t.common.test}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F5B700] to-[#D99B16] hover:brightness-110 text-black flex items-center justify-center shadow-gold transition-transform active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
            </button>
          )}

          <ObsLinkActions url={obsUrl} hideCopy compact />

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title={t.common.settings}
            aria-label={t.common.settings}
            className="w-8 h-8 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] border border-[#2f2f39] text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Stage */}
        <div className="px-4 pb-4">
          <div className="relative rounded-xl bg-[#000000] border border-[#1F1F26] min-h-[190px] flex items-center justify-center overflow-hidden p-4">
            {children}
          </div>
        </div>
      </div>

      {/* Settings Slide-Over Drawer */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSettingsOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: document.documentElement.dir === 'rtl' ? '-100%' : '100%' }}
              animate={{ x: 0 }}
              exit={{ x: document.documentElement.dir === 'rtl' ? '-100%' : '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-full max-w-sm bg-[#0C0C0F] border-s border-[#1F1F26] h-full flex flex-col shadow-2xl"
            >
              <div className="h-[2px] w-full dz-card-top-glow" />
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F1F26]">
                <div>
                  <h3 className="text-base font-bold text-white">{t.widgetSettings.title}</h3>
                  <p className="text-xs text-zinc-400 truncate">{title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label={t.common.close}
                  className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {customSettingsPanel ? (
                  customSettingsPanel
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        {t.widgetSettings.customLabel}
                      </label>
                      <input
                        type="text"
                        value={config.customLabel}
                        onChange={(e) =>
                          updateWidgetConfig(widgetId, { customLabel: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-sm text-white focus:outline-none focus:border-[#E50914]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        {t.widgetSettings.accentColor}
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={config.accentColor}
                          onChange={(e) =>
                            updateWidgetConfig(widgetId, { accentColor: e.target.value })
                          }
                          className="w-10 h-10 rounded-lg bg-transparent border border-[#1F1F26] cursor-pointer"
                        />
                        <span dir="ltr" className="text-xs font-mono text-zinc-300">
                          {config.accentColor}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium text-zinc-300 mb-2">
                        <span>{t.widgetSettings.fontSize}</span>
                        <span>{config.fontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={36}
                        value={config.fontSize}
                        onChange={(e) =>
                          updateWidgetConfig(widgetId, { fontSize: Number(e.target.value) })
                        }
                        className="w-full accent-[#E50914]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium text-zinc-300 mb-2">
                        <span>{t.widgetSettings.duration}</span>
                        <span>{config.duration}s</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={15}
                        value={config.duration}
                        onChange={(e) =>
                          updateWidgetConfig(widgetId, { duration: Number(e.target.value) })
                        }
                        className="w-full accent-[#E50914]"
                      />
                    </div>

                    <div className="flex items-center justify-between py-2 border-t border-[#1F1F26]">
                      <span className="text-sm text-zinc-200">{t.widgetSettings.showAvatar}</span>
                      <button
                        type="button"
                        aria-pressed={config.showAvatar}
                        onClick={() =>
                          updateWidgetConfig(widgetId, { showAvatar: !config.showAvatar })
                        }
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                          config.showAvatar ? 'bg-[#E50914]' : 'bg-[#23232A]'
                        }`}
                      >
                        <motion.div
                          layout
                          className={`w-5 h-5 rounded-full bg-white ${
                            config.showAvatar ? 'ms-auto' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between py-2 border-t border-[#1F1F26]">
                      <span className="text-sm text-zinc-200">{t.widgetSettings.soundEnabled}</span>
                      <button
                        type="button"
                        aria-pressed={config.soundEnabled}
                        onClick={() =>
                          updateWidgetConfig(widgetId, { soundEnabled: !config.soundEnabled })
                        }
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                          config.soundEnabled ? 'bg-[#E50914]' : 'bg-[#23232A]'
                        }`}
                      >
                        <motion.div
                          layout
                          className={`w-5 h-5 rounded-full bg-white ${
                            config.soundEnabled ? 'ms-auto' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="px-5 py-3 border-t border-[#1F1F26] bg-[#070709] text-xs text-[#22C55E] flex items-center gap-2">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.widgetSettings.autoSaved}</span>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
