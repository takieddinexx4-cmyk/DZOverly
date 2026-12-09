import React, { useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Loader2, PlugZap, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useToast } from './ToastProvider';
import {
  copyObsUrl,
  missingUsernameWarning,
  obsLinkMissingUsername,
  openObsPreview,
  testObsUrl,
  validateObsUrl,
} from '../../utils/obsUrl';
import { checkBridgeHealth, connectionManager } from '../../connection/connectionManager';

/**
 * Shared OBS-link actions wherever a copy button exists:
 * copy · validate route/link · test (validate + bridge /health probe) ·
 * open standalone preview · check current connection. Every action
 * reports success/failure by toast; nothing silently pretends.
 */
export const ObsLinkActions: React.FC<{
  url: string;
  /** Hide the copy button when the host already renders its own. */
  hideCopy?: boolean;
  compact?: boolean;
}> = ({ url, hideCopy = false, compact = false }) => {
  const language = useAppStore((s) => s.language);
  const bridgeUrlSetting = useAppStore((s) => s.bridgeUrl);
  const { showToast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);

  const btn =
    'inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] text-[11px] font-semibold text-zinc-200 disabled:opacity-50 transition-colors';

  const handleCopy = async () => {
    setBusy('copy');
    const r = await copyObsUrl(url);
    setBusy(null);
    if (!r.ok) {
      showToast(L(`تعذّر النسخ (${r.error ?? ''})`, `Copy failed (${r.error ?? ''})`, `Copie impossible (${r.error ?? ''})`), 'error');
    } else if (obsLinkMissingUsername(url)) {
      showToast(missingUsernameWarning(language), 'error');
    } else {
      showToast(L('تم نسخ رابط OBS', 'OBS link copied', 'Lien OBS copié'), 'success');
    }
  };

  const handleValidate = () => {
    const v = validateObsUrl(url, { language });
    if (!v.ok) {
      showToast(L(`رابط غير صالح: ${v.errors.join(' ')}`, `Invalid link: ${v.errors.join(' ')}`, `Lien invalide : ${v.errors.join(' ')}`), 'error');
    } else if (v.warnings.length) {
      showToast(L(`الرابط صالح مع تنبيه: ${v.warnings[0]}`, `Link valid with warning: ${v.warnings[0]}`, `Lien valide avec avertissement : ${v.warnings[0]}`), 'error');
    } else {
      showToast(L('الرابط والمسار صالحان', 'Link and route are valid', 'Lien et route valides'), 'success');
    }
  };

  const handleTest = async () => {
    setBusy('test');
    const r = await testObsUrl(url, 3500, language);
    setBusy(null);
    if (!r.ok) {
      showToast(L(`اختبار الرابط فشل: ${r.errors.join(' ')}`, `Link test failed: ${r.errors.join(' ')}`, `Test du lien échoué : ${r.errors.join(' ')}`), 'error');
    } else if (r.bridgeChecked && !r.bridgeOk) {
      showToast(L(`الرابط صالح لكن الجسر لا يستجيب: ${r.bridgeDetail}`, `Link valid but bridge unreachable: ${r.bridgeDetail}`, `Lien valide mais pont injoignable : ${r.bridgeDetail}`), 'error');
    } else if (r.bridgeChecked) {
      showToast(L(`الرابط صالح والجسر يستجيب (${r.bridgeDetail}) — هذا لا يعني أن TikTok متصل`, `Link valid and bridge responds (${r.bridgeDetail}) — this does not mean TikTok is connected`, `Lien valide et pont joignable (${r.bridgeDetail}) — TikTok n'est pas forcément connecté`), 'success');
    } else {
      showToast(L('الرابط صالح؛ لا يوجد bridge= في الرابط لفحصه', 'Link valid; no bridge= in link to probe', 'Lien valide ; aucun bridge= à tester'), 'error');
    }
  };

  const handleOpen = () => {
    const v = validateObsUrl(url, { requireUsername: false, language });
    if (!v.ok) {
      showToast(L(`لا يمكن فتح معاينة: ${v.errors.join(' ')}`, `Cannot open preview: ${v.errors.join(' ')}`, `Aperçu impossible : ${v.errors.join(' ')}`), 'error');
      return;
    }
    if (!openObsPreview(url)) {
      showToast(L('حظر المتصفح النافذة المنبثقة', 'Popup blocked by the browser', 'Fenêtre bloquée par le navigateur'), 'error');
    }
  };

  const handleCheckConnection = async () => {
    setBusy('conn');
    const snap = connectionManager.getSnapshot();
    const target = validateObsUrl(url).parsed?.bridgeUrl ?? (bridgeUrlSetting || null);
    if (snap.state === 'TIKTOK_CONNECTED') {
      setBusy(null);
      showToast(L(`TikTok متصل (@${snap.username}) — آخر حدث: ${snap.lastEventType ?? 'لا شيء بعد'}`, `TikTok connected (@${snap.username}) — last event: ${snap.lastEventType ?? 'none yet'}`, `TikTok connecté (@${snap.username}) — dernier événement : ${snap.lastEventType ?? 'aucun'}`), 'success');
      return;
    }
    if (!target) {
      setBusy(null);
      showToast(
        L(`الحالة: ${snap.state}. لا جسر مضبوط: localhost يعني جهازك أنت. اضبط عنوان جسر مستضاف HTTPS في الإعدادات، أو شغّل الجسر المحلي واضغط اتصال.`, `State: ${snap.state}. No bridge explicitly configured — set it in settings or press Connect.`, `État : ${snap.state}. Aucun pont configuré : localhost désigne votre appareil. Définissez l'adresse HTTPS d'un pont hébergé, ou démarrez le pont local et cliquez Connecter.`),
        'error',
      );
      return;
    }
    const health = await checkBridgeHealth(target);
    setBusy(null);
    showToast(
      health.ok
        ? L(`الحالة: ${snap.state} — الجسر يستجيب (${target}) لكن TikTok غير مؤكد الاتصال`, `State: ${snap.state} — bridge responds (${target}) but TikTok is not confirmed connected`, `État : ${snap.state} — pont joignable (${target}) mais TikTok non confirmé`)
        : L(`الحالة: ${snap.state} — الجسر لا يستجيب عند ${target}`, `State: ${snap.state} — bridge unreachable at ${target}`, `État : ${snap.state} — pont injoignable à ${target}`),
      health.ok ? 'success' : 'error',
    );
  };

  const icon = (name: string, node: React.ReactNode) =>
    busy === name ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : node;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {!hideCopy && (
        <button type="button" className={btn} disabled={busy !== null} onClick={handleCopy} title={L('نسخ رابط OBS', 'Copy OBS link', 'Copier le lien OBS')}>
          {icon('copy', <Copy className="w-3.5 h-3.5" />)}
          {!compact && <span>OBS</span>}
        </button>
      )}
      <button type="button" className={btn} disabled={busy !== null} onClick={handleValidate} title={L('التحقق من الرابط والمسار', 'Validate link & route', 'Valider le lien et la route')} aria-label={L('التحقق من الرابط', 'Validate link', 'Valider le lien')}>
        <ShieldCheck className="w-3.5 h-3.5" />
        {!compact && <span>{L('تحقق', 'Validate', 'Valider')}</span>}
      </button>
      <button type="button" className={btn} disabled={busy !== null} onClick={handleTest} title={L('اختبار الرابط والجسر', 'Test link & bridge', 'Tester le lien et le pont')} aria-label={L('اختبار الرابط', 'Test link', 'Tester le lien')}>
        {icon('test', <CheckCircle2 className="w-3.5 h-3.5" />)}
        {!compact && <span>{L('اختبار', 'Test', 'Tester')}</span>}
      </button>
      <button type="button" className={btn} disabled={busy !== null} onClick={handleOpen} title={L('فتح معاينة مستقلة', 'Open standalone preview', "Ouvrir l'aperçu autonome")} aria-label={L('فتح المعاينة', 'Open preview', "Ouvrir l'aperçu")}>
        <ExternalLink className="w-3.5 h-3.5" />
        {!compact && <span>{L('معاينة', 'Preview', 'Aperçu')}</span>}
      </button>
      <button type="button" className={btn} disabled={busy !== null} onClick={handleCheckConnection} title={L('فحص الاتصال', 'Check connection', 'Vérifier la connexion')} aria-label={L('فحص الاتصال', 'Check connection', 'Vérifier la connexion')}>
        {icon('conn', <PlugZap className="w-3.5 h-3.5" />)}
        {!compact && <span>{L('الاتصال', 'Connection', 'Connexion')}</span>}
      </button>
    </span>
  );
};
