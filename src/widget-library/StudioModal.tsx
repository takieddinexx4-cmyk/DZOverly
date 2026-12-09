import React, { useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Sparkles,
  Palette,
  Layout,
  Zap,
  Type,
  Volume2,
  Monitor,
  Smartphone,
  Square,
  Gift,
  UserPlus,
  Swords,
  MessageSquare,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  EntranceAnim,
  IdleAnim,
  LibraryWidgetDef,
  LibraryWidgetSettings,
  SimEventState,
} from './types';
import { getResolvedWidgetSettings } from './registry';
import { WidgetRenderer } from './renderers/WidgetRenderer';
import { useAppStore } from '../store/useAppStore';
import { useToast } from '../components/ui/ToastProvider';
import { playAlertSound } from '../utils/soundFx';
import { broadcastStreamEvent } from '../utils/broadcast';
import { buildObsLibraryUrl, copyObsUrl, missingUsernameWarning } from '../utils/obsUrl';
import { ObsLinkActions } from '../components/ui/ObsLinkActions';
import { makeSimulatedEvent, simulatedBurst } from '../engine/simulator';
import type { StreamEvent, StreamEventType } from '../engine/types';

interface StudioModalProps {
  widget: LibraryWidgetDef;
  onClose: () => void;
}

type StudioTab = 'visual' | 'layout' | 'animation' | 'content' | 'audio';
type PreviewBg = 'transparent' | 'dark' | 'gaming' | 'chroma';
type AspectPreset = '1920x1080' | '1080x1920' | '1080x1080';

export const StudioModal: React.FC<StudioModalProps> = ({ widget, onClose }) => {
  const {
    language,
    account,
    tiktokUsername,
    librarySettings,
    updateLibraryWidgetSettings,
    resetLibraryWidgetSettings,
  } = useAppStore();
  const { showToast } = useToast();
  const tr = (ar: string, en: string, fr: string) =>
    language === 'ar' ? ar : language === 'fr' ? fr : en;

  const settings = getResolvedWidgetSettings(widget, librarySettings[widget.id]);

  const [tab, setTab] = useState<StudioTab>('visual');
  const [previewBg, setPreviewBg] = useState<PreviewBg>('transparent');
  const [aspect, setAspect] = useState<AspectPreset>('1920x1080');
  const [sim, setSim] = useState<SimEventState>({
    pulseKey: 1,
    lastUser: tiktokUsername ? `@${tiktokUsername}` : '@dz_king',
    lastMessage: '',
    valueDelta: 0,
    teamADelta: 0,
    teamBDelta: 0,
    paused: false,
  });

  const obsUrl = buildObsLibraryUrl(widget.id, account.uid, tiktokUsername, settings);

  const update = (partial: Partial<LibraryWidgetSettings>) => {
    updateLibraryWidgetSettings(widget.id, partial);
  };

  // Simulator: normalized events, always labelled SIMULATED in preview/OBS.
  const applySimEvent = (ev: StreamEvent) => {
    playAlertSound(settings.soundType, settings.soundEnabled);
    setSim((prev) => ({
      ...prev,
      pulseKey: prev.pulseKey + 1,
      lastUser: `@${ev.user.username}`,
      displayName: ev.user.displayName,
      avatarUrl: ev.user.avatarUrl,
      userId: ev.user.userId,
      simulated: true,
      giftName: ev.gift?.name,
      giftCount: ev.gift?.count,
      giftCoins: ev.amount ?? (ev.gift?.coins !== undefined ? ev.gift.coins * (ev.gift.count ?? 1) : undefined),
      giftImageUrl: ev.gift?.imageUrl,
      eventType: ev.type,
      // DZ-17: simulated like count (labelled SIMULATED) drives the
      // count chip + progressive intensity; other events keep it.
      likeCount: ev.type === 'like' ? (ev.amount ?? prev.likeCount) : prev.likeCount,
      // DZ-12: simulated chat replaces the highlighted comment
      // (labelled SIMULATED); other sim events never do.
      comment: ev.type === 'chat' && ev.message
        ? {
            id: ev.id, displayName: ev.user.displayName,
            username: ev.user.username, avatarUrl: ev.user.avatarUrl,
            userId: ev.user.userId, text: ev.message, simulated: true,
          }
        : prev.comment,
      lastMessage: ev.message || (ev.gift ? `Sent ${ev.gift.name} ×${ev.gift.count}` : `${ev.type} (simulated)`),
      valueDelta: prev.valueDelta + (ev.amount || 1),
      // DZ-07: simulated gift coins feed the goal progress (labelled
      // SIMULATED); baseline matches the preview's simulated 42%.
      giftTotal: (prev.giftTotal ?? Math.round((settings.target || 100) * 0.42))
        + (ev.type === 'gift' ? (ev.amount ?? 0) : 0),
      // DZ-08: simulated likes (+1 per subscription) feed the heart
      // fill (labelled SIMULATED); baseline matches the preview's 38%.
      likeTotal: (prev.likeTotal ?? Math.round((settings.target || 1000) * 0.38))
        + (ev.type === 'like' ? (ev.amount ?? 1)
          : ev.type === 'subscribe' || ev.type === 'member' ? 1 : 0),
      // DZ-09: simulated follows increment the counter (labelled
      // SIMULATED); baseline is the preview's simulated total or the
      // configured starting followers.
      followTotal: (prev.followTotal ?? 0) + (ev.type === 'follow' ? 1 : 0),
      teamADelta: prev.teamADelta + (ev.type === 'gift' ? ev.amount || 10 : 0),
      leaders: (() => {
        // DZ-08 contributors rank by likes only; other boards keep
        // gift+like points.
        const delta = widget.id === 'dz08-heart-me-goal'
          ? (ev.type === 'like' ? (ev.amount || 0) : 0)
          : ev.type === 'gift' || ev.type === 'like' ? (ev.amount || 0) : 0;
        const existing = (prev.leaders ?? []).find((l) => l.userId === ev.user.userId);
        const rest = (prev.leaders ?? []).filter((l) => l.userId !== ev.user.userId);
        const entry = {
          name: ev.user.displayName, avatarUrl: ev.user.avatarUrl, userId: ev.user.userId,
          pts: (existing?.pts ?? 0) + delta,
        };
        return [...rest, entry].sort((a, b) => b.pts - a.pts).slice(0, 5);
      })(),
    }));
    broadcastStreamEvent(ev, widget.id);
  };
  const fireSim = (kind: 'trigger' | 'gift' | 'follow' | 'join' | 'vip' | 'member' | 'battleA' | 'battleB' | 'chat' | 'like' | 'share' | 'burst' | 'noAvatar') => {
    if (kind === 'burst') { simulatedBurst().forEach((ev, i) => setTimeout(() => applySimEvent(ev), i * 350)); return; }
    if (kind === 'battleA' || kind === 'battleB') {
      setSim((prev) => ({ ...prev, pulseKey: prev.pulseKey + 1, simulated: true,
        teamADelta: prev.teamADelta + (kind === 'battleA' ? 250 : 0),
        teamBDelta: prev.teamBDelta + (kind === 'battleB' ? 250 : 0) }));
      return;
    }
    const type: StreamEventType = kind === 'trigger' ? 'custom' : kind === 'noAvatar' ? 'follow' : kind === 'vip' ? 'subscribe' : kind;
    applySimEvent(makeSimulatedEvent(type, kind === 'noAvatar' ? { userIndex: 3 } : {}));
  };

  // Design export / import / duplicate (custom designs in localStorage).
  const exportDesign = () => {
    const blob = new Blob([JSON.stringify({ app: 'DZOverlay', version: 1, widgetId: widget.id, settings }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `dzoverlay-${widget.id}-design.json`; a.click();
    URL.revokeObjectURL(a.href);
  };
  const importDesign = (file: File) => {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as { settings?: Partial<LibraryWidgetSettings> };
        if (!parsed.settings || typeof parsed.settings !== 'object') throw new Error('bad file');
        update(parsed.settings);
        showToast(tr('تم استيراد التصميم', 'Design imported', 'Design importé'), 'success');
      } catch { showToast(tr('ملف تصميم غير صالح', 'Invalid design file', 'Fichier de design invalide'), 'error'); }
    });
  };
  const duplicateDesign = () => {
    try {
      const key = 'dzoverlay-custom-designs';
      const list = JSON.parse(localStorage.getItem(key) || '[]') as unknown[];
      list.push({ id: `${widget.id}-copy-${Date.now()}`, widgetId: widget.id, settings, savedAt: Date.now() });
      localStorage.setItem(key, JSON.stringify(list));
      showToast(tr('تم نسخ التصميم وحفظه محليًا', 'Design copied and saved locally', 'Design copié et enregistré localement'), 'success');
    } catch { showToast(tr('تعذّر حفظ التصميم', 'Could not save design', "Impossible d'enregistrer le design"), 'error'); }
  };

  const handleCopyUrl = async () => {
    const copied = await copyObsUrl(obsUrl);
    if (!copied.ok) {
      showToast(tr(`تعذّر النسخ (${copied.error ?? ''})`, `Copy failed (${copied.error ?? ''})`, `Copie impossible (${copied.error ?? ''})`), 'error');
      return;
    }
    if (!tiktokUsername) {
      showToast(missingUsernameWarning(language), 'error');
    } else {
      showToast(tr('تم نسخ رابط OBS', 'OBS link copied', 'Lien OBS copié'), 'success');
    }
  };

  const bgClasses: Record<PreviewBg, React.CSSProperties> = {
    transparent: {
      backgroundImage:
        'linear-gradient(45deg, #18181f 25%, transparent 25%), linear-gradient(-45deg, #18181f 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #18181f 75%), linear-gradient(-45deg, transparent 75%, #18181f 75%)',
      backgroundSize: '20px 20px',
      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
      backgroundColor: '#0e0e12',
    },
    dark: { background: '#050507' },
    gaming: {
      background:
        'radial-gradient(circle at 20% 20%, rgba(229,9,20,0.35), transparent 50%), radial-gradient(circle at 80% 80%, rgba(37,99,235,0.35), transparent 50%), #090b12',
    },
    chroma: { background: '#00b140' },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="relative z-10 w-full max-w-6xl max-h-[94vh] rounded-2xl bg-[#0C0C0F] border border-[#1F1F26] overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="h-[2px] w-full dz-card-top-glow" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#1F1F26] bg-[#121216]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl shrink-0">{widget.icon}</span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug break-words">
                {language === 'ar' ? widget.nameAr : widget.name}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {tr('الاستوديو — معاينة وتخصيص', 'Studio — preview & customize', 'Studio — aperçu et personnalisation')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{tr('نسخ رابط OBS', 'Copy OBS link', 'Copier le lien OBS')}</span>
            </button>
            <ObsLinkActions url={obsUrl} hideCopy compact />
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('إغلاق', 'Close', 'Fermer')}
              title={tr('إغلاق', 'Close', 'Fermer')}
              className="p-1.5 rounded-lg bg-[#18181E] text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Preview & simulation */}
          <div className="lg:col-span-7 p-4 flex flex-col gap-3 border-b lg:border-b-0 lg:border-e border-[#1F1F26]">
            {/* Preview controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1 bg-[#18181E] border border-[#1F1F26] p-0.5 rounded-lg">
                {([
                  ['transparent', tr('شفاف', 'Transparent', 'Transparent')],
                  ['dark', tr('داكن', 'Dark', 'Sombre')],
                  ['gaming', tr('ألعاب', 'Gaming', 'Jeu')],
                  ['chroma', tr('كروما', 'Chroma', 'Chroma')],
                ] as [PreviewBg, string][]).map(([bg, label]) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setPreviewBg(bg)}
                    className={`px-2 py-1 rounded font-semibold whitespace-nowrap ${
                      previewBg === bg ? 'bg-[#E50914] text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 bg-[#18181E] border border-[#1F1F26] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAspect('1920x1080')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded ${
                    aspect === '1920x1080' ? 'bg-[#E50914] text-white' : 'text-zinc-400'
                  }`}
                >
                  <Monitor className="w-3 h-3" /> 16:9
                </button>
                <button
                  type="button"
                  onClick={() => setAspect('1080x1920')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded ${
                    aspect === '1080x1920' ? 'bg-[#E50914] text-white' : 'text-zinc-400'
                  }`}
                >
                  <Smartphone className="w-3 h-3" /> 9:16
                </button>
                <button
                  type="button"
                  onClick={() => setAspect('1080x1080')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded ${
                    aspect === '1080x1080' ? 'bg-[#E50914] text-white' : 'text-zinc-400'
                  }`}
                >
                  <Square className="w-3 h-3" /> 1:1
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSim((s) => ({ ...s, paused: !s.paused }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-200"
                >
                  {sim.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  <span>{sim.paused ? tr('استئناف', 'Resume', 'Reprendre') : tr('إيقاف', 'Pause', 'Pause')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetLibraryWidgetSettings(widget.id);
                    setSim({
                      pulseKey: 1,
                      lastUser: '@dz_king',
                      lastMessage: '',
                      valueDelta: 0,
                      giftTotal: undefined,
                      likeTotal: undefined,
                      followTotal: undefined,
                      comment: undefined,
                      teamADelta: 0,
                      teamBDelta: 0,
                      paused: false,
                    });
                    showToast(tr('تمت إعادة الضبط', 'Reset done', 'Réinitialisé'), 'success');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-300 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" /> {tr('إعادة ضبط', 'Reset', 'Réinitialiser')}
                </button>
              </div>
            </div>

            {/* Preview */}
            <div className="flex-1 flex items-center justify-center">
              <div
                style={bgClasses[previewBg]}
                className={`w-full rounded-2xl border border-[#2a2a34] flex items-center justify-center p-6 overflow-hidden transition-all ${
                  aspect === '1920x1080'
                    ? 'aspect-video max-h-[360px]'
                    : aspect === '1080x1920'
                    ? 'aspect-[9/16] max-h-[380px] max-w-[260px]'
                    : 'aspect-square max-h-[340px] max-w-[340px]'
                }`}
              >
                <div
                  title={tr('اسحب لتغيير الموضع', 'Drag to reposition', 'Glisser pour déplacer')}
                  className="cursor-move touch-none w-full max-w-[560px]"
                  onPointerDown={(e) => {
                    const startX = e.clientX, startY = e.clientY, ox = settings.offsetX, oy = settings.offsetY;
                    const move = (ev: PointerEvent) => update({ offsetX: Math.round(ox + ev.clientX - startX), offsetY: Math.round(oy + ev.clientY - startY) });
                    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
                    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
                  }}
                >
                  <WidgetRenderer widget={widget} settings={settings} sim={sim} compact />
                </div>
              </div>
            </div>

            {/* Simulation */}
            <div className="rounded-xl bg-[#121216] border border-[#1F1F26] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#F5B700]" />
                  {tr('محاكاة الأحداث', 'Event simulation', "Simulation d'événements")}
                </span>
                <span className="text-[10px] font-mono text-zinc-500">{aspect}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => fireSim('trigger')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B700] to-[#D99B16] text-black font-bold"
                >
                  <Play className="w-3 h-3 fill-current" /> {tr('تشغيل', 'Trigger', 'Déclencher')}
                </button>
                <button
                  type="button"
                  onClick={() => fireSim('gift')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-amber-300 font-semibold"
                >
                  <Gift className="w-3 h-3" /> {tr('+هدية', '+Gift', '+Cadeau')}
                </button>
                <button
                  type="button"
                  onClick={() => fireSim('follow')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-purple-300 font-semibold"
                >
                  <UserPlus className="w-3 h-3" /> {tr('+متابعة', '+Follow', '+Suivi')}
                </button>
                <button
                  type="button"
                  onClick={() => fireSim('battleA')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-rose-300 font-semibold"
                >
                  <Swords className="w-3 h-3" /> {tr('الفريق أ +250', 'Team A +250', 'Équipe A +250')}
                </button>
                <button
                  type="button"
                  onClick={() => fireSim('battleB')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-cyan-300 font-semibold"
                >
                  <Swords className="w-3 h-3" /> {tr('الفريق ب +250', 'Team B +250', 'Équipe B +250')}
                </button>
                <button
                  type="button"
                  onClick={() => fireSim('chat')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-emerald-300 font-semibold"
                >
                  <MessageSquare className="w-3 h-3" /> {tr('+تعليق', '+Chat', '+Commentaire')}
                </button>
                {([['join', tr('+انضمام', '+Join', '+Arrivée')], ['vip', '+VIP'], ['member', tr('+عضو', '+Member', '+Membre')], ['like', tr('+إعجاب', '+Like', '+Like')], ['share', tr('+مشاركة', '+Share', '+Partage')], ['burst', tr('دفعة ×6', 'Burst ×6', 'Rafale ×6')], ['noAvatar', tr('متابعة بلا صورة', 'Follow, no avatar', 'Suivi sans avatar')]] as const).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => fireSim(k)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-zinc-200 font-semibold">
                    {label}
                  </button>
                ))}
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-5 p-4 flex flex-col gap-4 bg-[#0C0C0F]">
            {/* Tabs */}
            <div className="grid grid-cols-5 gap-1 bg-[#18181E] p-1 rounded-xl border border-[#1F1F26] text-[10px] font-bold">
              {(
                [
                  { id: 'visual', icon: Palette, label: tr('المظهر', 'Visual', 'Aspect') },
                  { id: 'layout', icon: Layout, label: tr('التخطيط', 'Layout', 'Mise en page') },
                  { id: 'animation', icon: Zap, label: tr('الحركة', 'Motion', 'Animation') },
                  { id: 'content', icon: Type, label: tr('المحتوى', 'Content', 'Contenu') },
                  { id: 'audio', icon: Volume2, label: tr('الصوت', 'Audio', 'Audio') },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex flex-col items-center gap-1 py-1.5 rounded-lg transition-colors ${
                      tab === item.id ? 'bg-[#E50914] text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="max-w-full truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="space-y-3.5 text-xs flex-1">
              {tab === 'visual' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: tr('الأساسي', 'Primary', 'Principale'), key: 'primaryColor' as const, val: settings.primaryColor },
                      { label: tr('الثانوي', 'Secondary', 'Secondaire'), key: 'secondaryColor' as const, val: settings.secondaryColor },
                      { label: tr('التمييز', 'Accent', 'Accent'), key: 'accentColor' as const, val: settings.accentColor },
                    ].map((c) => (
                      <div
                        key={c.key}
                        className="flex flex-col items-center gap-1 p-2 rounded-xl bg-[#18181E] border border-[#1F1F26]"
                      >
                        <span className="text-[10px] text-zinc-400">{c.label}</span>
                        <input
                          type="color"
                          value={c.val}
                          onChange={(e) => update({ [c.key]: e.target.value })}
                          className="w-8 h-8 rounded cursor-pointer bg-transparent"
                        />
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('التوهج', 'Glow', 'Lueur')}</span>
                      <span className="font-mono text-white">{settings.glowIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.glowIntensity}
                      onChange={(e) => update({ glowIntensity: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('عتامة الخلفية', 'Background opacity', 'Opacité du fond')}</span>
                      <span className="font-mono text-white">{settings.bgOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={100}
                      value={settings.bgOpacity}
                      onChange={(e) => update({ bgOpacity: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                        <span>{tr('استدارة الحواف', 'Corner radius', 'Arrondi')}</span>
                        <span>{settings.borderRadius}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={settings.borderRadius}
                        onChange={(e) => update({ borderRadius: Number(e.target.value) })}
                        className="w-full accent-[#E50914]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                        <span>{tr('التمويه', 'Blur', 'Flou')}</span>
                        <span>{settings.blur}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={settings.blur}
                        onChange={(e) => update({ blur: Number(e.target.value) })}
                        className="w-full accent-[#E50914]"
                      />
                    </div>
                  </div>
                </>
              )}

              {tab === 'visual' && (
                <>
                  <div>
                    <label className="block text-zinc-400 mb-1">{tr('الخط', 'Font', 'Police')}</label>
                    <select value={settings.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white">
                      <option value="inherit">{tr('الافتراضي', 'Default', 'Par défaut')}</option>
                      <option value="'Orbitron', 'Changa', 'Cairo', sans-serif">Orbitron</option>
                      <option value="'Changa', 'Cairo', 'Almarai', sans-serif">Changa</option>
                      <option value="'Cairo', 'Almarai', sans-serif">Cairo</option>
                      <option value="'Almarai', 'Cairo', sans-serif">Almarai</option>
                      <option value="'Rajdhani', 'Exo 2', 'Changa', sans-serif">Rajdhani</option>
                      <option value="'Exo 2', 'Rajdhani', 'Changa', sans-serif">Exo 2</option>
                      <option value="'Tajawal', 'Cairo', sans-serif">Tajawal</option>
                      <option value="'IBM Plex Sans Arabic', 'Cairo', sans-serif">IBM Plex Sans Arabic</option>
                      <option value="'Amiri', serif">Amiri</option>
                      <option value="'Outfit', 'Inter', 'Cairo', sans-serif">Outfit</option>
                      <option value="'Inter', 'Cairo', sans-serif">Inter</option>
                      <option value="Georgia, 'Amiri', serif">Georgia</option>
                      <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2 items-end">
                    <div>
                      <label className="block text-zinc-400 mb-1">{tr('شكل الصورة', 'Avatar shape', "Forme de l'avatar")}</label>
                      <select value={settings.avatarShape} onChange={(e) => update({ avatarShape: e.target.value as LibraryWidgetSettings['avatarShape'] })}
                        className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white">
                        <option value="circle">{tr('دائرية', 'Circle', 'Rond')}</option><option value="rounded">{tr('مستديرة', 'Rounded', 'Arrondi')}</option><option value="square">{tr('مربعة', 'Square', 'Carré')}</option>
                      </select>
                    </div>
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] cursor-pointer">
                      <span>{tr('إظهار الصورة', 'Show avatar', "Afficher l'avatar")}</span>
                      <input type="checkbox" checked={settings.showAvatar} onChange={(e) => update({ showAvatar: e.target.checked })} className="accent-[#E50914]" />
                    </label>
                  </div>
                </>
              )}

              {tab === 'layout' && (
                <>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('الحجم', 'Scale', 'Taille')}</span>
                      <span className="font-mono text-white">{settings.scale.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.05}
                      value={settings.scale}
                      onChange={(e) => update({ scale: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('الدوران', 'Rotation', 'Rotation')}</span>
                      <span className="font-mono text-white">{settings.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      value={settings.rotation}
                      onChange={(e) => update({ rotation: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('الحشو', 'Padding', 'Marge interne')}</span>
                      <span className="font-mono text-white">{settings.padding}px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={32}
                      value={settings.padding}
                      onChange={(e) => update({ padding: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  {/* Text controls — size & position as % of the frame, so
                      they stay proportional at any OBS/studio size and can
                      never distort the frame. Clamped in the widget too. */}
                  <div className="rounded-xl bg-[#121216] border border-[#1F1F26] p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-200 flex items-center gap-1.5">
                        <Type className="w-3.5 h-3.5 text-[#F5B700]" />
                        {tr('النص', 'Text', 'Texte')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          update({ fontSize: 15, textOffsetXPct: 0, textOffsetYPct: 0, textAlign: 'center' })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#18181E] border border-[#2a2a34] text-zinc-300 hover:text-white"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {tr('إعادة ضبط', 'Reset', 'Réinitialiser')}
                      </button>
                    </div>
                    <div>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                        <span>{tr('حجم الخط', 'Font size', 'Taille du texte')}</span>
                        <span className="font-mono text-white">{Math.round((settings.fontSize / 15) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={140}
                        step={5}
                        value={Math.round((settings.fontSize / 15) * 100)}
                        onChange={(e) => update({ fontSize: (15 * Number(e.target.value)) / 100 })}
                        className="w-full accent-[#E50914]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                        <span>{tr('إزاحة أفقية', 'Horizontal offset', 'Décalage horizontal')}</span>
                        <span className="font-mono text-white">{settings.textOffsetXPct > 0 ? '+' : ''}{settings.textOffsetXPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={settings.textOffsetXPct}
                        onChange={(e) => update({ textOffsetXPct: Number(e.target.value) })}
                        className="w-full accent-[#E50914]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                        <span>{tr('إزاحة عمودية', 'Vertical offset', 'Décalage vertical')}</span>
                        <span className="font-mono text-white">{settings.textOffsetYPct > 0 ? '+' : ''}{settings.textOffsetYPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={-18}
                        max={18}
                        step={0.5}
                        value={settings.textOffsetYPct}
                        onChange={(e) => update({ textOffsetYPct: Number(e.target.value) })}
                        className="w-full accent-[#E50914]"
                      />
                    </div>
                    <div>
                      <span className="block text-zinc-400 mb-1">{tr('المحاذاة', 'Alignment', 'Alignement')}</span>
                      <div className="grid grid-cols-3 gap-1 bg-[#18181E] p-1 rounded-lg border border-[#1F1F26]">
                        {(
                          [
                            ['start', tr('بداية', 'Start', 'Début')],
                            ['center', tr('وسط', 'Center', 'Centre')],
                            ['end', tr('نهاية', 'End', 'Fin')],
                          ] as const
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => update({ textAlign: value })}
                            className={`px-2 py-1 rounded font-semibold ${settings.textAlign === value ? 'bg-[#E50914] text-white' : 'text-zinc-400 hover:text-white'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[10px] text-zinc-500">
                      {tr('القيم نسب من الإطار، ويبقى النص داخله في أي حجم.', 'Values are relative to the frame; text stays inside it at any size.', 'Valeurs relatives au cadre ; le texte y reste à toute taille.')}
                    </p>
                  </div>
                </>
              )}

              {tab === 'layout' && (
                <>
                  {([['offsetX', tr('إزاحة الودجت أفقيًا', 'Widget offset X', 'Décalage horizontal du widget')], ['offsetY', tr('إزاحة الودجت عموديًا', 'Widget offset Y', 'Décalage vertical du widget')]] as const).map(([key, label]) => (
                    <div key={key}>
                      <div className="flex justify-between gap-2 text-zinc-400 mb-1"><span>{label}</span><span className="font-mono text-white">{settings[key]}px</span></div>
                      <input type="range" min={-200} max={200} value={settings[key]} onChange={(e) => update({ [key]: Number(e.target.value) })} className="w-full accent-[#E50914]" />
                    </div>
                  ))}
                </>
              )}

              {tab === 'animation' && (
                <>
                  <div>
                    <label className="block text-zinc-400 mb-1">{tr('حركة الدخول', 'Entrance', 'Entrée')}</label>
                    <select
                      value={settings.entrance}
                      onChange={(e) => update({ entrance: e.target.value as EntranceAnim })}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="pop">{tr('ظهور مرن', 'Spring pop', 'Apparition élastique')}</option>
                      <option value="slideUp">{tr('انزلاق لأعلى', 'Slide up', 'Glisser vers le haut')}</option>
                      <option value="slideLeft">{tr('انزلاق جانبي', 'Slide in', 'Glisser latéral')}</option>
                      <option value="zoomSpin">{tr('تكبير ودوران', 'Zoom spin', 'Zoom et rotation')}</option>
                      <option value="glitch">{tr('تشويش رقمي', 'Glitch', 'Glitch')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">{tr('حركة الخمول', 'Idle motion', 'Animation au repos')}</label>
                    <select
                      value={settings.idle}
                      onChange={(e) => update({ idle: e.target.value as IdleAnim })}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="shimmer">{tr('توهج ولمعان', 'Glow & shine', 'Lueur et éclat')}</option>
                      <option value="pulse">{tr('نبض', 'Pulse', 'Pulsation')}</option>
                      <option value="float">{tr('طفو', 'Float', 'Flottement')}</option>
                      <option value="tilt3d">{tr('إمالة ثلاثية', '3D tilt', 'Inclinaison 3D')}</option>
                      <option value="none">{tr('بلا حركة', 'None', 'Aucune')}</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 text-zinc-400 mb-1">
                      <span>{tr('سرعة الحركة', 'Animation speed', "Vitesse d'animation")}</span>
                      <span className="font-mono text-white">{settings.speed.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2}
                      step={0.1}
                      value={settings.speed}
                      onChange={(e) => update({ speed: Number(e.target.value) })}
                      className="w-full accent-[#E50914]"
                    />
                  </div>
                  <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] cursor-pointer">
                    <span>{tr('جسيمات لامعة', 'Sparkle particles', 'Particules scintillantes')}</span>
                    <input
                      type="checkbox"
                      checked={settings.particles}
                      onChange={(e) => update({ particles: e.target.checked })}
                      className="accent-[#E50914]"
                    />
                  </label>
                </>
              )}

              {tab === 'animation' && (
                <div>
                  <div className="flex justify-between gap-2 text-zinc-400 mb-1"><span>{tr('مدة العرض', 'Display duration', "Durée d'affichage")}</span><span className="font-mono text-white">{(settings.displayDurationMs / 1000).toFixed(1)}s</span></div>
                  <input type="range" min={1000} max={15000} step={500} value={settings.displayDurationMs} onChange={(e) => update({ displayDurationMs: Number(e.target.value) })} className="w-full accent-[#E50914]" />
                </div>
              )}

              {tab === 'content' && (
                <>
                  <div>
                    <label className="block text-zinc-400 mb-1">{widget.id === 'dz10-social-accounts-card' || widget.id === 'dz13-gaming-hud' ? tr('اسم صاحب البث', 'Streamer name', 'Nom du streamer') : widget.id === 'dz11-live-timer' ? tr('شارة مباشر', 'LIVE badge', 'Badge LIVE') : widget.id === 'dz12-comment-highlight' ? tr('عنوان التعليق', 'Comment label', 'Titre du commentaire') : widget.id === 'dz15-royal-gold-member' ? tr('شارة العضو', 'Member label', 'Badge membre') : tr('العنوان', 'Title', 'Titre')}</label>
                    <input
                      type="text"
                      value={settings.title}
                      onChange={(e) => update({ title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    />
                  </div>
                  {widget.id !== 'dz13-gaming-hud' && (
                  <div>
                    <label className="block text-zinc-400 mb-1">{widget.id === 'dz10-social-accounts-card' ? tr('زر المتابعة', 'Follow button', 'Bouton Suivre') : widget.id === 'dz11-live-timer' ? tr('عنوان المؤقّت', 'Timer label', 'Titre du minuteur') : widget.id === 'dz12-comment-highlight' ? tr('نص الانتظار', 'Waiting text', "Texte d'attente") : widget.id === 'dz14-phoenix-join' ? tr('عبارة الانضمام', 'Join message', "Message d'arrivée") : widget.id === 'dz15-royal-gold-member' ? tr('عبارة الشكر', 'Thanks message', 'Message de remerciement') : widget.id === 'dz16-pink-love-follower' ? tr('عبارة المتابعة', 'Follow message', 'Message de suivi') : widget.id === 'dz17-like-alert' ? tr('عبارة الإعجاب', 'Like message', 'Message de like') : tr('النص', 'Message', 'Message')}</label>
                    <input
                      type="text"
                      value={settings.subtitle}
                      onChange={(e) => update({ subtitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    />
                  </div>
                  )}
                  {widget.id === 'dz13-gaming-hud' && (
                    <>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('اسم مستخدم TikTok', 'TikTok username', "Nom d'utilisateur TikTok")}</label>
                        <input type="text" value={settings.username} placeholder="@yourhandle"
                          onChange={(e) => update({ username: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white" />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('اللعبة', 'Game', 'Jeu')}</label>
                        <input type="text" value={settings.gameTitle || ''} placeholder={tr('اسم اللعبة', 'Game name', 'Nom du jeu')}
                          onChange={(e) => update({ gameTitle: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white" />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('حالة البث', 'Stream status', 'Statut du live')}</label>
                        <input type="text" value={settings.streamStatus || ''} placeholder={tr('مباشر الآن', 'Live now', 'En direct')}
                          onChange={(e) => update({ streamStatus: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white" />
                      </div>
                      <p className="text-[11px] text-zinc-500">{tr('تنتقل هذه القيم في رابط OBS.', 'These values travel in the OBS link.', 'Ces valeurs passent dans le lien OBS.')}</p>
                    </>
                  )}
                  {widget.id === 'dz10-social-accounts-card' && (
                    <>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('اسم مستخدم TikTok', 'TikTok username', "Nom d'utilisateur TikTok")}</label>
                        <input type="text" value={settings.username} placeholder="@yourhandle"
                          onChange={(e) => update({ username: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white" />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('حسابات التواصل', 'Social accounts', 'Comptes sociaux')}</label>
                        <textarea value={settings.socialAccounts || ''} rows={4}
                          placeholder={'TikTok:@yourhandle\nYouTube:@YourChannel\nInstagram:@your.handle'}
                          onChange={(e) => update({ socialAccounts: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono text-xs" />
                        <p className="text-[11px] text-zinc-500 mt-1">{tr('سطر لكل حساب: المنصة:@الاسم. تتناوب كل 4 ثوانٍ وتنتقل في رابط OBS.', 'One per line: Platform:@handle. Rotates every 4s; travels in the OBS link.', 'Un par ligne : Plateforme:@nom. Rotation toutes les 4 s ; passe dans le lien OBS.')}</p>
                      </div>
                    </>
                  )}
                  {widget.category === 'leaderboards' && (
                    <div>
                      <label className="block text-zinc-400 mb-1">{tr('مقياس الترتيب', 'Ranking metric', 'Critère de classement')}</label>
                      <select
                        value={settings.leaderboardMetric ?? 'giftValue'}
                        onChange={(e) => update({ leaderboardMetric: e.target.value as 'giftValue' | 'likeCount' })}
                        className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                      >
                        <option value="giftValue">{tr('الهدايا', 'Gifts', 'Cadeaux')}</option>
                        <option value="likeCount">{tr('الإعجاب', 'Likes', 'Likes')}</option>
                      </select>
                    </div>
                  )}
                  {widget.id !== 'dz10-social-accounts-card' && widget.id !== 'dz12-comment-highlight' && widget.id !== 'dz13-gaming-hud' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-zinc-400 mb-1">{widget.id === 'dz11-live-timer' ? tr('إزاحة البداية (ثوانٍ)', 'Start offset (seconds)', 'Décalage de départ (s)') : widget.id === 'dz09-total-followers' ? tr('المتابعون الحاليون', 'Current followers', 'Abonnés actuels') : widget.id === 'dz08-heart-me-goal' ? tr('القلوب الابتدائية', 'Starting hearts', 'Cœurs de départ') : widget.category === 'goals' ? tr('القيمة الابتدائية', 'Starting value', 'Valeur de départ') : tr('القيمة الحالية', 'Current value', 'Valeur actuelle')}</label>
                      <input
                        type="number"
                        value={settings.value}
                        onChange={(e) => update({ value: Number(e.target.value) || 0 })}
                        className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
                      />
                    </div>
                    {widget.id !== 'dz11-live-timer' && (
                    <div>
                      <label className="block text-zinc-400 mb-1">{widget.id === 'dz09-total-followers' ? tr('علامة الاحتفال', 'Milestone', 'Palier') : widget.id === 'dz08-heart-me-goal' ? tr('هدف القلوب', 'Target hearts', 'Objectif de cœurs') : widget.category === 'goals' ? tr('الهدف', 'Target', 'Objectif') : tr('الهدف', 'Target', 'Objectif')}</label>
                      <input
                        type="number"
                        value={settings.target}
                        onChange={(e) => update({ target: Number(e.target.value) || 100 })}
                        className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
                      />
                    </div>
                    )}
                  </div>
                  )}
                  {(widget.category === 'battles' || widget.variant === 'livePoll' || widget.variant === 'matchBoard') && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('اسم الفريق أ', 'Team A name', 'Nom équipe A')}</label>
                        <input
                          type="text"
                          value={settings.teamAName}
                          onChange={(e) => update({ teamAName: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">{tr('اسم الفريق ب', 'Team B name', 'Nom équipe B')}</label>
                        <input
                          type="text"
                          value={settings.teamBName}
                          onChange={(e) => update({ teamBName: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === 'audio' && (
                <>
                  <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] cursor-pointer">
                    <span>{tr('تفعيل صوت التنبيه', 'Enable alert sound', "Activer le son d'alerte")}</span>
                    <input
                      type="checkbox"
                      checked={settings.soundEnabled}
                      onChange={(e) => update({ soundEnabled: e.target.checked })}
                      className="accent-[#E50914]"
                    />
                  </label>
                  <div>
                    <label className="block text-zinc-400 mb-1">{tr('صوت التنبيه', 'Alert sound', "Son d'alerte")}</label>
                    <select
                      value={settings.soundType}
                      onChange={(e) =>
                        update({ soundType: e.target.value as LibraryWidgetSettings['soundType'] })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
                    >
                      <option value="gift">{tr('رنين هدية', 'Gift chime', 'Carillon cadeau')}</option>
                      <option value="bigGift">{tr('احتفال هدية كبيرة', 'Big gift fanfare', 'Fanfare grand cadeau')}</option>
                      <option value="like">{tr('نقرة إعجاب', 'Like pop', 'Pop like')}</option>
                      <option value="follow">{tr('نغمة متابعة', 'Follow chord', 'Accord suivi')}</option>
                      <option value="coin">{tr('سقوط عملة', 'Coin drop', 'Chute de pièce')}</option>
                      <option value="firework">{tr('ألعاب نارية', 'Firework', "Feu d'artifice")}</option>
                      <option value="share">{tr('موجة مشاركة', 'Share wave', 'Vague de partage')}</option>
                      <option value="rank">{tr('ترقية ترتيب', 'Rank up', 'Montée de rang')}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => playAlertSound(settings.soundType, true)}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-[#F5B700] to-[#D99B16] text-black font-bold"
                  >
                    {tr('اختبار الصوت', 'Test sound', 'Tester le son')}
                  </button>
                </>
              )}
            </div>

            {/* OBS link */}
            <div className="pt-3 border-t border-[#1F1F26] space-y-1.5">
              <div className="text-[10px] text-zinc-400 font-semibold">
                {tr('رابط OBS (مصدر متصفح)', 'OBS link (browser source)', 'Lien OBS (source navigateur)')}
              </div>
              {!tiktokUsername && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-100">
                  {tr(
                    'اضبط اسم مستخدم TikTok لتصل الأحداث الحية إلى رابط OBS.',
                    'Set your TikTok username so live events reach the OBS link.',
                    "Définissez votre nom TikTok pour recevoir les événements en direct dans le lien OBS."
                  )}
                </div>
              )}
              <input
                type="text"
                readOnly
                dir="ltr"
                value={obsUrl}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070709] border border-[#1F1F26] text-[10px] font-mono text-zinc-300"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button type="button" onClick={exportDesign} className="px-2.5 py-1.5 rounded-lg bg-[#18181E] border border-[#2a2a34] text-zinc-200 font-semibold">{tr('تصدير JSON', 'Export JSON', 'Exporter JSON')}</button>
                <label className="px-2.5 py-1.5 rounded-lg bg-[#18181E] border border-[#2a2a34] text-zinc-200 font-semibold cursor-pointer">
                  {tr('استيراد', 'Import', 'Importer')}
                  <input type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importDesign(f); }} />
                </label>
                <button type="button" onClick={duplicateDesign} className="px-2.5 py-1.5 rounded-lg bg-[#18181E] border border-[#2a2a34] text-zinc-200 font-semibold">{tr('نسخ التصميم', 'Copy design', 'Copier le design')}</button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
