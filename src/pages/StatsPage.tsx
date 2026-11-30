import React, { useRef, useState } from 'react';
import { Download, Upload, Crown, Heart, Share2, Users, Sparkles } from 'lucide-react';
import { toPng } from 'html-to-image';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

type CardTheme = 'classic' | 'lavender' | 'mist' | 'custom';

export const StatsPage: React.FC = () => {
  const { language, tiktokUsername, liveStats } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const cardRef = useRef<HTMLDivElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);

  const [theme, setTheme] = useState<CardTheme>('classic');
  const [customBgUrl, setCustomBgUrl] = useState<string>('');
  const [thankMessage, setThankMessage] = useState('شكراً لدعمكم');
  const [topCount, setTopCount] = useState<3 | 5 | 10>(3);
  const [showSupporters, setShowSupporters] = useState(true);
  const [showLikers, setShowLikers] = useState(true);
  const [showSharers, setShowSharers] = useState(false);
  const [showTotalLikes, setShowTotalLikes] = useState(true);
  const [showTotalViewers, setShowTotalViewers] = useState(true);
  const [showNamePhoto, setShowNamePhoto] = useState(true);

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement('a');
      link.download = `dzoverlay-thankyou-${tiktokUsername || 'stream'}.png`;
      link.href = dataUrl;
      link.click();
      showToast('PNG downloaded!', 'success');
    } catch {
      showToast('Could not export PNG', 'error');
    }
  };

  const handleCustomBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomBgUrl(String(reader.result || ''));
      setTheme('custom');
    };
    reader.readAsDataURL(file);
  };

  const themeBackground =
    theme === 'custom' && customBgUrl
      ? { backgroundImage: `url(${customBgUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : theme === 'lavender'
      ? { background: 'radial-gradient(circle at top, #581c87 0%, #110918 65%, #070709 100%)' }
      : theme === 'mist'
      ? { background: 'radial-gradient(circle at top, #1e3a5f 0%, #09111a 65%, #070709 100%)' }
      : { background: 'radial-gradient(circle at top, #3b0a0e 0%, #110709 55%, #070709 100%)' };

  return (
    <DashboardLayout title={t.nav.statistics} description={t.pageDescriptions.statistics}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left: Phone Frame Thank-You Card Preview */}
        <div className="flex flex-col items-center gap-4">
          <div
            ref={cardRef}
            style={themeBackground}
            className="w-full max-w-[330px] min-h-[540px] rounded-[34px] border-4 border-[#1F1F26] p-5 flex flex-col justify-between shadow-2xl relative overflow-hidden"
          >
            {/* Top Stats Bar */}
            <div className="flex items-center justify-between text-xs text-zinc-200 z-10">
              {showTotalLikes ? (
                <div className="text-center">
                  <div className="text-[10px] text-zinc-400">{t.common.likes}</div>
                  <div className="font-bold font-mono">{liveStats.likes || 1250}</div>
                </div>
              ) : (
                <div />
              )}

              {showNamePhoto && (
                <div className="flex flex-col items-center">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] border-2 border-white/20 flex items-center justify-center text-white font-extrabold shadow-crimson">
                    DZ
                  </div>
                  <span className="text-xs font-bold text-white mt-1" dir="ltr">
                    {tiktokUsername ? `@${tiktokUsername}` : '@dz_creator'}
                  </span>
                </div>
              )}

              {showTotalViewers ? (
                <div className="text-center">
                  <div className="text-[10px] text-zinc-400">{t.common.viewers}</div>
                  <div className="font-bold font-mono">{liveStats.viewers || 340}</div>
                </div>
              ) : (
                <div />
              )}
            </div>

            {/* Thank-You Message */}
            <div className="text-center my-4 z-10">
              <Sparkles className="w-5 h-5 text-[#F5B700] mx-auto mb-1" />
              <h2 className="text-lg font-extrabold text-white">{thankMessage}</h2>
            </div>

            {/* Rankings inside Card */}
            <div className="space-y-2.5 text-xs z-10">
              {showSupporters && (
                <div className="rounded-xl bg-black/50 border border-white/10 p-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-[#F5B700] mb-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Top {topCount} Supporters</span>
                  </div>
                  <div className="text-zinc-300 font-mono text-[11px]">1. @dz_king • 2. @amina • 3. @sam</div>
                </div>
              )}
              {showLikers && (
                <div className="rounded-xl bg-black/50 border border-white/10 p-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-rose-400 mb-1">
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    <span>Top {topCount} Likers</span>
                  </div>
                  <div className="text-zinc-300 font-mono text-[11px]">1. @yassine • 2. @nina • 3. @alex</div>
                </div>
              )}
              {showSharers && (
                <div className="rounded-xl bg-black/50 border border-white/10 p-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-blue-400 mb-1">
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Top {topCount} Sharers</span>
                  </div>
                  <div className="text-zinc-300 font-mono text-[11px]">1. @karim • 2. @sara • 3. @omar</div>
                </div>
              )}
            </div>

            <div className="text-center text-[10px] text-zinc-500 pt-3 z-10">
              DZOverlay.live
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm"
          >
            <Download className="w-4 h-4" />
            <span>Download image (PNG)</span>
          </button>
        </div>

        {/* Right: Thank-You Message Settings */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">Thank-you message settings</h3>

          {/* Choose Design */}
          <div>
            <div className="text-xs text-zinc-400 mb-2">Choose design</div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={() => customBgInputRef.current?.click()}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1 ${
                  theme === 'custom' ? 'border-[#E50914] bg-[#E50914]/15' : 'border-[#1F1F26] bg-[#18181E]'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Custom</span>
              </button>
              <input
                ref={customBgInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomBg}
                className="hidden"
              />
              {(['mist', 'lavender', 'classic'] as CardTheme[]).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => setTheme(th)}
                  className={`p-3 rounded-xl border capitalize ${
                    theme === th
                      ? 'border-[#E50914] bg-[#E50914]/15 text-white font-bold'
                      : 'border-[#1F1F26] bg-[#18181E] text-zinc-300'
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>

          {/* Thank-you text */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Thank-you message</label>
            <input
              type="text"
              value={thankMessage}
              onChange={(e) => setThankMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-sm text-white"
            />
          </div>

          {/* Top 3 / 5 / 10 */}
          <div>
            <div className="text-xs text-zinc-400 mb-1.5">Score Top Count</div>
            <div className="flex gap-2">
              {([3, 5, 10] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setTopCount(cnt)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold border ${
                    topCount === cnt
                      ? 'bg-[#E50914] border-[#E50914] text-white'
                      : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Visibility Toggles */}
          <div className="space-y-2 text-xs pt-2 border-t border-[#1F1F26]">
            {[
              { label: 'Show top supporters', val: showSupporters, set: setShowSupporters },
              { label: 'Show top likers', val: showLikers, set: setShowLikers },
              { label: 'Show top sharers', val: showSharers, set: setShowSharers },
              { label: 'Show total likes', val: showTotalLikes, set: setShowTotalLikes },
              { label: 'Show total viewers', val: showTotalViewers, set: setShowTotalViewers },
              { label: 'Show name and photo', val: showNamePhoto, set: setShowNamePhoto },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-zinc-200">
                  <Users className="w-3.5 h-3.5 text-[#E50914]" />
                  {item.label}
                </span>
                <input
                  type="checkbox"
                  checked={item.val}
                  onChange={(e) => item.set(e.target.checked)}
                  className="accent-[#E50914]"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
