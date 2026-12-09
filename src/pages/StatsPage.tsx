import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  Crown,
  Heart,
  Share2,
  Sparkles,
  Gift,
  Eye,
  Check,
  Wand2,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { DZLogo } from '../components/brand/DZLogo';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

interface StoryDesign {
  id: string;
  name: string;
  accent: string;
  ribbonBg: string;
  background: string;
  decor: 'floral' | 'smoke' | 'stars' | 'gold' | 'cyber';
}

const STORY_DESIGNS: StoryDesign[] = [
  {
    id: 'rose-royale',
    name: 'Rose Royale',
    accent: '#fda4af',
    ribbonBg: '#f9d5d3',
    background:
      'radial-gradient(circle at 20% 15%, rgba(190,24,93,0.55), transparent 45%), radial-gradient(circle at 85% 85%, rgba(225,29,72,0.55), transparent 50%), radial-gradient(circle at 50% 45%, #3b0722 0%, #1c0512 65%, #0c0208 100%)',
    decor: 'floral',
  },
  {
    id: 'classic',
    name: 'Classic Smoke',
    accent: '#ff4d5a',
    ribbonBg: '#2a0b0e',
    background:
      'radial-gradient(circle at 50% 18%, rgba(127,29,29,0.45), transparent 45%), radial-gradient(circle at 20% 80%, rgba(63,63,70,0.35), transparent 55%), linear-gradient(180deg, #161113 0%, #09090b 65%, #050507 100%)',
    decor: 'smoke',
  },
  {
    id: 'lavender',
    name: 'Lavender Mist',
    accent: '#d8b4fe',
    ribbonBg: '#3b0764',
    background:
      'radial-gradient(circle at 50% 20%, rgba(168,85,247,0.55), transparent 50%), radial-gradient(circle at 80% 80%, rgba(192,132,252,0.35), transparent 50%), linear-gradient(180deg, #240b38 0%, #0e0616 70%, #07040b 100%)',
    decor: 'stars',
  },
  {
    id: 'batman',
    name: 'Gotham Night',
    accent: '#93c5fd',
    ribbonBg: '#1e293b',
    background:
      'radial-gradient(circle at 50% 12%, rgba(56,189,248,0.28), transparent 45%), radial-gradient(circle at 30% 75%, rgba(30,58,138,0.45), transparent 55%), linear-gradient(180deg, #0f172a 0%, #060913 70%, #03050a 100%)',
    decor: 'smoke',
  },
  {
    id: 'golden-royalty',
    name: 'Golden Royalty',
    accent: '#fde047',
    ribbonBg: '#422006',
    background:
      'radial-gradient(circle at 50% 15%, rgba(245,183,0,0.45), transparent 48%), radial-gradient(circle at 80% 85%, rgba(180,83,9,0.45), transparent 50%), linear-gradient(180deg, #271704 0%, #120b03 65%, #070502 100%)',
    decor: 'gold',
  },
  {
    id: 'crimson-dragon',
    name: 'Crimson Fury',
    accent: '#ff1e2d',
    ribbonBg: '#450a0a',
    background:
      'radial-gradient(circle at 50% 20%, rgba(229,9,20,0.55), transparent 48%), radial-gradient(circle at 15% 85%, rgba(234,88,12,0.38), transparent 50%), linear-gradient(180deg, #260408 0%, #100305 70%, #060203 100%)',
    decor: 'gold',
  },
  {
    id: 'cyber-tokyo',
    name: 'Cyber Tokyo',
    accent: '#22d3ee',
    ribbonBg: '#164e63',
    background:
      'radial-gradient(circle at 15% 20%, rgba(236,72,153,0.45), transparent 45%), radial-gradient(circle at 85% 78%, rgba(6,182,212,0.45), transparent 48%), linear-gradient(180deg, #120826 0%, #060b18 70%, #04060d 100%)',
    decor: 'cyber',
  },
  {
    id: 'aurora-emerald',
    name: 'Emerald VIP',
    accent: '#4ade80',
    ribbonBg: '#064e3b',
    background:
      'radial-gradient(circle at 50% 18%, rgba(16,185,129,0.45), transparent 48%), radial-gradient(circle at 20% 85%, rgba(20,184,166,0.35), transparent 50%), linear-gradient(180deg, #04221a 0%, #03110e 70%, #020807 100%)',
    decor: 'stars',
  },
  {
    id: 'sunset-velvet',
    name: 'Sunset Velvet',
    accent: '#fb923c',
    ribbonBg: '#431407',
    background:
      'radial-gradient(circle at 50% 15%, rgba(251,146,60,0.45), transparent 48%), radial-gradient(circle at 80% 82%, rgba(225,29,72,0.42), transparent 50%), linear-gradient(180deg, #2c0f15 0%, #14070c 70%, #080306 100%)',
    decor: 'floral',
  },
  {
    id: 'midnight-mist',
    name: 'Midnight Mist',
    accent: '#a5b4fc',
    ribbonBg: '#1e1b4b',
    background:
      'radial-gradient(circle at 50% 20%, rgba(99,102,241,0.4), transparent 48%), radial-gradient(circle at 50% 85%, rgba(79,70,229,0.3), transparent 50%), linear-gradient(180deg, #11132b 0%, #070814 70%, #04040a 100%)',
    decor: 'stars',
  },
];

const DEMO_SUPPORTERS = [
  { name: '@dz_king', score: '29,999 🪙' },
  { name: '@amina_vip', score: '14,500 🪙' },
  { name: '@yassine_16', score: '8,200 🪙' },
  { name: '@karim_dz', score: '5,400 🪙' },
  { name: '@nina_live', score: '3,100 🪙' },
  { name: '@sam_pro', score: '2,250 🪙' },
  { name: '@sara_tv', score: '1,800 🪙' },
  { name: '@omar_99', score: '1,200 🪙' },
  { name: '@lina_dz', score: '950 🪙' },
  { name: '@mehdi_x', score: '600 🪙' },
];

const DEMO_DONATIONS = [
  { name: 'Amine', score: '$50.00' },
  { name: 'Walid', score: '$25.00' },
  { name: 'Sofia', score: '$15.00' },
  { name: 'Rami', score: '$10.00' },
  { name: 'Nour', score: '$5.00' },
];

const DEMO_LIKERS = [
  { name: '@sara_live', score: '18.4K ❤️' },
  { name: '@yassine_16', score: '12.1K ❤️' },
  { name: '@amina_vip', score: '9.8K ❤️' },
  { name: '@karim_dz', score: '6.2K ❤️' },
  { name: '@omar_99', score: '4.5K ❤️' },
];

const DEMO_SHARERS = [
  { name: '@nina_live', score: '42 🔁' },
  { name: '@sam_pro', score: '29 🔁' },
  { name: '@lina_dz', score: '18 🔁' },
  { name: '@mehdi_x', score: '12 🔁' },
  { name: '@dz_king', score: '9 🔁' },
];

interface CategoryConfig {
  enabled: boolean;
  showScore: boolean;
  count: 3 | 5 | 10;
}

const ToggleSwitch: React.FC<{ checked: boolean; onChange: () => void }> = ({ checked, onChange }) => (
  <button
    type="button"
    onClick={onChange}
    className={`w-10 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
      checked ? 'bg-[#E50914]' : 'bg-[#23232A]'
    }`}
  >
    <motion.div
      layout
      className={`w-4 h-4 rounded-full bg-white ${checked ? 'ms-auto' : ''}`}
    />
  </button>
);

export const StatsPage: React.FC = () => {
  const { language, tiktokUsername, liveStats, realStats } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const cardRef = useRef<HTMLDivElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);

  const [selectedDesignId, setSelectedDesignId] = useState<string>('rose-royale');
  const [customBgUrl, setCustomBgUrl] = useState<string>('');
  const [thankMessage, setThankMessage] = useState('شكراً لدعمكم');
  // Demo data is OFF by default and always labelled SIMULATED when on;
  // the default card shows real session data or Not Available.
  const [demoMode, setDemoMode] = useState(false);

  const [supportersCfg, setSupportersCfg] = useState<CategoryConfig>({
    enabled: true,
    showScore: true,
    count: 3,
  });
  const [donationsCfg, setDonationsCfg] = useState<CategoryConfig>({
    enabled: false,
    showScore: true,
    count: 3,
  });
  const [likersCfg, setLikersCfg] = useState<CategoryConfig>({
    enabled: true,
    showScore: true,
    count: 3,
  });
  const [sharersCfg, setSharersCfg] = useState<CategoryConfig>({
    enabled: false,
    showScore: true,
    count: 3,
  });

  const [showTotalLikes, setShowTotalLikes] = useState(true);
  const [showTotalViewers, setShowTotalViewers] = useState(true);
  const [showNamePhoto, setShowNamePhoto] = useState(true);

  const activeDesign =
    STORY_DESIGNS.find((d) => d.id === selectedDesignId) ?? STORY_DESIGNS[0];

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2.5 });
      const link = document.createElement('a');
      link.download = `dzoverlay-story-${tiktokUsername || 'stream'}.png`;
      link.href = dataUrl;
      link.click();
      showToast(L('تم تحميل صورة الستوري', 'Story image downloaded', 'Image story téléchargée'), 'success');
    } catch {
      showToast(L('تعذّر تصدير الصورة', 'Could not export image', 'Export de l’image impossible'), 'error');
    }
  };

  const handleShareImage = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], 'dzoverlay-story.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'DZOverlay Live Story' });
      } else {
        handleDownloadPng();
      }
    } catch {
      handleDownloadPng();
    }
  };

  const handleCustomBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomBgUrl(String(reader.result || ''));
      setSelectedDesignId('custom');
    };
    reader.readAsDataURL(file);
  };

  const bgStyle: React.CSSProperties =
    selectedDesignId === 'custom' && customBgUrl
      ? {
          backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.45), rgba(0,0,0,0.75)), url(${customBgUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { background: activeDesign.background };

  const renderCategoryRow = (
    label: string,
    cfg: CategoryConfig,
    setCfg: React.Dispatch<React.SetStateAction<CategoryConfig>>
  ) => (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs">
      <div className="flex items-center gap-2">
        <ToggleSwitch
          checked={cfg.enabled}
          onChange={() => setCfg((c) => ({ ...c, enabled: !c.enabled }))}
        />
        <span className="text-zinc-200 font-semibold">{label}</span>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-lg bg-[#0c0c0f] border border-[#2a2a34] p-0.5">
          {([3, 5, 10] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => setCfg((c) => ({ ...c, count: cnt }))}
              className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                cfg.count === cnt ? 'bg-[#E50914] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {cnt}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.showScore}
            onChange={() => setCfg((c) => ({ ...c, showScore: !c.showScore }))}
            className="accent-[#E50914]"
          />
          <span>{L('النقاط', 'Score', 'Score')}</span>
        </label>
      </div>
    </div>
  );

  const naRow = [{ name: L('غير متاح', 'Not Available', 'Non disponible'), score: '—' }];
  const supporterRows = demoMode
    ? DEMO_SUPPORTERS
    : realStats && realStats.supporters.length
      ? realStats.supporters.map((e) => ({ name: e.user.username ? `@${e.user.username}` : e.user.displayName, score: `${e.giftValue.toLocaleString()} 🪙` }))
      : naRow;
  const donationRows = demoMode ? DEMO_DONATIONS : naRow;
  const likerRows = demoMode
    ? DEMO_LIKERS
    : realStats && realStats.likers.length
      ? realStats.likers.map((e) => ({ name: e.user.username ? `@${e.user.username}` : e.user.displayName, score: `${e.likeCount.toLocaleString()} ❤️` }))
      : naRow;
  const sharerRows = demoMode
    ? DEMO_SHARERS
    : realStats && realStats.sharers.length
      ? realStats.sharers.map((e) => ({ name: e.username ? `@${e.username}` : e.name, score: `${e.shares} 🔁` }))
      : naRow;

  return (
    <DashboardLayout title={t.nav.statistics} description={t.pageDescriptions.statistics}>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: iPhone Story Card Frame */}
        <div className="xl:col-span-5 flex flex-col items-center gap-4">
          <div className="p-2 rounded-[42px] bg-gradient-to-b from-zinc-700 via-zinc-900 to-zinc-800 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            <div
              ref={cardRef}
              style={bgStyle}
              className="w-[min(330px,calc(100vw-3rem))] min-h-[580px] rounded-[36px] p-5 flex flex-col justify-between relative overflow-hidden"
            >
              {demoMode && (
                <span className="absolute top-2 end-2 z-30 px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
              )}
              {/* Dynamic Island Notch */}
              <div className="w-24 h-5 rounded-full bg-black/95 mx-auto mb-2 z-20 border border-white/10" />

              {/* Top-left Decorative Ribbon with DZ Logo */}
              <div
                style={{ backgroundColor: activeDesign.ribbonBg }}
                className="absolute top-0 start-4 w-10 h-16 rounded-b-xl flex items-end justify-center pb-2 shadow-lg z-10 border-x border-b border-white/15"
              >
                <DZLogo variant="icon" className="w-7 h-5" />
              </div>

              {/* Artistic Decorative Overlay (Floral / Gold Sparkles / Stars / Cyber Grid) */}
              {selectedDesignId !== 'custom' && activeDesign.decor === 'floral' && (
                <>
                  <div className="pointer-events-none absolute -bottom-6 -start-6 text-7xl opacity-35 select-none">
                    🌹
                  </div>
                  <div className="pointer-events-none absolute -bottom-4 -end-4 text-7xl opacity-40 select-none">
                    🌸
                  </div>
                  <div className="pointer-events-none absolute top-10 end-3 text-3xl opacity-30 select-none">
                    ✨
                  </div>
                </>
              )}
              {selectedDesignId !== 'custom' && activeDesign.decor === 'stars' && (
                <div
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    backgroundImage:
                      'radial-gradient(white 1px, transparent 1px), radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
                    backgroundSize: '36px 36px',
                    backgroundPosition: '0 0, 18px 18px',
                  }}
                />
              )}
              {selectedDesignId !== 'custom' && activeDesign.decor === 'cyber' && (
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(34,211,238,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(236,72,153,0.4) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />
              )}

              {/* Header Stats + Avatar */}
              <div className="relative z-10 flex items-center justify-between pt-3">
                {showTotalLikes ? (
                  <div className="text-center min-w-[68px]">
                    <div className="text-[10px] text-zinc-300">{t.common.likes}</div>
                    <div className="text-sm font-black font-mono text-white">
                      {demoMode ? '24.8K' : liveStats.likes?.toLocaleString() ?? 'N/A'}
                    </div>
                  </div>
                ) : (
                  <div className="min-w-[68px]" />
                )}

                {showNamePhoto && (
                  <div className="flex flex-col items-center">
                    <div
                      className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] border-2 flex items-center justify-center text-white font-black text-lg"
                      style={{
                        borderColor: activeDesign.accent,
                        boxShadow: `0 0 26px ${activeDesign.accent}88`,
                      }}
                    >
                      DZ
                    </div>
                    <span className="text-xs font-extrabold text-white mt-1.5" dir="ltr">
                      {tiktokUsername ? `@${tiktokUsername}` : L('غير متاح', 'Not Available', 'Non disponible')}
                    </span>
                  </div>
                )}

                {showTotalViewers ? (
                  <div className="text-center min-w-[68px]">
                    <div className="text-[10px] text-zinc-300">{t.common.viewers}</div>
                    <div className="text-sm font-black font-mono text-white">
                      {demoMode ? '1,420' : liveStats.viewers?.toLocaleString() ?? 'N/A'}
                    </div>
                  </div>
                ) : (
                  <div className="min-w-[68px]" />
                )}
              </div>

              {/* Thank-You Headline */}
              <div className="relative z-10 text-center my-3">
                <Sparkles
                  className="w-4 h-4 mx-auto mb-1"
                  style={{ color: activeDesign.accent }}
                />
                <h2
                  className="text-xl font-black tracking-wide"
                  style={{
                    color: '#ffffff',
                    textShadow: `0 0 16px ${activeDesign.accent}aa`,
                  }}
                >
                  {thankMessage}
                </h2>
              </div>

              {/* Rankings Cards inside Story */}
              <div className="relative z-10 space-y-2.5 flex-1">
                {supportersCfg.enabled && (
                  <div className="rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#F5B700]">
                      <Crown className="w-3.5 h-3.5" />
                      <span>{L('أفضل', 'Top', 'Top')} {supportersCfg.count} {L('داعمين', 'supporters', 'soutiens')}</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      {supporterRows.slice(0, Math.min(supportersCfg.count, 5)).map((row, idx) => (
                        <div key={row.name} className="flex items-center justify-between text-zinc-100">
                          <span className="font-mono" dir="ltr">
                            {idx + 1}. {row.name}
                          </span>
                          {supportersCfg.showScore && (
                            <span className="font-mono font-bold text-[#F5B700]">{row.score}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {donationsCfg.enabled && (
                  <div className="rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#22C55E]">
                      <Gift className="w-3.5 h-3.5" />
                      <span>{L('أفضل', 'Top', 'Top')} {donationsCfg.count} Streamlabs</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      {donationRows.slice(0, Math.min(donationsCfg.count, 4)).map((row, idx) => (
                        <div key={row.name} className="flex items-center justify-between text-zinc-100">
                          <span>
                            {idx + 1}. {row.name}
                          </span>
                          {donationsCfg.showScore && (
                            <span className="font-mono font-bold text-[#22C55E]">{row.score}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {likersCfg.enabled && (
                  <div className="rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-400">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span>{L('أفضل', 'Top', 'Top')} {likersCfg.count} {L('معجبين', 'likers', 'J’aime')}</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      {likerRows.slice(0, Math.min(likersCfg.count, 4)).map((row, idx) => (
                        <div key={row.name} className="flex items-center justify-between text-zinc-100">
                          <span className="font-mono" dir="ltr">
                            {idx + 1}. {row.name}
                          </span>
                          {likersCfg.showScore && (
                            <span className="font-mono font-bold text-rose-300">{row.score}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {sharersCfg.enabled && (
                  <div className="rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-cyan-400">
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{L('أفضل', 'Top', 'Top')} {sharersCfg.count} {L('مشاركين', 'sharers', 'partages')}</span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      {sharerRows.slice(0, Math.min(sharersCfg.count, 4)).map((row, idx) => (
                        <div key={row.name} className="flex items-center justify-between text-zinc-100">
                          <span className="font-mono" dir="ltr">
                            {idx + 1}. {row.name}
                          </span>
                          {sharersCfg.showScore && (
                            <span className="font-mono font-bold text-cyan-300">{row.score}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Branding */}
              <div className="relative z-10 text-center pt-3">
                <span className="text-[11px] font-bold tracking-wider text-white/75">
                  DZOverlay
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons Under Phone */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleShareImage}
              className="p-2.5 rounded-xl bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-zinc-200"
              title={L('مشاركة الستوري', 'Share story', 'Partager la story')}
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
            >
              <Download className="w-4 h-4" />
              <span>{L('تحميل صورة الستوري', 'Download story image', 'Télécharger l’image story')}</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                demoMode
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                  : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{demoMode ? L('SIMULATED مفعّلة', 'SIMULATED on', 'SIMULATED activé') : L('بيانات SIMULATED', 'SIMULATED data', 'Données SIMULATED')}</span>
            </button>
          </div>
        </div>

        {/* Right: Thank-You Message Settings & Huge Luxury Background Gallery */}
        <div className="xl:col-span-7 relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-5">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              {L('بطاقة الشكر والخلفية', 'Thank-you card & background', 'Carte de remerciement et fond')}
            </h3>
            <span className="text-[11px] text-zinc-400">
              {STORY_DESIGNS.length + 1} {L('خلفية', 'backgrounds', 'fonds')}
            </span>
          </div>

          {/* Background Gallery */}
          <div>
            <div className="text-xs text-zinc-400 mb-2">
              {L('الخلفية', 'Background', 'Fond')}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {/* Custom Upload Tile */}
              <button
                type="button"
                onClick={() => customBgInputRef.current?.click()}
                className={`relative h-24 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 bg-[#18181E] transition-all ${
                  selectedDesignId === 'custom'
                    ? 'border-[#E50914] shadow-crimson-sm'
                    : 'border-[#2a2a34] hover:border-zinc-500'
                }`}
              >
                <Upload className="w-5 h-5 text-zinc-200" />
                <span className="text-[11px] font-bold text-zinc-200">{L('صورة مخصصة', 'Custom image', 'Image personnalisée')}</span>
              </button>
              <input
                ref={customBgInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomBg}
                className="hidden"
              />

              {/* 10 Luxury Designs */}
              {STORY_DESIGNS.map((design) => {
                const active = selectedDesignId === design.id;
                return (
                  <button
                    key={design.id}
                    type="button"
                    onClick={() => setSelectedDesignId(design.id)}
                    style={{ background: design.background }}
                    className={`relative h-24 rounded-xl border-2 p-2 flex flex-col justify-end text-start overflow-hidden transition-all ${
                      active
                        ? 'border-[#E50914] shadow-crimson-sm scale-[1.02]'
                        : 'border-[#2a2a34] hover:border-zinc-400'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-1.5 end-1.5 w-4 h-4 rounded-full bg-[#E50914] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    <span className="text-[10px] font-extrabold text-white drop-shadow bg-black/50 px-1.5 py-0.5 rounded w-fit max-w-full truncate">
                      {design.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Thank-You Message Input */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              {L('نص الشكر', 'Thank-you text', 'Texte de remerciement')}
            </label>
            <input
              type="text"
              value={thankMessage}
              onChange={(e) => setThankMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] text-sm text-white focus:outline-none focus:border-[#E50914]"
            />
          </div>

          {/* Ranking Category Toggles with 3/5/10 + Score */}
          <div className="space-y-2.5">
            {renderCategoryRow(L('أفضل الداعمين', 'Top supporters', 'Top soutiens'), supportersCfg, setSupportersCfg)}
            {renderCategoryRow(L('تبرعات Streamlabs', 'Streamlabs donations', 'Dons Streamlabs'), donationsCfg, setDonationsCfg)}
            {renderCategoryRow(L('أفضل المعجبين', 'Top likers', 'Top J’aime'), likersCfg, setLikersCfg)}
            {renderCategoryRow(L('أفضل المشاركين', 'Top sharers', 'Top partages'), sharersCfg, setSharersCfg)}
          </div>

          {/* Footer Stat Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#1F1F26] text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26]">
              <span className="flex items-center gap-1.5 text-zinc-200">
                <Heart className="w-3.5 h-3.5 text-[#E50914]" /> {L('إجمالي الإعجاب', 'Total likes', 'Total J’aime')}
              </span>
              <ToggleSwitch
                checked={showTotalLikes}
                onChange={() => setShowTotalLikes((v) => !v)}
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26]">
              <span className="flex items-center gap-1.5 text-zinc-200">
                <Eye className="w-3.5 h-3.5 text-[#E50914]" /> {L('إجمالي المشاهدين', 'Total viewers', 'Total spectateurs')}
              </span>
              <ToggleSwitch
                checked={showTotalViewers}
                onChange={() => setShowTotalViewers((v) => !v)}
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26]">
              <span className="text-zinc-200">{L('الاسم والصورة', 'Name & photo', 'Nom et photo')}</span>
              <ToggleSwitch
                checked={showNamePhoto}
                onChange={() => setShowNamePhoto((v) => !v)}
              />
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
