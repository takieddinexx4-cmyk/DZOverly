import React, { useRef, useState } from 'react';
import { LayoutGrid, Plus, Trash2, Copy, Save, Monitor, Smartphone } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { SceneWidgetItem, useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { buildObsSceneUrl, copyObsUrl, missingUsernameWarning, obsLinkMissingUsername } from '../utils/obsUrl';
import { ObsLinkActions } from '../components/ui/ObsLinkActions';
import { useToast } from '../components/ui/ToastProvider';

const AVAILABLE_WIDGETS = [
  { type: 'gift', label: { ar: 'تنبيه هدية', en: 'Gift alert', fr: 'Alerte cadeau' }, w: 32, h: 20 },
  { type: 'gift-spotlight', label: { ar: 'هدية كبيرة', en: 'Big gift', fr: 'Gros cadeau' }, w: 38, h: 16 },
  { type: 'like', label: { ar: 'تنبيه إعجاب', en: 'Like alert', fr: 'Alerte J\'aime' }, w: 26, h: 18 },
  { type: 'like-combo', label: { ar: 'سلسلة إعجاب', en: 'Like combo', fr: 'Combo J\'aime' }, w: 24, h: 16 },
  { type: 'follow', label: { ar: 'تنبيه متابعة', en: 'Follow alert', fr: 'Alerte abonnement' }, w: 28, h: 18 },
  { type: 'share', label: { ar: 'تنبيه مشاركة', en: 'Share alert', fr: 'Alerte partage' }, w: 28, h: 15 },
  { type: 'coin-jar', label: { ar: 'برطمان العملات', en: 'Coin jar', fr: 'Bocal à pièces' }, w: 22, h: 28 },
  { type: 'heart-fountain', label: { ar: 'نافورة القلوب', en: 'Heart fountain', fr: 'Fontaine de cœurs' }, w: 24, h: 28 },
  { type: 'goal-follow', label: { ar: 'هدف المتابعين', en: 'Follow goal', fr: 'Objectif abonnés' }, w: 34, h: 12 },
  { type: 'goal-likes', label: { ar: 'هدف الإعجاب', en: 'Likes goal', fr: 'Objectif J\'aime' }, w: 34, h: 12 },
  { type: 'comments', label: { ar: 'التعليقات المباشرة', en: 'Live comments', fr: 'Commentaires en direct' }, w: 28, h: 32 },
  { type: 'social', label: { ar: 'حسابات التواصل', en: 'Social accounts', fr: 'Réseaux sociaux' }, w: 26, h: 14 },
];

export const LinkScenesPage: React.FC = () => {
  const { language, account, tiktokUsername, scenes, saveScene } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const initialScene = scenes[0] ?? {
    id: 'main-scene',
    name: 'Main Stream Scene',
    resolution: '1920x1080' as const,
    items: [],
  };

  const [sceneId] = useState(initialScene.id);
  const [sceneName, setSceneName] = useState(initialScene.name);
  const [resolution, setResolution] = useState<'1920x1080' | '1080x1920'>(initialScene.resolution);
  const [items, setItems] = useState<SceneWidgetItem[]>(initialScene.items);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  // Scene layout travels in the link so a separate OBS/TikTok Studio
  // browser profile (no dashboard localStorage) renders the same scene.
  const obsSceneUrl = buildObsSceneUrl(sceneId, account.uid, tiktokUsername, {
    params: { items: JSON.stringify(items.map((i) => ({ t: i.widgetType, x: i.x, y: i.y, w: i.width, h: i.height }))) },
  });

  const handleAddWidget = (w: (typeof AVAILABLE_WIDGETS)[number]) => {
    const newItem: SceneWidgetItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      widgetType: w.type,
      label: L(w.label.ar, w.label.en, w.label.fr),
      x: 10 + (items.length * 6) % 50,
      y: 10 + (items.length * 8) % 50,
      width: w.w,
      height: w.h,
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
  };

  const handlePointerDown = (e: React.PointerEvent, item: SceneWidgetItem) => {
    e.stopPropagation();
    setSelectedId(item.id);
    draggingRef.current = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - draggingRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - draggingRef.current.startY) / rect.height) * 100;
    const targetId = draggingRef.current.id;
    const nextX = Math.max(0, Math.min(85, draggingRef.current.origX + dxPct));
    const nextY = Math.max(0, Math.min(85, draggingRef.current.origY + dyPct));

    setItems((prev) =>
      prev.map((it) => (it.id === targetId ? { ...it, x: Math.round(nextX), y: Math.round(nextY) } : it))
    );
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;

  const handleSaveScene = () => {
    saveScene({
      id: sceneId,
      name: sceneName,
      resolution,
      items,
    });
    showToast(t.common.saved, 'success');
  };

  const handleCopyUrl = async () => {
    handleSaveScene();
    const copied = await copyObsUrl(obsSceneUrl);
    if (!copied.ok) {
      showToast(L(`تعذّر النسخ (${copied.error ?? ''})`, `Copy failed (${copied.error ?? ''})`, `Copie impossible (${copied.error ?? ''})`), 'error');
      return;
    }
    if (obsLinkMissingUsername(obsSceneUrl)) showToast(missingUsernameWarning(language), 'error');
    else showToast(t.common.copied, 'success');
  };

  return (
    <DashboardLayout title={t.nav.linkScenes} description={t.pageDescriptions.linkScenes}>
      {/* Unified OBS URL Bar */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={sceneName}
            onChange={(e) => setSceneName(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-bold text-white w-44 max-w-full" aria-label={L('اسم المشهد', 'Scene name', 'Nom de la scène')}
          />
          <div className="flex items-center rounded-lg bg-[#18181E] border border-[#1F1F26] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setResolution('1920x1080')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md ${
                resolution === '1920x1080' ? 'bg-[#E50914] text-white' : 'text-zinc-400'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>1920×1080</span>
            </button>
            <button
              type="button"
              onClick={() => setResolution('1080x1920')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md ${
                resolution === '1080x1920' ? 'bg-[#E50914] text-white' : 'text-zinc-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>1080×1920</span>
            </button>
          </div>

          <input
            type="text"
            readOnly
            dir="ltr"
            value={obsSceneUrl}
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#070709] border border-[#1F1F26] text-xs font-mono text-zinc-300"
          />

          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] text-xs font-semibold text-white"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{t.common.copy}</span>
          </button>
          <ObsLinkActions url={obsSceneUrl} hideCopy compact />
          <button
            type="button"
            onClick={handleSaveScene}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t.common.save}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Left: Widget Palette + Selected Properties */}
        <div className="space-y-4">
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-2.5">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[#E50914]" />
              <span>{L('إضافة ودجت للمشهد', 'Add widget to scene', 'Ajouter un widget à la scène')}</span>
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
              {AVAILABLE_WIDGETS.map((w) => (
                <button
                  key={w.type}
                  type="button"
                  onClick={() => handleAddWidget(w)}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs text-zinc-200 transition-colors"
                >
                  <span className="truncate">{L(w.label.ar, w.label.en, w.label.fr)}</span>
                  <Plus className="w-3.5 h-3.5 text-[#E50914]" />
                </button>
              ))}
            </div>
          </div>

          {selectedItem && (
            <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white truncate">{selectedItem.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    setItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
                    setSelectedId(null);
                  }}
                  className="text-[#EF4444] hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div>
                <label className="text-zinc-400">{L('العرض', 'Width', 'Largeur')}: {selectedItem.width}%</label>
                <input
                  type="range"
                  min={12}
                  max={80}
                  value={selectedItem.width}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((i) =>
                        i.id === selectedItem.id ? { ...i, width: Number(e.target.value) } : i
                      )
                    )
                  }
                  className="w-full accent-[#E50914]"
                />
              </div>
              <div>
                <label className="text-zinc-400">{L('الارتفاع', 'Height', 'Hauteur')}: {selectedItem.height}%</label>
                <input
                  type="range"
                  min={8}
                  max={70}
                  value={selectedItem.height}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((i) =>
                        i.id === selectedItem.id ? { ...i, height: Number(e.target.value) } : i
                      )
                    )
                  }
                  className="w-full accent-[#E50914]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Visual Drag-and-Drop Canvas */}
        <div className="lg:col-span-3 flex justify-center">
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={() => setSelectedId(null)}
            className={`relative bg-black border-2 border-[#1F1F26] rounded-2xl overflow-hidden select-none w-full ${
              resolution === '1920x1080' ? 'aspect-video' : 'aspect-[9/16] max-w-[380px]'
            }`}
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          >
            {items.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-zinc-500 pointer-events-none">
                {L('أضف الودجتات من القائمة واسحبها داخل رابط OBS الواحد.', 'Add widgets from the list and drag them inside the single OBS link.', 'Ajoutez les widgets de la liste et déplacez-les dans le lien OBS unique.')}
              </div>
            )}

            {items.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <div
                  key={item.id}
                  onPointerDown={(e) => handlePointerDown(e, item)}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    width: `${item.width}%`,
                    height: `${item.height}%`,
                  }}
                  className={`absolute rounded-xl border-2 cursor-move flex flex-col items-center justify-center p-2 text-center transition-colors ${
                    isSelected
                      ? 'border-[#E50914] bg-[#E50914]/20 shadow-crimson-sm'
                      : 'border-zinc-600/70 bg-[#121216]/85 hover:border-zinc-400'
                  }`}
                >
                  <span className="text-[11px] font-bold text-white truncate max-w-full">
                    {item.label}
                  </span>
                  <span className="text-[9px] font-mono text-zinc-400">
                    {item.x}%, {item.y}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
