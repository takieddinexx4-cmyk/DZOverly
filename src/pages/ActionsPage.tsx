import React, { useState } from 'react';
import {
  Zap,
  Plus,
  OctagonAlert,
  Copy,
  Monitor,
  Trash2,
  Play,
  Globe,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ActionRule, useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl } from '../utils/obsUrl';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastOverlayEvent } from '../utils/broadcast';

export const ActionsPage: React.FC = () => {
  const {
    language,
    account,
    tiktokUsername,
    actionsEnabled,
    setActionsEnabled,
    actions,
    addAction,
    removeAction,
    screens,
    updateScreenConfig,
  } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [blockedCountries, setBlockedCountries] = useState('KP, SY');
  const [alertConsoleLogs, setAlertConsoleLogs] = useState<string[]>([
    'Alert Console ready — listening on Screen 1..5',
  ]);

  // Modal Form State
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<ActionRule['trigger']>('gift');
  const [effect, setEffect] = useState<ActionRule['effect']>('sound');
  const [screen, setScreen] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [cooldown, setCooldown] = useState(5);
  const [payload, setPayload] = useState('Rose Alert');

  const handleCreateAction = (e: React.FormEvent) => {
    e.preventDefault();
    const rule: ActionRule = {
      id: `act-${Date.now()}`,
      name: name.trim() || `${trigger.toUpperCase()} → ${effect.toUpperCase()}`,
      trigger,
      effect,
      screen,
      cooldown,
      enabled: true,
      payload: payload.trim() || 'Default Effect',
    };
    addAction(rule);
    setAlertConsoleLogs((prev) => [`Created action "${rule.name}" on Screen ${screen}`, ...prev.slice(0, 8)]);
    setModalOpen(false);
    setName('');
    showToast(t.common.saved, 'success');
  };

  const handleStopNow = () => {
    setActionsEnabled(false);
    setAlertConsoleLogs((prev) => ['[EMERGENCY STOP] All active queues cleared', ...prev.slice(0, 8)]);
    showToast('Stop Now: All alerts halted', 'error');
  };

  const handleCopyScreen = async (screenNum: number) => {
    const url = buildObsWidgetUrl('screen', account.uid, tiktokUsername, { screen: screenNum });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    showToast(t.common.copied, 'success');
  };

  const handleTestAction = (rule: ActionRule) => {
    broadcastOverlayEvent({
      type: 'action',
      widgetId: `screen-${rule.screen}`,
      message: `${rule.name}: ${rule.payload}`,
    });
    setAlertConsoleLogs((prev) => [`Triggered "${rule.name}" → Screen ${rule.screen}`, ...prev.slice(0, 8)]);
    showToast(t.common.testSent, 'success');
  };

  return (
    <DashboardLayout title={t.nav.actions} description={t.pageDescriptions.actions}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Alert Console & Blocked Countries */}
        <div className="space-y-4">
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#E50914]" />
              <span>Alert Console</span>
            </h3>
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-3 h-40 overflow-y-auto space-y-1.5 text-[11px] font-mono text-zinc-300">
              {alertConsoleLogs.map((log, i) => (
                <div key={i} className="border-b border-[#1F1F26]/60 pb-1">
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-2.5">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <label className="text-xs font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#E50914]" />
              <span>{language === 'ar' ? 'حظر الدول من التنبيهات' : 'Blocked Countries from Alerts'}</span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={blockedCountries}
              onChange={(e) => setBlockedCountries(e.target.value)}
              placeholder="e.g. US, FR, DZ"
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-mono text-zinc-200 focus:outline-none focus:border-[#E50914]"
            />
          </div>
        </div>

        {/* Right 2 Columns: Controls + Actions List + 5 Screen Links */}
        <div className="lg:col-span-2 space-y-4">
          {/* Top Action Controls */}
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-4">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActionsEnabled(!actionsEnabled)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                    actionsEnabled ? 'bg-[#E50914]' : 'bg-[#23232A]'
                  }`}
                >
                  <motion.div
                    layout
                    className={`w-5 h-5 rounded-full bg-white ${actionsEnabled ? 'ms-auto' : ''}`}
                  />
                </button>
                <span className="text-xs font-semibold text-zinc-200">All enabled</span>

                <button
                  type="button"
                  onClick={handleStopNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-red-950/60 border border-[#EF4444]/40 text-xs font-bold text-[#EF4444]"
                >
                  <OctagonAlert className="w-3.5 h-3.5" />
                  <span>Stop now</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Create new action</span>
              </button>
            </div>

            {/* Actions List */}
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-3 space-y-2">
              {actions.length === 0 ? (
                <div className="text-center py-6 text-xs text-zinc-500">
                  {language === 'ar'
                    ? 'لا توجد إجراءات بعد. اضغط Create new action لإضافة قاعدة.'
                    : 'No actions yet. Click Create new action to add a rule.'}
                </div>
              ) : (
                actions.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#121216] border border-[#1F1F26] text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{rule.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        IF <span className="text-[#FF1E2D]">{rule.trigger}</span> → DO{' '}
                        <span className="text-[#F5B700]">{rule.effect}</span> • Screen {rule.screen} •{' '}
                        {rule.cooldown}s
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTestAction(rule)}
                        className="w-7 h-7 rounded-full bg-[#F5B700] text-black flex items-center justify-center"
                        title="Test Action"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAction(rule.id)}
                        className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-[#EF4444]"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 5 Independent Screen Links */}
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[#E50914]" />
              <span>Screen links (Screen 1 – 5)</span>
            </h3>

            <div className="space-y-2">
              {screens.map((sc) => {
                const url = buildObsWidgetUrl('screen', account.uid, tiktokUsername, {
                  screen: sc.screen,
                });
                return (
                  <div
                    key={sc.screen}
                    className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs"
                  >
                    <span className="font-bold text-white w-16">Screen {sc.screen}</span>

                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sc.respectScreen}
                        onChange={(e) =>
                          updateScreenConfig(sc.screen, { respectScreen: e.target.checked })
                        }
                        className="accent-[#E50914]"
                      />
                      <span>Respect screen</span>
                    </label>

                    <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <span>Max Queue:</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={sc.maxQueue}
                        onChange={(e) =>
                          updateScreenConfig(sc.screen, { maxQueue: Number(e.target.value) || 10 })
                        }
                        className="w-12 px-1.5 py-0.5 rounded bg-[#070709] border border-[#2a2a34] text-center text-white font-mono"
                      />
                    </div>

                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={url}
                      className="flex-1 min-w-[140px] px-2.5 py-1 rounded bg-[#070709] border border-[#2a2a34] font-mono text-[11px] text-zinc-400"
                    />

                    <button
                      type="button"
                      onClick={() => handleCopyScreen(sc.screen)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#E50914] hover:bg-[#FF1E2D] text-white font-semibold"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t.common.copy}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Create Action Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleCreateAction}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden shadow-2xl"
            >
              <div className="h-[2px] w-full dz-card-top-glow" />
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F1F26]">
                <h3 className="text-base font-bold text-white">Create new action</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block text-zinc-300 mb-1">Action Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Galaxy Explosion"
                    className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 mb-1">IF Trigger</label>
                    <select
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value as ActionRule['trigger'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="gift">Gift</option>
                      <option value="follow">Follow</option>
                      <option value="like">Like</option>
                      <option value="share">Share</option>
                      <option value="comment">Comment</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 mb-1">THEN Effect</label>
                    <select
                      value={effect}
                      onChange={(e) => setEffect(e.target.value as ActionRule['effect'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="image">Show Image</option>
                      <option value="video">Play Video</option>
                      <option value="sound">Play Sound</option>
                      <option value="tts">Speak TTS</option>
                      <option value="scene">Switch OBS Scene</option>
                      <option value="hotkey">Keyboard Hotkey</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 mb-1">Target Screen</label>
                    <select
                      value={screen}
                      onChange={(e) => setScreen(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Screen {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 mb-1">Cooldown (s)</label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={cooldown}
                      onChange={(e) => setCooldown(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-zinc-300 mb-1">Payload / Message</label>
                  <input
                    type="text"
                    value={payload}
                    onChange={(e) => setPayload(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                  />
                </div>
              </div>

              <div className="px-5 py-3 border-t border-[#1F1F26] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#18181E] text-xs text-zinc-300"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white"
                >
                  {t.common.save}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};
