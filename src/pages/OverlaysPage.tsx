import React from 'react';
import { Link } from 'react-router-dom';
import { Library } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';

/**
 * Widgets landing page. The ready DZ widgets live in the Widget Library;
 * legacy OBS routes (/#/widgets/:type) keep working in the background so
 * existing stream setups do not break.
 */
export const OverlaysPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const t = translations[language];
  const ar = language === 'ar';
  const fr = language === 'fr';

  return (
    <DashboardLayout title={t.nav.overlays} description={t.pageDescriptions.overlays}>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-5 sm:p-6 space-y-4">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-white">{t.nav.widgetLibrary}</h2>
        </div>
        <Link
          to="/widget-library"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-white text-xs font-bold shadow-crimson-sm"
        >
          <Library className="w-4 h-4" />
          <span>{ar ? 'فتح المكتبة' : fr ? 'Ouvrir la bibliothèque' : 'Open the library'}</span>
        </Link>
      </div>
    </DashboardLayout>
  );
};
