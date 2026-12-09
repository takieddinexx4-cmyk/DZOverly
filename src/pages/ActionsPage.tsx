import React, { useRef, useState } from 'react';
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
  Wand2,
  FolderPlus,
  Sparkles,
  RotateCcw,
  Upload,
  UserX,
  CheckCircle2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ActionRule, useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsWidgetUrl, copyObsUrl, missingUsernameWarning, obsLinkMissingUsername } from '../utils/obsUrl';
import { ObsLinkActions } from '../components/ui/ObsLinkActions';
import { useToast } from '../components/ui/ToastProvider';
import { broadcastOverlayEvent } from '../utils/broadcast';
import { playAlertSound } from '../utils/soundFx';

interface SmartPreset {
  id: string;
  titleAr: string;
  titleEn: string;
  titleFr: string;
  descAr: string;
  descEn: string;
  descFr: string;
  rule: Omit<ActionRule, 'id'>;
}

const SMART_PRESETS: SmartPreset[] = [
  {
    id: 'preset-lion',
    titleAr: 'انفجار هدية الأسد / المجرة',
    titleEn: 'Big gift alert (Lion/Galaxy)',
    titleFr: 'Alerte gros cadeau (Lion/Galaxie)',
    descAr: 'تنبيه صوتي وبصري على الشاشة 1 عند هدية كبيرة.',
    descEn: 'Sound and visual alert on Screen 1 for a big gift.',
    descFr: 'Alerte sonore et visuelle sur l’écran 1 pour un gros cadeau.',
    rule: {
      name: 'Big gift alert',
      trigger: 'gift',
      effect: 'video',
      screen: 1,
      cooldown: 3,
      enabled: true,
      payload: 'Lion / Galaxy Celebration',
    },
  },
  {
    id: 'preset-follow-tts',
    titleAr: 'ترحيب صوتي بالمتابع الجديد',
    titleEn: 'Voice welcome for new followers',
    titleFr: 'Accueil vocal des nouveaux abonnés',
    descAr: 'يرحّب صوتيًا بالمتابع الجديد على الشاشة 2.',
    descEn: 'Voice welcome for a new follower on Screen 2.',
    descFr: 'Accueil vocal d’un nouvel abonné sur l’écran 2.',
    rule: {
      name: 'Follower voice welcome',
      trigger: 'follow',
      effect: 'tts',
      screen: 2,
      cooldown: 5,
      enabled: true,
      payload: 'شكراً على المتابعة يا بطل!',
    },
  },
  {
    id: 'preset-likes',
    titleAr: 'احتفال الإعجاب',
    titleEn: 'Likes celebration',
    titleFr: 'Célébration des J’aime',
    descAr: 'مؤثر احتفالي على الشاشة 3 عند موجة إعجاب.',
    descEn: 'Celebration effect on Screen 3 on a like burst.',
    descFr: 'Effet de célébration sur l’écran 3 lors d’une vague de J’aime.',
    rule: {
      name: 'Likes celebration',
      trigger: 'like',
      effect: 'image',
      screen: 3,
      cooldown: 8,
      enabled: true,
      payload: 'Fireworks Burst ×100',
    },
  },
  {
    id: 'preset-share',
    titleAr: 'شكر مشاركة البث',
    titleEn: 'Share thank-you',
    titleFr: 'Merci de partage',
    descAr: 'تنبيه شكر بصوت على الشاشة 4 عند مشاركة البث.',
    descEn: 'Thank-you alert with sound on Screen 4 when the stream is shared.',
    descFr: 'Alerte de remerciement avec son sur l’écran 4 lors d’un partage.',
    rule: {
      name: 'Share thank-you',
      trigger: 'share',
      effect: 'sound',
      screen: 4,
      cooldown: 4,
      enabled: true,
      payload: 'شكراً لمشاركة البث!',
    },
  },
];

const COUNTRY_SUGGESTIONS = [
  'DZ - Algeria',
  'MA - Morocco',
  'TN - Tunisia',
  'EG - Egypt',
  'SA - Saudi Arabia',
  'FR - France',
  'US - United States',
  'DE - Germany',
  'TR - Turkey',
  'BR - Brazil',
];

export const ActionsPage: React.FC = () => {
  const {
    language,
    account,
    tiktokUsername,
    connectionStatus,
    actionsEnabled,
    setActionsEnabled,
    actions,
    addAction,
    removeAction,
    screens,
    updateScreenConfig,
  } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [smartAssistantOpen, setSmartAssistantOpen] = useState(false);
  const [groups, setGroups] = useState<string[]>(['General', 'VIP Gifts', 'Chat FX']);
  const [activeGroup, setActiveGroup] = useState<string>('All');
  const [newGroupName, setNewGroupName] = useState('');
  const [showGroupInput, setShowGroupInput] = useState(false);

  // Country & User Blocking
  const [countrySearch, setCountrySearch] = useState('');
  const [blockedCountries, setBlockedCountries] = useState<string[]>([]);
  const [blockedUserInput, setBlockedUserInput] = useState('');
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);

  // Alert Console
  const [alertConsoleLogs, setAlertConsoleLogs] = useState<Array<{ time: string; msg: string; kind: 'info' | 'fire' | 'stop' }>>([
    { time: L('الآن', 'Now', 'Maintenant'), msg: `${L('الشاشات', 'Screens', 'Écrans')} 1–5`, kind: 'info' },
  ]);

  // Create Action Form
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<ActionRule['trigger']>('gift');
  const [effect, setEffect] = useState<ActionRule['effect']>('sound');
  const [screen, setScreen] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [cooldown, setCooldown] = useState(5);
  const [payload, setPayload] = useState('Rose Alert');
  const [mediaFileName, setMediaFileName] = useState('');
  const mediaInputRef = useRef<HTMLInputElement>(null);

  const pushLog = (msg: string, kind: 'info' | 'fire' | 'stop' = 'info') => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setAlertConsoleLogs((prev) => [{ time, msg, kind }, ...prev.slice(0, 14)]);
  };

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
      payload: mediaFileName ? `${payload} [${mediaFileName}]` : payload.trim(),
    };
    addAction(rule);
    pushLog(`"${rule.name}" → ${L('الشاشة', 'Screen', 'Écran')} ${screen}`, 'info');
    setModalOpen(false);
    setName('');
    setMediaFileName('');
    showToast(t.common.saved, 'success');
  };

  const handleApplySmartPreset = (preset: SmartPreset) => {
    const rule: ActionRule = {
      ...preset.rule,
      id: `smart-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    addAction(rule);
    playAlertSound('gift', true);
    pushLog(`"${rule.name}" → ${L('الشاشة', 'Screen', 'Écran')} ${rule.screen}`, 'fire');
    showToast(
      `${L('أُضيف الإجراء', 'Action added', 'Action ajoutée')}: ${L(preset.titleAr, preset.titleEn, preset.titleFr)}`,
      'success'
    );
  };

  const handleStopNow = () => {
    setActionsEnabled(false);
    pushLog(L('أُوقفت التنبيهات', 'Alerts stopped', 'Alertes arrêtées'), 'stop');
    showToast(L('أُوقفت التنبيهات', 'Alerts stopped', 'Alertes arrêtées'), 'error');
  };

  const handleCopyScreen = async (screenNum: number) => {
    const url = buildObsWidgetUrl('screen', account.uid, tiktokUsername, { screen: screenNum });
    const copied = await copyObsUrl(url);
    if (!copied.ok) {
      showToast(L(`تعذّر النسخ (${copied.error ?? ''})`, `Copy failed (${copied.error ?? ''})`, `Copie impossible (${copied.error ?? ''})`), 'error');
      return;
    }
    if (obsLinkMissingUsername(url)) showToast(missingUsernameWarning(language), 'error');
    else showToast(t.common.copied, 'success');
  };

  const handleTestAction = (rule: ActionRule) => {
    playAlertSound(rule.trigger === 'gift' ? 'gift' : rule.trigger === 'follow' ? 'follow' : 'like', true);
    broadcastOverlayEvent({
      type: 'action',
      simulated: true,
      widgetId: `screen-${rule.screen}`,
      message: `${rule.name}: ${rule.payload}`,
    });
    pushLog(`"${rule.name}" → ${L('الشاشة', 'Screen', 'Écran')} ${rule.screen}`, 'fire');
    showToast(t.common.testSent, 'success');
  };

  const handleTestScreen = (screenNum: number) => {
    playAlertSound('like', true);
    broadcastOverlayEvent({
      type: 'action',
      simulated: true,
      widgetId: `screen-${screenNum}`,
      message: `${L('اختبار الشاشة', 'Screen test', 'Test écran')} ${screenNum}`,
    });
    pushLog(`${L('اختبار الشاشة', 'Screen test', 'Test écran')} ${screenNum}`, 'fire');
    showToast(t.common.testSent, 'success');
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    if (!groups.includes(newGroupName.trim())) {
      setGroups((g) => [...g, newGroupName.trim()]);
    }
    setActiveGroup(newGroupName.trim());
    setNewGroupName('');
    setShowGroupInput(false);
    showToast(t.common.saved, 'success');
  };

  const handleAddCountry = (country: string) => {
    if (!blockedCountries.includes(country)) {
      setBlockedCountries((prev) => [...prev, country]);
      pushLog(`${L('بلد محظور', 'Blocked country', 'Pays bloqué')}: ${country}`, 'stop');
    }
    setCountrySearch('');
  };

  const handleAddBlockedUser = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = blockedUserInput.trim();
    if (!clean) return;
    const formatted = clean.startsWith('@') ? clean : `@${clean}`;
    if (!blockedUsers.includes(formatted)) {
      setBlockedUsers((prev) => [...prev, formatted]);
      pushLog(`${L('مستخدم محظور', 'Blocked user', 'Utilisateur bloqué')}: ${formatted}`, 'stop');
    }
    setBlockedUserInput('');
  };

  const matchingCountries = countrySearch.trim()
    ? COUNTRY_SUGGESTIONS.filter(
        (c) =>
          c.toLowerCase().includes(countrySearch.toLowerCase()) && !blockedCountries.includes(c)
      )
    : [];

  return (
    <DashboardLayout title={t.nav.actions} description={t.pageDescriptions.actions}>
      {/* Top Smart Assistant Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSmartAssistantOpen((o) => !o)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
              smartAssistantOpen
                ? 'bg-[#E50914] border-[#E50914] text-white shadow-crimson-sm'
                : 'bg-[#121216] border-[#E50914]/50 text-[#FF1E2D] hover:bg-[#E50914]/15'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{L('إجراءات جاهزة', 'Ready actions', 'Actions prêtes')} ({SMART_PRESETS.length})</span>
          </button>

        </div>

        <span className="text-xs text-zinc-400">
          {`${L('الإجراءات', 'Actions', 'Actions')}: ${actions.length} • ${L('الشاشات', 'Screens', 'Écrans')}: 5`}
        </span>
      </div>

      {/* Collapsible Smart Assistant Panel */}
      <AnimatePresence>
        {smartAssistantOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="relative rounded-2xl bg-gradient-to-br from-[#1b090c] via-[#121216] to-[#0c0c10] border border-[#E50914]/50 overflow-hidden p-5 space-y-4 shadow-crimson-sm"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E50914]/20 border border-[#E50914]/50 flex items-center justify-center text-[#FF1E2D]">
                  <Wand2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    {L('إجراءات جاهزة', 'Ready actions', 'Actions prêtes')}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    {L('أضف إجراءً جاهزًا بنقرة ليعمل على شاشات رابط OBS.', 'Add a ready action in one click for your OBS link screens.', 'Ajoutez une action prête en un clic pour vos écrans du lien OBS.')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSmartAssistantOpen(false)}
                className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {SMART_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="rounded-xl bg-[#0c0c10]/90 border border-[#1F1F26] hover:border-[#E50914]/60 p-3.5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {L(preset.titleAr, preset.titleEn, preset.titleFr)}
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      {L(preset.descAr, preset.descEn, preset.descFr)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplySmartPreset(preset)}
                    className="w-full py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{L('إضافة', 'Add', 'Ajouter')}</span>
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column: Alert Console + Blocked Countries & Users */}
        <div className="space-y-4">
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#E50914]" />
                <span>{L('سجل التنبيهات', 'Alert log', 'Journal des alertes')}</span>
              </h3>
              <button
                type="button"
                onClick={() =>
                  setAlertConsoleLogs([{ time: L('الآن', 'Now', 'Maintenant'), msg: L('مُسح السجل', 'Log cleared', 'Journal effacé'), kind: 'info' }])
                }
                title={L('مسح السجل', 'Clear log', 'Effacer le journal')}
                className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-3 h-48 overflow-y-auto space-y-1.5 text-[11px] font-mono">
              {alertConsoleLogs.map((log, i) => (
                <div
                  key={i}
                  className={`border-b border-[#1F1F26]/60 pb-1 flex items-start gap-2 ${
                    log.kind === 'stop'
                      ? 'text-[#EF4444]'
                      : log.kind === 'fire'
                      ? 'text-[#22C55E]'
                      : 'text-zinc-300'
                  }`}
                >
                  <span className="text-zinc-500 shrink-0">[{log.time}]</span>
                  <span>{log.msg}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Blocked Countries & Blocked Users */}
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3 text-xs">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <div className="font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#E50914]" />
              <span>{L('بلدان محظورة من التنبيهات', 'Countries blocked from alerts', 'Pays bloqués des alertes')}</span>
            </div>

            <div className="relative">
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={L('ابحث عن بلد…', 'Search country…', 'Rechercher un pays…')}
                className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-200 focus:outline-none focus:border-[#E50914]"
              />
              {matchingCountries.length > 0 && (
                <div className="mt-1 rounded-lg bg-[#0c0c10] border border-[#2a2a34] divide-y divide-[#1F1F26] max-h-32 overflow-y-auto">
                  {matchingCountries.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleAddCountry(c)}
                      className="w-full text-start px-3 py-1.5 hover:bg-[#18181E] text-zinc-200"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {blockedCountries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {blockedCountries.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 text-[#FF1E2D] text-[10px] font-bold"
                  >
                    {c}
                    <button
                      type="button"
                      onClick={() => setBlockedCountries((prev) => prev.filter((x) => x !== c))}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-[#1F1F26] space-y-2">
              <div className="font-bold text-white flex items-center gap-2">
                <UserX className="w-4 h-4 text-[#E50914]" />
                <span>{L('حظر مستخدم من التنبيهات', 'Block user from alerts', 'Bloquer un utilisateur des alertes')}</span>
              </div>
              <form onSubmit={handleAddBlockedUser} className="flex gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={blockedUserInput}
                  onChange={(e) => setBlockedUserInput(e.target.value)}
                  placeholder="@username"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#E50914] text-white font-bold"
                >
                  +
                </button>
              </form>
              {blockedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {blockedUsers.map((u) => (
                    <span
                      key={u}
                      dir="ltr"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#18181E] border border-[#2a2a34] text-zinc-300 text-[10px] font-mono"
                    >
                      {u}
                      <button
                        type="button"
                        onClick={() => setBlockedUsers((prev) => prev.filter((x) => x !== u))}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right 2 Columns: Controls + Actions List + 5 Screen Links */}
        <div className="lg:col-span-2 space-y-4">
          {/* Top Action Controls */}
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-4">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSmartAssistantOpen((o) => !o)}
                  title={L('إجراءات جاهزة', 'Ready actions', 'Actions prêtes')}
                  className="w-9 h-9 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-[#F5B700] flex items-center justify-center"
                >
                  <Wand2 className="w-4 h-4" />
                </button>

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
                <span className="text-xs font-semibold text-zinc-200">{L('تفعيل الكل', 'Enable all', 'Tout activer')}</span>

                <button
                  type="button"
                  onClick={handleStopNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-red-950/60 border border-[#EF4444]/40 text-xs font-bold text-[#EF4444]"
                >
                  <OctagonAlert className="w-3.5 h-3.5" />
                  <span>{L('إيقاف التنبيهات', 'Stop alerts', 'Arrêter les alertes')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGroupInput((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-xs font-semibold text-zinc-200"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[#E50914]" />
                  <span>{L('مجموعة', 'Group', 'Groupe')}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{L('إجراء جديد', 'New action', 'Nouvelle action')}</span>
              </button>
            </div>

            {/* Group Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {['All', ...groups].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setActiveGroup(g)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold ${
                    activeGroup === g
                      ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                      : 'bg-[#18181E] border-[#1F1F26] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {g === 'All' ? L('الكل', 'All', 'Tout') : g === 'General' ? L('عام', 'General', 'Général') : g === 'VIP Gifts' ? L('هدايا VIP', 'VIP gifts', 'Cadeaux VIP') : g === 'Chat FX' ? L('مؤثرات الدردشة', 'Chat FX', 'Effets du chat') : g}
                </button>
              ))}
              {showGroupInput && (
                <form onSubmit={handleAddGroup} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder={L('اسم المجموعة…', 'Group name…', 'Nom du groupe…')}
                    className="px-2 py-1 rounded bg-[#070709] border border-[#E50914]/60 text-white w-28"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded bg-[#E50914] text-white font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>

            {/* Actions List */}
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] p-3 space-y-2">
              {actions.length === 0 ? (
                <div className="text-center py-6 text-xs text-zinc-500">
                  {L('لا إجراءات بعد. أنشئ إجراءً أو أضف إجراءً جاهزًا.', 'No actions yet. Create one or add a ready action.', 'Aucune action. Créez-en une ou ajoutez une action prête.')}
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
                        <span className="text-[#FF1E2D]">{rule.trigger}</span> →{' '}
                        <span className="text-[#F5B700]">{rule.effect}</span> • {L('الشاشة', 'Screen', 'Écran')} {rule.screen} •{' '}
                        {rule.cooldown}s
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTestAction(rule)}
                        className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F5B700] to-[#D99B16] text-black flex items-center justify-center shadow-gold"
                        title={L('اختبار', 'Test', 'Tester')}
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAction(rule.id)}
                        className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-[#EF4444]"
                        title={L('حذف', 'Delete', 'Supprimer')}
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
              <span>{L('روابط OBS للشاشات 1–5', 'OBS links for screens 1–5', 'Liens OBS des écrans 1–5')}</span>
            </h3>

            <div className="space-y-2">
              {screens.map((sc) => {
                const url = buildObsWidgetUrl('screen', account.uid, tiktokUsername, {
                  screen: sc.screen,
                });
                const isOnline = connectionStatus === 'connected';
                return (
                  <div
                    key={sc.screen}
                    className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs"
                  >
                    <span className="font-bold text-white w-16 shrink-0">{L('الشاشة', 'Screen', 'Écran')} {sc.screen}</span>

                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isOnline
                          ? 'bg-[#22C55E]/15 text-[#22C55E]'
                          : 'bg-[#EF4444]/15 text-[#EF4444]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                        }`}
                      />
                      {isOnline ? L('الجسر متصل', 'Bridge connected', 'Pont connecté') : L('الجسر غير متصل', 'Bridge offline', 'Pont hors ligne')}
                    </span>

                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sc.respectScreen}
                        onChange={(e) =>
                          updateScreenConfig(sc.screen, { respectScreen: e.target.checked })
                        }
                        className="accent-[#E50914]"
                      />
                      <span>{L('احترام الشاشة المحددة', 'Use assigned screen only', 'Écran assigné uniquement')}</span>
                    </label>

                    <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <span>{L('أقصى قائمة انتظار:', 'Max queue:', 'File max :')}</span>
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
                      className="flex-1 min-w-[130px] px-2.5 py-1 rounded bg-[#070709] border border-[#2a2a34] font-mono text-[11px] text-zinc-400"
                    />

                    <button
                      type="button"
                      onClick={() => handleTestScreen(sc.screen)}
                      title={L('اختبار الشاشة', 'Test screen', 'Tester l’écran')}
                      className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F5B700] to-[#D99B16] text-black flex items-center justify-center shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyScreen(sc.screen)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#E50914] hover:bg-[#FF1E2D] text-white font-semibold"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t.common.copy}</span>
                    </button>
                    <ObsLinkActions url={url} hideCopy compact />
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
                <h3 className="text-base font-bold text-white">{L('إجراء جديد', 'New action', 'Nouvelle action')}</h3>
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
                  <label className="block text-zinc-300 mb-1">{L('اسم الإجراء', 'Action name', 'Nom de l’action')}</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={L('مثال: تنبيه المجرة', 'e.g. Galaxy alert', 'ex. Alerte Galaxie')}
                    className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 mb-1">{L('عند حدوث', 'When', 'Quand')}</label>
                    <select
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value as ActionRule['trigger'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="gift">{L('هدية', 'Gift', 'Cadeau')}</option>
                      <option value="follow">{L('متابعة', 'Follow', 'Abonnement')}</option>
                      <option value="like">{L('إعجاب', 'Like', "J'aime")}</option>
                      <option value="share">{L('مشاركة', 'Share', 'Partage')}</option>
                      <option value="comment">{L('تعليق', 'Comment', 'Commentaire')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 mb-1">{L('نفّذ', 'Then', 'Alors')}</label>
                    <select
                      value={effect}
                      onChange={(e) => setEffect(e.target.value as ActionRule['effect'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="image">{L('عرض صورة / GIF', 'Show image / GIF', 'Afficher image / GIF')}</option>
                      <option value="video">{L('تشغيل فيديو', 'Play video', 'Lire une vidéo')}</option>
                      <option value="sound">{L('تشغيل صوت', 'Play sound', 'Jouer un son')}</option>
                      <option value="tts">{L('قراءة صوتية', 'Speak (TTS)', 'Lecture vocale')}</option>
                      <option value="scene">{L('تبديل مشهد OBS', 'Switch OBS scene', 'Changer de scène OBS')}</option>
                      <option value="hotkey">{L('اختصار لوحة مفاتيح', 'Keyboard hotkey', 'Raccourci clavier')}</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 mb-1">{L('الشاشة', 'Screen', 'Écran')}</label>
                    <select
                      value={screen}
                      onChange={(e) => setScreen(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {L('الشاشة', 'Screen', 'Écran')} {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 mb-1">{L('التهدئة (ثوانٍ)', 'Cooldown (s)', 'Délai (s)')}</label>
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
                  <label className="block text-zinc-300 mb-1">{L('النص / الرسالة', 'Text / message', 'Texte / message')}</label>
                  <input
                    type="text"
                    value={payload}
                    onChange={(e) => setPayload(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 mb-1">{L('وسائط اختيارية (GIF / صورة / صوت)', 'Optional media (GIF / image / audio)', 'Média facultatif (GIF / image / audio)')}</label>
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-dashed border-[#2a2a34] text-zinc-300"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#E50914]" />
                    <span className="truncate">{mediaFileName || L('اختر ملفًا', 'Choose a file', 'Choisir un fichier')}</span>
                  </button>
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/*,audio/*,video/*"
                    onChange={(e) => setMediaFileName(e.target.files?.[0]?.name || '')}
                    className="hidden"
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
