import React, { useState } from 'react';
import { Gift, Link2, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';

export const StreamlabsPage: React.FC = () => {
  const { language } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();

  const [socketToken, setSocketToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [mergeDonations, setMergeDonations] = useState(true);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketToken.trim()) {
      showToast(L('أدخل رمز Streamlabs', 'Enter your Streamlabs token', 'Saisissez le jeton Streamlabs'), 'error');
      return;
    }
    setConnected(true);
    showToast(L('حُفظ الرمز في هذه الصفحة', 'Token saved on this page', 'Jeton enregistré sur cette page'), 'success');
  };

  return (
    <DashboardLayout title={t.nav.streamlabs} description={t.pageDescriptions.streamlabs}>
      <div className="max-w-2xl mx-auto relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-6 space-y-5">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-[#E50914]" />
            <h2 className="text-base font-bold text-white">{L('ربط Streamlabs', 'Streamlabs connection', 'Connexion Streamlabs')}</h2>
          </div>
          {connected && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22C55E]/20 text-[#22C55E] text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {L('محفوظ', 'Saved', 'Enregistré')}
            </span>
          )}
        </div>

        <form onSubmit={handleConnect} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-300 mb-1.5">{L('رمز Socket API', 'Socket API token', 'Jeton Socket API')}</label>
            <input
              type="password"
              dir="ltr"
              value={socketToken}
              onChange={(e) => setSocketToken(e.target.value)}
              placeholder={L('الصق الرمز هنا', 'Paste token here', 'Collez le jeton ici')}
              className="w-full px-3 py-2.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white font-mono"
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26]">
            <span className="text-zinc-200 min-w-0">{L('دمج تبرعات Streamlabs في الداعمين والإحصائيات', 'Merge Streamlabs donations into supporters & stats', 'Fusionner les dons Streamlabs aux soutiens et statistiques')}</span>
            <button
              type="button"
              onClick={() => setMergeDonations(!mergeDonations)}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                mergeDonations ? 'bg-[#E50914]' : 'bg-[#23232A]'
              }`}
            >
              <motion.div
                layout
                className={`w-5 h-5 rounded-full bg-white ${mergeDonations ? 'ms-auto' : ''}`}
              />
            </button>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold shadow-crimson-sm"
          >
            <Link2 className="w-4 h-4" />
            <span>{connected ? L('تحديث الرمز', 'Update token', 'Mettre à jour le jeton') : L('حفظ الرمز', 'Save token', 'Enregistrer le jeton')}</span>
          </button>
          <p className="text-[11px] leading-relaxed text-zinc-500">{L('الحفظ هنا لا يؤكد اتصالًا حيًا بـ Streamlabs.', 'Saving here does not confirm a live Streamlabs connection.', 'Cet enregistrement ne confirme pas une connexion Streamlabs en direct.')}</p>
        </form>
      </div>
    </DashboardLayout>
  );
};
