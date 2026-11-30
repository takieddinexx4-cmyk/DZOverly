import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { PlanId } from '../../config/pricing';

interface PlanGateProps {
  requiredPlan?: PlanId;
  featureName?: string;
  children: React.ReactNode;
}

const PLAN_ORDER: Record<PlanId, number> = {
  free: 0,
  monthly: 1,
  quarterly: 2,
  yearly: 3,
};

export const PlanGate: React.FC<PlanGateProps> = ({
  requiredPlan = 'monthly',
  featureName,
  children,
}) => {
  const { account, language } = useAppStore();
  const navigate = useNavigate();

  const hasAccess = PLAN_ORDER[account.plan] >= PLAN_ORDER[requiredPlan];

  if (hasAccess) {
    return <>{children}</>;
  }

  return (
    <div className="relative rounded-2xl border border-[#E50914]/40 bg-[#121216]/90 p-5 text-center space-y-3">
      <div className="w-10 h-10 rounded-full bg-[#E50914]/15 border border-[#E50914]/40 flex items-center justify-center mx-auto text-[#FF1E2D]">
        <Lock className="w-5 h-5" />
      </div>
      <div className="text-sm font-bold text-white">
        {featureName || (language === 'ar' ? 'ميزة متقدمة' : language === 'fr' ? 'Fonctionnalité Pro' : 'Pro Feature')}
      </div>
      <p className="text-xs text-zinc-400 max-w-sm mx-auto">
        {language === 'ar'
          ? 'هذه الميزة تتطلب الترقية من الخطة المجانية المحدودة. يمكنك تجربة الترقية فوراً من صفحة الحساب.'
          : language === 'fr'
          ? "Cette fonctionnalité nécessite une mise à niveau depuis l'offre gratuite."
          : 'This feature requires upgrading from the limited free trial. Upgrade anytime in Account.'}
      </p>
      <button
        type="button"
        onClick={() => navigate('/account')}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-xs font-bold text-white shadow-crimson-sm transition-colors"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>
          {language === 'ar' ? 'ترقية الباقة الآن' : language === 'fr' ? 'Mettre à niveau' : 'Upgrade Plan'}
        </span>
      </button>
    </div>
  );
};
