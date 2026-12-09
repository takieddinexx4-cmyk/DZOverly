import React, { useState } from 'react';
import {
  Check,
  Download,
  Terminal,
  ShieldCheck,
  Copy,
  Cloud,
  RefreshCw,
  LogIn,
  LogOut,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { PRICING_PLANS, PlanId } from '../config/pricing';
import { useToast } from '../components/ui/ToastProvider';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { DEFAULT_GOOGLE_CLIENT_ID } from '../config/google';
import { ConnectionPanel } from '../components/connection/ConnectionPanel';

export const AccountPage: React.FC = () => {
  const { language, account, setPlan, tiktokUsername, googleClientId, setGoogleClientId, googleAccessToken, cloudSyncStatus, lastCloudSyncAt } = useAppStore();
  const { signInWithGoogle, signOutGoogle, syncToCloud, restoreFromCloud } = useGoogleAuth();
  const [clientIdDraft, setClientIdDraft] = useState(googleClientId);
  const t = translations[language];
  const { showToast } = useToast();

  const handleSelectPlan = (planId: PlanId) => {
    setPlan(planId);
    showToast(
      language === 'ar'
        ? `فُعّلت ${t.plans[planId].name}`
        : language === 'fr'
        ? `${t.plans[planId].name} activé`
        : `${t.plans[planId].name} activated`,
      'success'
    );
  };

  const handleCopyBridgeCmd = async () => {
    const cmd = 'cd local-bridge && npm install && node index.js';
    let ok = false;
    try {
      await navigator.clipboard.writeText(cmd);
      ok = true;
    } catch {
      ok = false;
    }
    showToast(
      ok
        ? language === 'ar' ? 'تم نسخ الأمر' : language === 'fr' ? 'Commande copiée' : 'Command copied'
        : language === 'ar' ? 'تعذّر النسخ' : language === 'fr' ? 'Copie impossible' : 'Copy failed',
      ok ? 'success' : 'error',
    );
  };

  return (
    <DashboardLayout title={t.nav.account} description={t.pageDescriptions.account}>
      {/* Account Summary Banner */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FF2A3B] to-[#8F040C] flex items-center justify-center text-white text-xl font-extrabold shadow-crimson">
              DZ
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-white break-words">{account.name}</h2>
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
                ? 'الإعدادات محفوظة محليًا'
                : language === 'fr'
                ? 'Paramètres enregistrés localement, sans mot de passe TikTok'
                : 'Settings saved locally, no TikTok password'}
            </span>
          </div>
        </div>
      </div>

      {/* Google Account & Cloud Sync Card */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-4">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#E50914]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                {language === 'ar' ? 'حساب Google والمزامنة' : language === 'fr' ? 'Compte Google et synchronisation' : 'Google account and sync'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {language === 'ar'
                  ? 'حفظ الإعدادات في Google Drive.'
                  : language === 'fr'
                    ? 'Enregistrer les paramètres dans Google Drive.'
                    : 'Save settings to Google Drive.'}
              </p>
            </div>
          </div>

          {account.isGoogleAuth && (
            <span className="px-2.5 py-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-[11px] font-bold">
              {cloudSyncStatus === 'syncing'
                ? language === 'ar' ? 'جاري المزامنة…' : language === 'fr' ? 'Synchronisation…' : 'Syncing…'
                : lastCloudSyncAt
                ? `${language === 'ar' ? 'آخر مزامنة:' : language === 'fr' ? 'Dernière synchro :' : 'Last sync:'} ${new Date(lastCloudSyncAt).toLocaleTimeString()}`
                : language === 'ar' ? 'متصل بـ Google' : language === 'fr' ? 'Connecté à Google' : 'Connected to Google'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!DEFAULT_GOOGLE_CLIENT_ID && (
            <>
              <input
                type="text"
                dir="ltr"
                value={clientIdDraft}
                onChange={(e) => setClientIdDraft(e.target.value)}
                placeholder="Google OAuth Client ID"
                className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] font-mono text-zinc-200 focus:outline-none focus:border-[#E50914]"
              />
              <button
                type="button"
                onClick={() => {
                  setGoogleClientId(clientIdDraft);
                  showToast(t.common.saved, 'success');
                }}
                className="px-4 py-2 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] text-white font-semibold"
              >
                {t.common.save}
              </button>
            </>
          )}

          {!account.isGoogleAuth ? (
            <button
              type="button"
              onClick={() => {
                if (clientIdDraft.trim() !== googleClientId) {
                  setGoogleClientId(clientIdDraft);
                }
                signInWithGoogle();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold shadow-crimson-sm"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.common.signInGoogle}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!googleAccessToken) {
                    signInWithGoogle();
                    return;
                  }
                  const ok = await syncToCloud();
                  showToast(ok ? t.common.saved : language === 'ar' ? 'تعذّرت المزامنة' : language === 'fr' ? 'Échec de la synchronisation' : 'Sync failed', ok ? 'success' : 'error');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#22C55E]/20 border border-[#22C55E]/40 text-[#22C55E] font-bold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'مزامنة الآن' : language === 'fr' ? 'Synchroniser' : 'Sync now'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!googleAccessToken) {
                    signInWithGoogle();
                    return;
                  }
                  const ok = await restoreFromCloud();
                  showToast(ok ? t.common.backupImported : language === 'ar' ? 'لا نسخة سحابية بعد' : language === 'fr' ? 'Aucune sauvegarde cloud' : 'No cloud backup yet', ok ? 'success' : 'error');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-200 font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'استرجاع' : language === 'fr' ? 'Restaurer' : 'Restore'}</span>
              </button>
              <button
                type="button"
                onClick={signOutGoogle}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#23232A] text-[#EF4444] font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.common.signOut}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Plans */}
      <h2 className="text-sm font-bold text-white pt-1">
        {language === 'ar' ? 'الباقات' : language === 'fr' ? 'Offres' : 'Plans'}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {PRICING_PLANS.map((plan) => {
          const isCurrent = account.plan === plan.id;
          const info = t.plans[plan.id];
          return (
            <div
              key={plan.id}
              className={`relative rounded-2xl bg-[#121216] border p-5 flex flex-col justify-between overflow-hidden transition-all ${
                isCurrent
                  ? 'border-[#E50914] shadow-crimson-sm'
                  : 'border-[#1F1F26] hover:border-[#E50914]/40'
              }`}
            >
              <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
              <div>

                <h3 className="text-base font-bold text-white">{info.name}</h3>
                <div className="mt-2 flex items-baseline gap-1.5" dir="ltr">
                  <span className="text-2xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-xs text-zinc-400">/ {info.period}</span>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-zinc-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>{language === 'ar' ? 'رصيد القارئ الصوتي' : language === 'fr' ? 'Crédit synthèse vocale' : 'Text-to-speech credit'}: {plan.ttsCredits.toLocaleString()}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>
                      {language === 'ar' ? 'شاشات OBS' : language === 'fr' ? 'Écrans OBS' : 'OBS screens'}: {plan.maxScreens}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                    <span>
                      {plan.allThemes
                        ? language === 'ar' ? 'كل الثيمات' : language === 'fr' ? 'Tous les thèmes' : 'All themes'
                        : language === 'ar' ? 'الثيمات الأساسية' : language === 'fr' ? 'Thèmes essentiels' : 'Core themes'}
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
                  ? language === 'ar' ? 'الباقة الحالية' : language === 'fr' ? 'Offre actuelle' : 'Current plan'
                  : language === 'ar' ? 'تفعيل' : language === 'fr' ? 'Activer' : 'Activate'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bridge */}
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#E50914]" />
            <h3 className="text-sm font-bold text-white">
              {language === 'ar' ? 'الجسر' : language === 'fr' ? 'Le pont' : 'Bridge'}
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#18181E] border border-[#2a2a34] text-zinc-300 text-[10px] font-bold shrink-0">
            {language === 'ar' ? 'المنفذ 4000' : language === 'fr' ? 'Port 4000' : 'Port 4000'}
          </span>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          {language === 'ar'
            ? 'يربط أحداث TikTok بالودجتات. التشغيل:'
            : language === 'fr'
              ? "Relie les événements TikTok aux widgets. Démarrage :"
              : 'Connects TikTok events to the widgets. Run:'}
        </p>
        <div className="flex items-center gap-2">
          <code
            dir="ltr"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070709] border border-[#1F1F26] text-[11px] font-mono text-zinc-300 truncate"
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
        <ConnectionPanel />
      </div>
    </DashboardLayout>
  );
};
