import React, { useEffect, useState } from 'react';
import { Loader2, Plug, RefreshCw, Unplug } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useToast } from '../ui/ToastProvider';
import { connectionManager } from '../../connection/connectionManager';
import {
  cleanUsername,
  isBusyState,
  localizeConnectionDetail,
  mixedContentWarning,
  normalizeBridgeUrl,
  validateUsername,
} from '../../connection/connectionCore';

/**
 * Separated connection states: site / bridge / socket / TikTok / events /
 * widgets, with last connection, last event, duration, counters, errors,
 * the configurable bridge URL, and real Connect/Disconnect/Reconnect.
 */
export const ConnectionPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { language, tiktokUsername, setTiktokUsername, bridgeUrl, setBridgeUrl, connection } = useAppStore();
  const { showToast } = useToast();
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const [usernameInput, setUsernameInput] = useState(tiktokUsername);
  const [bridgeInput, setBridgeInput] = useState(bridgeUrl);
  const [busy, setBusy] = useState<string | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => { if (tiktokUsername && !usernameInput) setUsernameInput(tiktokUsername); }, [tiktokUsername]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setBridgeInput(bridgeUrl); }, [bridgeUrl]);
  useEffect(() => {
    if (!connection.connectedAt) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [connection.connectedAt]);

  const busyState = isBusyState(connection.state);
  const connected = connection.state === 'TIKTOK_CONNECTED';
  // Mixed-content warning only for an explicitly entered/saved bridge —
  // never for the implicit localhost default on a public origin.
  const explicitBridgeInput = normalizeBridgeUrl(bridgeInput);
  const mixed = explicitBridgeInput
    ? mixedContentWarning(
        typeof window !== 'undefined' ? window.location.protocol : null,
        explicitBridgeInput,
        language,
      )
    : null;
  const localizedDetail = localizeConnectionDetail(connection, language);

  const reportResult = (verb: string) => {
    const s = connectionManager.getSnapshot();
    if (s.state === 'TIKTOK_CONNECTED') {
      showToast(L(`متصل بـ TikTok (@${s.username})`, `Connected to TikTok (@${s.username})`, `Connecté à TikTok (@${s.username})`), 'success');
    } else if (verb === 'disconnect') {
      showToast(L('قُطع الاتصال', 'Disconnected', 'Déconnecté'), 'success');
    } else if (isBusyState(s.state)) {
      showToast(L(`جارٍ الاتصال… الحالة: ${s.state} (لم يُؤكَّد TikTok بعد)`, `Connecting… state: ${s.state} (TikTok not confirmed yet)`, `Connexion… état : ${s.state} (TikTok non confirmé)`), 'success');
    } else {
      const detail = localizeConnectionDetail(s, language);
      showToast(L(`الحالة: ${s.state}${detail ? ` — ${detail}` : ''}`, `State: ${s.state}${detail ? ` — ${detail}` : ''}`, `État : ${s.state}${detail ? ` — ${detail}` : ''}`), 'error');
    }
  };

  const handleConnect = async () => {
    const check = validateUsername(usernameInput);
    if (!check.ok) {
      showToast(L('أدخل اسم مستخدم TikTok صالحًا أولًا', 'Enter a valid TikTok username first', "Entrez d'abord un nom TikTok valide"), 'error');
      return;
    }
    if (busyState || connected) {
      showToast(L('الاتصال جارٍ أو قائم بالفعل', 'Already connecting or connected', 'Connexion déjà en cours ou établie'), 'error');
      return;
    }
    setBusy('connect');
    setTiktokUsername(check.username);
    const explicit = normalizeBridgeUrl(bridgeInput);
    if (bridgeInput.trim() && !explicit) {
      setBusy(null);
      showToast(L('عنوان الجسر غير صالح (يجب أن يبدأ بـ http:// أو https://)', 'Invalid bridge URL (must start with http:// or https://)', 'URL du pont invalide (http:// ou https://)'), 'error');
      return;
    }
    if (explicit) setBridgeUrl(explicit);
    await connectionManager.connect(check.username, {
      bridgeUrl: explicit,
      bridgeSource: 'settings',
      userInitiated: true,
      autoRetry: false,
    });
    setBusy(null);
    reportResult('connect');
  };

  const handleDisconnect = async () => {
    setBusy('disconnect');
    await connectionManager.disconnect({ notifyBridge: true });
    setBusy(null);
    reportResult('disconnect');
  };

  const handleReconnect = async () => {
    setBusy('reconnect');
    const check = validateUsername(usernameInput || tiktokUsername);
    if (check.ok) setTiktokUsername(check.username);
    await connectionManager.reconnect();
    setBusy(null);
    reportResult('reconnect');
  };

  const handleSaveBridge = () => {
    if (!bridgeInput.trim()) {
      setBridgeUrl('');
      showToast(L('أُلغي ضبط الجسر الصريح؛ لن يُحمل في روابط OBS', 'Explicit bridge cleared; it will not be carried in OBS links', 'Pont explicite effacé ; il ne sera pas dans les liens OBS'), 'success');
      return;
    }
    const explicit = normalizeBridgeUrl(bridgeInput);
    if (!explicit) {
      showToast(L('عنوان الجسر غير صالح', 'Invalid bridge URL', 'URL du pont invalide'), 'error');
      return;
    }
    setBridgeUrl(explicit);
    setBridgeInput(explicit);
    showToast(L(`حُفظ عنوان الجسر وسيُحمل في روابط OBS: ${explicit}`, `Bridge URL saved and carried in OBS links: ${explicit}`, `Pont enregistré et inclus dans les liens OBS : ${explicit}`), 'success');
  };

  const fmtTime = (t: number | null) => (t ? new Date(t).toLocaleTimeString() : L('غير متاح', 'Not Available', 'Non disponible'));
  const duration = connection.connectedAt
    ? `${Math.max(0, Math.floor((Date.now() - connection.connectedAt) / 1000))}s`
    : L('غير متاح', 'Not Available', 'Non disponible');
  const na = L('غير متاح', 'Not Available', 'Non disponible');

  const rows: Array<[string, string, boolean | null]> = [
    [L('الموقع', 'Site', 'Site'), L('محمّل', 'Loaded', 'Chargé'), true],
    [L('الجسر (bridge)', 'Bridge', 'Pont'), connection.bridgeOnline ? `${connection.bridgeUrl} ✓` : `${connection.bridgeUrl} ✗`, connection.bridgeOnline],
    ['Socket.IO', connection.socketConnected ? L('متصل بالجسر', 'Connected to bridge', 'Connecté au pont') : L('غير متصل', 'Disconnected', 'Déconnecté'), connection.socketConnected],
    ['TikTok', connection.state, connected ? true : busyState ? null : false],
    [L('البث مباشر؟', 'Is live?', 'En direct ?'), connection.isLive === null ? na : connection.isLive ? L('نعم', 'Yes', 'Oui') : L('لا', 'No', 'Non'), connection.isLive],
    [L('الأحداث', 'Events', 'Événements'), `${connection.eventsProcessed}/${connection.eventsReceived} · SIMULATED: ${connection.simulatedEvents}`, connection.eventsProcessed > 0 ? true : null],
    [L('الودجتات (هذا التبويب)', 'Widgets (this tab)', 'Widgets (cet onglet)'), `${connectionManager.consumerCount}`, connectionManager.consumerCount > 0 ? true : null],
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          dir="ltr"
          value={usernameInput}
          onChange={(e) => setUsernameInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void handleConnect()}
          placeholder={L('اسم مستخدم TikTok', 'TikTok username', 'Nom TikTok')}
          className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
        />
        <button
          type="button"
          onClick={handleConnect}
          disabled={busy !== null || busyState || connected}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] disabled:opacity-50 text-xs font-bold text-white"
        >
          {busy === 'connect' || busyState ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
          <span>{connected ? L('متصل', 'Connected', 'Connecté') : busyState ? L('جارٍ الاتصال…', 'Connecting…', 'Connexion…') : L('اتصال', 'Connect', 'Connecter')}</span>
        </button>
        <button
          type="button"
          onClick={handleDisconnect}
          disabled={busy !== null || connection.state === 'DISCONNECTED'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-red-950/60 border border-[#EF4444]/40 disabled:opacity-50 text-xs font-semibold text-[#EF4444]"
        >
          {busy === 'disconnect' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unplug className="w-3.5 h-3.5" />}
          <span>{L('قطع الاتصال', 'Disconnect', 'Déconnecter')}</span>
        </button>
        <button
          type="button"
          onClick={handleReconnect}
          disabled={busy !== null || !cleanUsername(usernameInput || tiktokUsername)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#2a2a34] disabled:opacity-50 text-xs font-semibold text-zinc-100"
        >
          {busy === 'reconnect' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>{L('إعادة الاتصال', 'Reconnect', 'Reconnecter')}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          dir="ltr"
          value={bridgeInput}
          onChange={(e) => setBridgeInput(e.target.value)}
          placeholder="https://bridge.example.com"
          aria-label={L('عنوان الجسر', 'Bridge URL', 'URL du pont')}
          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-[#E50914]"
        />
        <button type="button" onClick={handleSaveBridge} className="px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] text-xs font-semibold text-white">
          {L('حفظ الجسر', 'Save bridge', 'Enregistrer le pont')}
        </button>
        <span className="text-[11px] text-zinc-500">
          {bridgeUrl
            ? L('مضبوط صراحة — يُحمل في روابط OBS كـ bridge=', 'Explicitly set — carried in OBS links as bridge=', 'Défini — inclus dans les liens OBS comme bridge=')
            : L('غير مضبوط — لن يُحمل في روابط OBS؛ localhost يعني جهازك أنت', 'Not set — not carried in OBS links; localhost means your own device', 'Non défini — absent des liens OBS ; localhost désigne votre appareil')}
        </span>
      </div>
      {mixed && <p className="text-[11px] leading-relaxed text-amber-300">{mixed}</p>}
      {localizedDetail && <p className="text-[11px] leading-relaxed text-zinc-400">{localizedDetail}</p>}

      {!compact && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
            {rows.map(([label, value, ok]) => (
              <div key={label} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26]">
                <span className="text-zinc-400">{label}</span>
                <span className={`font-mono font-bold text-end break-all ${ok === true ? 'text-[#22C55E]' : ok === false ? 'text-[#EF4444]' : 'text-amber-300'}`} dir="ltr">
                  {value}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] text-zinc-400">
            <span>{L('آخر اتصال', 'Connected at', 'Connecté à')}: <b className="text-zinc-200">{fmtTime(connection.connectedAt)}</b></span>
            <span>{L('المدة', 'Duration', 'Durée')}: <b className="text-zinc-200">{duration}</b></span>
            <span>{L('آخر حدث', 'Last event', 'Dernier événement')}: <b className="text-zinc-200">{connection.lastEventType ?? na} · {fmtTime(connection.lastEventAt)}</b></span>
            <span>{L('محاولات إعادة الاتصال', 'Reconnect attempts', 'Tentatives')}: <b className="text-zinc-200">{connection.reconnectAttempts}</b></span>
            <span>{L('المشاهدون', 'Viewers', 'Spectateurs')}: <b className="text-zinc-200">{connection.viewers ?? na}</b></span>
            <span>{L('إجمالي الإعجاب', 'Total likes', "Total J'aime")}: <b className="text-zinc-200">{connection.totalLikes ?? na}</b></span>
          </div>
          {connection.errors.length > 0 && (
            <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/5 px-2.5 py-2 text-[11px] text-red-200 space-y-0.5">
              {connection.errors.slice(-3).map((e, i) => (
                <div key={i} dir="auto">
                  {new Date(e.at).toLocaleTimeString()} — {e.message.startsWith('Bridge offline at ') || e.message.startsWith('Bridge not configured:')
                    ? localizeConnectionDetail({ state: e.message.startsWith('Bridge offline at ') ? 'BRIDGE_OFFLINE' : 'DISCONNECTED', detail: e.message, bridgeUrl: connection.bridgeUrl }, language)
                    : e.message}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
