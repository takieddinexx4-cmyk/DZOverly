import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Download,
  Activity,
  Terminal,
  Sparkles,
  ShieldCheck,
  Copy,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { PlanGate } from '../components/ui/PlanGate';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { PRICING_PLANS, PlanId } from '../config/pricing';
import { useToast } from '../components/ui/ToastProvider';

interface ActivityRow {
  id: string;
  user: string;
  action: string;
  time: string;
}

const SAMPLE_ACTORS = ['@dz_gamer', '@amina_live', '@yassine_tv', '@nina_stream', '@karim_dz', '@sara_vlog'];

export const AccountPage: React.FC = () => {
  const { language, account, setPlan, tiktokUsername } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const [activeStreamers, setActiveStreamers] = useState(1428);
  const [eventsPerMin, setEventsPerMin] = useState(3842);
  const [activityFeed, setActivityFeed] = useState<ActivityRow[]>([
    { id: '1', user: '@dz_gamer', action: 'Coin Jar +500', time: '2s' },
    { id: '2', user: '@amina_live', action: 'Follow Overlay', time: '5s' },
    { id: '3', user: '@yassine_tv', action: 'Link Scene OBS', time: '9s' },
    { id: '4', user: '@nina_stream', action: 'TTS Arabic Voice', time: '14s' },
  ]);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStreamers((n) => n + (Math.random() > 0.45 ? 1 : -1));
      setEventsPerMin((n) => Math.max(2500, n + Math.floor(Math.random() * 41) - 18));
      const actor = SAMPLE_ACTORS[Math.floor(Math.random() * SAMPLE_ACTORS.length)];
      const actions = ['Like Overlay ×50', 'Heart Me Goal', 'Fireworks Trigger', 'Follow Alert', 'TTS Comment'];
      const act = actions[Math.floor(Math.random() * actions.length)];
      setActivityFeed((prev) => [
        { id: `${Date.now()}`, user: actor, action: act, time: '1s' },
        ...prev.slice(0, 4).map((r, idx) => ({ ...r, time: `${(idx + 2) * 3}s` })),
      ]);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const handleSelectPlan = (planId: PlanId) => {
    setPlan(planId);
    showToast(
      language === 'ar'
        ? `تم تفعيل ${t.plans[planId].name} بنجاح`
        : language === 'fr'
        ? `${t.plans[planId].name} activé`
        : `${t.plans[planId].name} activated`,
      'success'
    );
  };

  const handleCopyBridgeCmd = async () => {
    const cmd = 'cd local-bridge && npm install && node index.js';
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // ignore
    }
    showToast(t.common.copied, 'success');
  };

  return (
    <DashboardLayout title={t.nav.account} description={t.pageDescriptions.account}>
      {/* Account Summary Banner */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] flex items-center justify-center text-white text-xl font-extrabold shadow-crimson">
              DZ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">{account.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 text-[#FF1E2D] text-[11px] font-bold">
                  {t.plans[account.plan].name}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1" dir="ltr">
                UID: <span className="font-mono text-zinc-300">{account.uid}</span>
                {tiktokUsername ? ` • @${tiktokUsername}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-300 bg-[#18181E] border border-[#1F1F26] px-3 py-2 rounded-xl">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
            <span>
              {language === 'ar'
                ? 'حفظ محلي تلقائي + بدون كلمة مرور تيك توك'
                : language === 'fr'
                ? 'Sauvegarde locale auto + sans mot de passe TikTok'
                : 'Auto local save + no TikTok password required'}
            </span>
          </div>
        </div>
      </div>

      {/* Pricing Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {PRICING_PLANS.map((plan) => {
          const isCurrent = account.plan === plan.id;
          const info = t.plans[plan.id];
          return (
            <div
              key={plan.id}
              className={`relative rounded-2xl bg-[#121216] border p-5 flex flex-col justify-between transition-all ${
                isCurrent
                  ? 'border-[#E50914] shadow-crimson-sm'
                  : 'border-[#1F1F26] hover:border-[#E50914]/40'
              }`}
            >
              <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#18181E] border border-[#2a2a34] text-zinc-200">
                    {info.badge}
                  </span>
                  {(plan.popular || plan.bestValue) && (
                    <Crown className="w-4 h-4 text-[#F5B700]" />
                  )}
                </div>

                <h3 className="text-base font-bold text-white">{info.name}</h3>
                <div className="mt-2 flex items-baseline gap-1.5" dir="ltr">
                  <span className="text-2xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-xs text-zinc-400">/ {info.period}</span>
                </div>
                <p className="text-xs text-zinc-400 mt-3 leading-relaxed">{info.desc}</p>

                <ul className="mt-4 space-y-2 text-xs text-zinc-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>{plan.ttsCredits.toLocaleString()} TTS</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>
                      {plan.maxScreens} OBS {language === 'ar' ? 'شاشات' : 'Screens'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>
                      {plan.allThemes
                        ? language === 'ar'
                          ? 'جميع الثيمات'
                          : 'All Themes'
                        : language === 'ar'
                        ? 'الثيمات الأساسية'
                        : 'Core Themes'}
                    </span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                className={`mt-5 w-full py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isCurrent
                    ? 'bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E]'
                    : 'bg-[#E50914] hover:bg-[#FF1E2D] text-white shadow-crimson-sm'
                }`}
              >
                {isCurrent
                  ? language === 'ar'
                    ? 'الباقة الحالية'
                    : language === 'fr'
                    ? 'Offre Actuelle'
                    : 'Current Plan'
                  : language === 'ar'
                  ? 'تفعيل الباقة'
                  : language === 'fr'
                  ? 'Activer'
                  : 'Activate Plan'}
              </button>
            </div>
          );
        })}
      </div>

      {/* PlanGate Demo + Live Platform Activity + Windows Local Bridge */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live Platform Activity */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#E50914]" />
              <h3 className="text-sm font-bold text-white">
                {language === 'ar'
                  ? 'نشاط المنصة في الوقت الحالي'
                  : language === 'fr'
                  ? 'Activité en temps réel'
                  : 'Live Platform Activity'}
              </h3>
            </div>
            <span className="flex items-center gap-1.5 text-[11px] text-[#22C55E] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
              LIVE
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#18181E] border border-[#1F1F26] p-3">
              <div className="text-[11px] text-zinc-400">
                {language === 'ar' ? 'البثوث النشطة الآن' : 'Active Streams'}
              </div>
              <div className="text-xl font-extrabold text-white mt-0.5 font-mono">
                {activeStreamers.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-[#18181E] border border-[#1F1F26] p-3">
              <div className="text-[11px] text-zinc-400">
                {language === 'ar' ? 'تفاعلات / دقيقة' : 'Events / min'}
              </div>
              <div className="text-xl font-extrabold text-[#F5B700] mt-0.5 font-mono">
                {eventsPerMin.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#070709] border border-[#1F1F26] divide-y divide-[#1F1F26]">
            {activityFeed.map((row) => (
              <div key={row.id} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="font-mono text-zinc-200" dir="ltr">
                  {row.user}
                </span>
                <span className="text-zinc-400">{row.action}</span>
                <span className="text-[11px] text-[#22C55E] font-mono">{row.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Local Bridge Card + PlanGate Preview */}
        <div className="space-y-4">
          <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-3">
            <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#E50914]" />
                <h3 className="text-sm font-bold text-white">
                  {language === 'ar'
                    ? 'الجسر المحلي لـ Windows (Local Bridge)'
                    : language === 'fr'
                    ? 'Pont Local Windows (Local Bridge)'
                    : 'Windows Local Bridge'}
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E] text-[10px] font-bold">
                Node.js • Port 4000
              </span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {language === 'ar'
                ? 'لربط البث الحقيقي على تيك توك بـ OBS عبر @username فقط بدون كلمة مرور، شغّل مجلد local-bridge المرفق في المستودع بنقرة واحدة عبر start-windows.bat.'
                : 'Connect live TikTok events to OBS using only your @username via the included local-bridge folder (start-windows.bat).'}
            </p>
            <div className="flex items-center gap-2">
              <code
                dir="ltr"
                className="flex-1 px-3 py-2 rounded-lg bg-[#070709] border border-[#1F1F26] text-[11px] font-mono text-zinc-300 truncate"
              >
                cd local-bridge && npm install && node index.js
              </code>
              <button
                type="button"
                onClick={handleCopyBridgeCmd}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] text-xs font-semibold text-white"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t.common.copy}</span>
              </button>
            </div>
          </div>

          <PlanGate
            requiredPlan="monthly"
            featureName={
              language === 'ar'
                ? 'ميزة متقدمة: شاشات OBS المتعددة (Screen 2 - 5)'
                : 'Pro Feature: Multi-Screen OBS (Screen 2 - 5)'
            }
          >
            <div className="rounded-2xl border border-[#22C55E]/40 bg-[#121216] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-[#22C55E]" />
                <div>
                  <div className="text-sm font-bold text-white">
                    {language === 'ar' ? 'جميع الميزات الاحترافية مفعّلة!' : 'All Pro Features Unlocked!'}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {language === 'ar' ? '5 شاشات OBS + جميع الثيمات + TTS موسّع' : '5 OBS Screens + All Themes + Extended TTS'}
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#22C55E]" />
            </div>
          </PlanGate>
        </div>
      </div>
    </DashboardLayout>
  );
};
