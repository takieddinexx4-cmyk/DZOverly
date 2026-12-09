import React, { useMemo, useState } from 'react';
import {
  Search,
  Heart,
  Sliders,
  Copy,
  Grid,
  List,
  Sparkles,
  Clock,
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { DESIGN_COLLECTIONS, WIDGET_CATEGORIES } from '../widget-library/collections';
import { WIDGET_REGISTRY, getResolvedWidgetSettings } from '../widget-library/registry';
import {
  DesignCollectionId,
  LibraryWidgetDef,
  WidgetCategoryId,
} from '../widget-library/types';
import { WidgetRenderer } from '../widget-library/renderers/WidgetRenderer';
import { StudioModal } from '../widget-library/StudioModal';
import { useAppStore } from '../store/useAppStore';
import { useToast } from '../components/ui/ToastProvider';
import { DZCategoryIcon } from '../components/icons/DZIconSet';
import { buildObsLibraryUrl, copyObsUrl, missingUsernameWarning } from '../utils/obsUrl';
import { ObsLinkActions } from '../components/ui/ObsLinkActions';

type QuickTab = 'all' | 'favorites' | 'recent';
type SortMode = 'default' | 'name';

export const WidgetLibraryPage: React.FC = () => {
  const {
    language,
    account,
    tiktokUsername,
    librarySettings,
    favoriteWidgetIds,
    recentWidgetIds,
    toggleFavoriteWidget,
    markWidgetUsed,
  } = useAppStore();
  const { showToast } = useToast();
  const tr = (ar: string, en: string, fr: string) =>
    language === 'ar' ? ar : language === 'fr' ? fr : en;

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<WidgetCategoryId | 'all'>('all');
  const [collection, setCollection] = useState<DesignCollectionId | 'all'>('all');
  const [quickTab, setQuickTab] = useState<QuickTab>('all');
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [studioWidget, setStudioWidget] = useState<LibraryWidgetDef | null>(null);

  const presentCategories = useMemo(
    () => WIDGET_CATEGORIES.filter((c) => WIDGET_REGISTRY.some((w) => w.category === c.id)),
    []
  );
  const presentCollections = useMemo(
    () => Object.values(DESIGN_COLLECTIONS).filter((c) => WIDGET_REGISTRY.some((w) => w.collection === c.id)),
    []
  );
  const liveFavoriteCount = favoriteWidgetIds.filter((id) => WIDGET_REGISTRY.some((w) => w.id === id)).length;
  const liveRecentCount = recentWidgetIds.filter((id) => WIDGET_REGISTRY.some((w) => w.id === id)).length;

  const filtered = useMemo(() => {
    let list = WIDGET_REGISTRY.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (collection !== 'all' && w.collection !== collection) return false;
      if (quickTab === 'favorites' && !favoriteWidgetIds.includes(w.id)) return false;
      if (quickTab === 'recent' && !recentWidgetIds.includes(w.id)) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${w.name} ${w.nameAr} ${w.category} ${w.collection} ${w.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name') {
      list = [...list].sort((a, b) =>
        (language === 'ar' ? a.nameAr : a.name).localeCompare(language === 'ar' ? b.nameAr : b.name)
      );
    }
    return list;
  }, [category, collection, favoriteWidgetIds, language, query, quickTab, recentWidgetIds, sortBy]);

  const openStudio = (w: LibraryWidgetDef) => {
    markWidgetUsed(w.id);
    setStudioWidget(w);
  };

  const handleCopyObs = async (w: LibraryWidgetDef) => {
    markWidgetUsed(w.id);
    const s = getResolvedWidgetSettings(w, librarySettings[w.id]);
    const url = buildObsLibraryUrl(w.id, account.uid, tiktokUsername, s);
    const copied = await copyObsUrl(url);
    if (!copied.ok) {
      showToast(tr(`تعذّر النسخ (${copied.error ?? ''})`, `Copy failed (${copied.error ?? ''})`, `Copie impossible (${copied.error ?? ''})`), 'error');
      return;
    }
    if (!tiktokUsername) {
      showToast(missingUsernameWarning(language), 'error');
    } else {
      showToast(
        tr(`تم نسخ رابط OBS: ${w.nameAr}`, `OBS link copied: ${w.name}`, `Lien OBS copié : ${w.name}`),
        'success'
      );
    }
  };

  return (
    <DashboardLayout
      title={tr('مكتبة الودجتات', 'Widget Library', 'Bibliothèque de widgets')}
      description={tr(
        `${WIDGET_REGISTRY.length} ودجتًا (DZ-01 إلى DZ-17). اختر ودجتًا لتعديله في الاستوديو أو نسخ رابط OBS.`,
        `${WIDGET_REGISTRY.length} widgets (DZ-01 to DZ-17). Edit one in the Studio or copy its OBS link.`,
        `${WIDGET_REGISTRY.length} widgets (DZ-01 à DZ-17). Modifiez-en un dans le Studio ou copiez son lien OBS.`
      )}
    >
      {!tiktokUsername && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
          {tr(
            'اضبط اسم مستخدم TikTok لتصل الأحداث الحية إلى رابط OBS.',
            'Set your TikTok username so live events reach the OBS link.',
            "Définissez votre nom TikTok pour recevoir les événements en direct dans le lien OBS."
          )}
        </div>
      )}

      {/* Top Search, Quick Tabs & View Controls */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('ابحث برقم الودجت أو اسمه…', 'Search by widget number or name…', 'Rechercher par numéro ou nom…')}
              className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs text-white focus:outline-none focus:border-[#E50914]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs text-zinc-200"
          >
            <option value="default">{tr('الترتيب الافتراضي', 'Default order', 'Ordre par défaut')}</option>
            <option value="name">{tr('الاسم', 'Name', 'Nom')}</option>
          </select>

          <div className="flex items-center rounded-xl bg-[#18181E] border border-[#1F1F26] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-[#E50914] text-white' : 'text-zinc-400'}`}
              title={tr('عرض شبكي', 'Grid view', 'Vue grille')}
              aria-label={tr('عرض شبكي', 'Grid view', 'Vue grille')}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-[#E50914] text-white' : 'text-zinc-400'}`}
              title={tr('عرض قائمة', 'List view', 'Vue liste')}
              aria-label={tr('عرض قائمة', 'List view', 'Vue liste')}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(
            [
              { id: 'all', icon: Sparkles, label: tr(`الكل (${WIDGET_REGISTRY.length})`, `All (${WIDGET_REGISTRY.length})`, `Tous (${WIDGET_REGISTRY.length})`) },
              { id: 'favorites', icon: Heart, label: tr(`المفضلة (${liveFavoriteCount})`, `Favorites (${liveFavoriteCount})`, `Favoris (${liveFavoriteCount})`) },
              { id: 'recent', icon: Clock, label: tr(`الأخيرة (${liveRecentCount})`, `Recent (${liveRecentCount})`, `Récents (${liveRecentCount})`) },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuickTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                  quickTab === item.id
                    ? 'bg-[#E50914] border-[#E50914] text-white shadow-crimson-sm'
                    : 'bg-[#18181E] border-[#1F1F26] text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Categories */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-2 border-t border-[#1F1F26]">
          <span className="text-zinc-500 font-bold me-1">{tr('الفئة:', 'Category:', 'Catégorie :')}</span>
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-2.5 py-1 rounded-lg font-bold border ${
              category === 'all'
                ? 'bg-white text-black border-white'
                : 'bg-[#18181E] text-zinc-300 border-[#1F1F26]'
            }`}
          >
            {tr('الكل', 'All', 'Toutes')}
          </button>
          {presentCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold border transition-colors group ${
                category === cat.id
                  ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                  : 'bg-[#18181E] border-[#1F1F26] text-zinc-300 hover:text-white'
              }`}
            >
              <DZCategoryIcon category={cat.id} className="w-3.5 h-3.5 shrink-0" />
              <span>{language === 'ar' ? cat.nameAr : cat.name}</span>
            </button>
          ))}
        </div>

        {/* Collections */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="text-zinc-500 font-bold me-1">
            {tr('المجموعة:', 'Collection:', 'Collection :')}
          </span>
          <button
            type="button"
            onClick={() => setCollection('all')}
            className={`px-2 py-0.5 rounded-full border font-bold ${
              collection === 'all'
                ? 'bg-zinc-200 text-black border-zinc-200'
                : 'bg-[#18181E] text-zinc-400 border-[#1F1F26]'
            }`}
          >
            {tr('الكل', 'All', 'Toutes')}
          </button>
          {presentCollections.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollection(col.id)}
              className={`px-2.5 py-0.5 rounded-full border font-bold transition-all ${
                collection === col.id ? `${col.badgeClass} ring-1 ring-white/50` : 'bg-[#18181E] text-zinc-400 border-[#1F1F26] hover:text-white'
              }`}
            >
              {language === 'ar' ? col.nameAr : col.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
        <span>
          {tr(`${filtered.length} من ${WIDGET_REGISTRY.length} ودجتًا`, `${filtered.length} of ${WIDGET_REGISTRY.length} widgets`, `${filtered.length} widgets sur ${WIDGET_REGISTRY.length}`)}
        </span>
        {(category !== 'all' || collection !== 'all' || query || quickTab !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setCollection('all');
              setQuery('');
              setQuickTab('all');
            }}
            className="text-[#FF1E2D] hover:underline font-semibold"
          >
            {tr('مسح الفلاتر', 'Clear filters', 'Effacer les filtres')}
          </button>
        )}
      </div>

      {/* Widgets Grid / List */}
      <div
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-1 xl:grid-cols-2 gap-4'
            : 'space-y-3'
        }
      >
        {filtered.map((widget) => {
          const isFav = favoriteWidgetIds.includes(widget.id);
          const col = DESIGN_COLLECTIONS[widget.collection];
          const cat = WIDGET_CATEGORIES.find((c) => c.id === widget.category);
          const resolved = getResolvedWidgetSettings(widget, librarySettings[widget.id]);

          return (
            <div
              key={widget.id}
              className={`relative rounded-2xl bg-[#121216] border border-[#1F1F26] hover:border-[#E50914]/50 overflow-hidden transition-all flex ${
                viewMode === 'list' ? 'flex-col sm:flex-row items-center' : 'flex-col'
              }`}
            >
              <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />

              {/* Preview */}
              <div
                onClick={() => openStudio(widget)}
                className={`relative bg-[#050507] flex items-center justify-center p-4 cursor-pointer overflow-hidden ${
                  viewMode === 'list' ? 'w-full sm:w-80 shrink-0 min-h-[130px]' : 'min-h-[155px]'
                }`}
              >
                <WidgetRenderer widget={widget} settings={resolved} compact />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteWidget(widget.id);
                  }}
                  aria-label={tr('المفضلة', 'Favorite', 'Favori')}
                  title={tr('المفضلة', 'Favorite', 'Favori')}
                  className="absolute top-2 end-2 p-1.5 rounded-full bg-black/70 border border-white/15 hover:border-[#E50914]"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      isFav ? 'text-[#FF1E2D] fill-current' : 'text-zinc-400'
                    }`}
                  />
                </button>
              </div>

              {/* Card Info & Actions */}
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 w-full">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      title={language === 'ar' ? widget.nameAr : widget.name}
                      className="min-w-0 flex-1 text-xs sm:text-sm font-extrabold text-white leading-snug break-words"
                    >
                      {widget.icon} {language === 'ar' ? widget.nameAr : widget.name}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold shrink-0 whitespace-nowrap ${col.badgeClass}`}>
                      {language === 'ar' ? col.nameAr : col.name}
                    </span>
                  </div>
                  {cat && (
                    <p className="text-[11px] text-zinc-400 mt-0.5 break-words">
                      {language === 'ar' ? cat.nameAr : cat.name}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openStudio(widget)}
                    aria-label={`تعديل / Edit ${widget.name}`}
                    title={tr('فتح في الاستوديو', 'Open in the Studio', 'Ouvrir dans le Studio')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold shadow-crimson-sm"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>تعديل / Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyObs(widget)}
                    title={tr('نسخ رابط OBS', 'Copy OBS link', 'Copier le lien OBS')}
                    aria-label={tr('نسخ رابط OBS', 'Copy OBS link', 'Copier le lien OBS')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-zinc-200 font-semibold"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>OBS</span>
                  </button>
                </div>
                <ObsLinkActions
                  url={buildObsLibraryUrl(widget.id, account.uid, tiktokUsername, resolved)}
                  hideCopy
                  compact
                />
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl bg-[#121216] border border-[#1F1F26] p-6 text-center space-y-1">
          <div className="text-sm font-extrabold text-white">
            {tr('لا نتائج مطابقة', 'No matches', 'Aucun résultat')}
          </div>
          <p className="text-xs text-zinc-400">
            {tr('غيّر البحث أو امسح الفلاتر.', 'Change the search or clear the filters.', 'Modifiez la recherche ou effacez les filtres.')}
          </p>
        </div>
      )}

      {/* Studio */}
      <AnimatePresence>
        {studioWidget && (
          <StudioModal widget={studioWidget} onClose={() => setStudioWidget(null)} />
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};
