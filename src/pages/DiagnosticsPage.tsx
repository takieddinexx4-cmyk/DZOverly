import React, { useRef, useState } from 'react';
import { Activity, Loader2, Play } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ConnectionPanel } from '../components/connection/ConnectionPanel';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { useToast } from '../components/ui/ToastProvider';
import { connectionManager, fetchBridgeEndpoint } from '../connection/connectionManager';
import {
  DEFAULT_BRIDGE_URL,
  bridgeOfflineMessage,
  initialSnapshot,
  localizeConnectionDetail,
  mixedContentWarning,
  normalizeBridgeUrl,
  reduceConnection,
  validateUsername,
} from '../connection/connectionCore';
import { normalizeEvent } from '../engine/types';
import { EventManager } from '../engine/eventManager';
import { WIDGET_REGISTRY, getResolvedWidgetSettings } from '../widget-library/registry';
import { WidgetRenderer } from '../widget-library/renderers/WidgetRenderer';
import { buildObsLibraryUrl, testObsUrl, validateObsUrl } from '../utils/obsUrl';

type CheckKind = 'real' | 'synthetic' | 'fixture' | 'na';
type CheckStatus = 'idle' | 'running' | 'pass' | 'fail' | 'na';

interface CheckRow {
  id: string;
  label: string;
  kind: CheckKind;
  status: CheckStatus;
  detail: string;
}

/**
 * Diagnostics: everything checkable from the browser, honestly labelled.
 * REAL = measured against the live bridge/connection right now.
 * SYNTHETIC/FIXTURE = local test data — never proof of a real connection.
 * N/A = cannot be verified from here (said plainly, not faked).
 */
export const DiagnosticsPage: React.FC = () => {
  const { language, account, tiktokUsername, bridgeUrl, connection, librarySettings } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [running, setRunning] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const bridge = normalizeBridgeUrl(bridgeUrl) ?? connection.bridgeUrl ?? DEFAULT_BRIDGE_URL;
  const dz01 = WIDGET_REGISTRY[0];
  const sampleUrl = buildObsLibraryUrl(
    dz01.id, account.uid, tiktokUsername,
    getResolvedWidgetSettings(dz01, librarySettings[dz01.id]),
  );

  const runAll = async () => {
    if (running) return;
    setRunning(true);
    const out: CheckRow[] = [];
    const push = (row: CheckRow) => {
      out.push(row);
      setRows([...out]);
    };
    const na = L('غير متاح', 'Not Available', 'Non disponible');

    // 1. Frontend
    push({
      id: 'frontend', kind: 'real', status: 'pass',
      label: L('الواجهة الأمامية', 'Frontend', 'Frontend'),
      detail: `${window.location.origin} · HashRouter · ${WIDGET_REGISTRY.length} DZ widgets registered`,
    });

    // 2–4. Bridge endpoints (real probes; user pressed Run)
    const health = await fetchBridgeEndpoint(bridge, '/health');
    push({
      id: 'bridge-health', kind: 'real', status: health.ok ? 'pass' : 'fail',
      label: L('الجسر /health', 'Bridge /health', 'Pont /health'),
      detail: health.ok
        ? `GET ${bridge}/health → ${health.status} in ${health.latencyMs}ms`
        : `GET ${bridge}/health → ${health.status || 'unreachable'}${health.error ? ` (${health.error})` : ''}. ${bridgeOfflineMessage(language, bridge)}`,
    });
    const status = await fetchBridgeEndpoint(bridge, '/status');
    push({
      id: 'bridge-status', kind: 'real', status: status.ok ? 'pass' : 'fail',
      label: L('الجسر /status', 'Bridge /status', 'Pont /status'),
      detail: status.ok ? JSON.stringify(status.body).slice(0, 220) : `HTTP ${status.status || 'unreachable'}${status.error ? ` (${status.error})` : ''}`,
    });
    const conn = await fetchBridgeEndpoint(bridge, '/api/connection');
    push({
      id: 'bridge-connection', kind: 'real', status: conn.ok ? 'pass' : 'fail',
      label: L('الجسر /api/connection', 'Bridge /api/connection', 'Pont /api/connection'),
      detail: conn.ok ? JSON.stringify(conn.body).slice(0, 220) : `HTTP ${conn.status || 'unreachable'}${conn.error ? ` (${conn.error})` : ''}`,
    });
    const diag = await fetchBridgeEndpoint(bridge, '/api/diagnostics');
    push({
      id: 'backend-diagnostics', kind: 'real', status: diag.ok ? 'pass' : 'fail',
      label: L('تشخيص الخلفية /api/diagnostics', 'Backend /api/diagnostics', 'Backend /api/diagnostics'),
      detail: diag.ok ? JSON.stringify(diag.body).slice(0, 300) : `HTTP ${diag.status || 'unreachable'}${diag.error ? ` (${diag.error})` : ''}`,
    });

    // 5. Socket (real, from the manager snapshot)
    const snap = connectionManager.getSnapshot();
    push({
      id: 'socket', kind: 'real',
      status: snap.socketConnected ? 'pass' : 'na',
      label: 'Socket.IO',
      detail: snap.socketConnected
        ? L(`متصل بالجسر ${snap.bridgeUrl}`, `Connected to bridge ${snap.bridgeUrl}`, `Connecté au pont ${snap.bridgeUrl}`)
        : L('لا سوكت نشط الآن — اضغط اتصال أعلاه ثم أعد الفحص.', 'No active socket — press Connect above and re-run.', 'Aucun socket actif — cliquez Connecter puis relancez.'),
    });

    // 6. Connector / TikTok state (real)
    push({
      id: 'connector', kind: 'real',
      status: snap.state === 'TIKTOK_CONNECTED' ? 'pass' : snap.state === 'TIKTOK_OFFLINE' ? 'na' : 'fail',
      label: L('موصّل TikTok (غير رسمي)', 'TikTok connector (unofficial)', 'Connecteur TikTok (non officiel)'),
      detail: snap.state === 'TIKTOK_CONNECTED'
        ? L(`TIKTOK_CONNECTED @${snap.username}`, `TIKTOK_CONNECTED @${snap.username}`, `TIKTOK_CONNECTED @${snap.username}`)
        : snap.state === 'TIKTOK_OFFLINE'
          ? L('الجسر متصل لكن الغرفة ليست مباشرة (TIKTOK_OFFLINE).', 'Bridge connected but the room is not live (TIKTOK_OFFLINE).', "Pont connecté mais la salle n'est pas en direct (TIKTOK_OFFLINE).")
          : `${snap.state}${localizeConnectionDetail(snap, language) ? ` — ${localizeConnectionDetail(snap, language)}` : ''}`,
    });

    // 7. Username
    const userCheck = validateUsername(tiktokUsername);
    push({
      id: 'username', kind: 'real', status: userCheck.ok ? 'pass' : 'fail',
      label: L('اسم مستخدم TikTok', 'TikTok username', 'Nom TikTok'),
      detail: userCheck.ok ? `@${userCheck.username}` : L('غير مضبوط أو غير صالح.', 'Not set or invalid.', 'Non défini ou invalide.'),
    });

    // 8. Room live?
    push({
      id: 'room', kind: 'real',
      status: snap.isLive === null ? 'na' : snap.isLive ? 'pass' : 'na',
      label: L('الغرفة مباشرة؟', 'Room live?', 'Salle en direct ?'),
      detail: snap.isLive === null ? na : snap.isLive ? L('نعم، حسب الجسر.', 'Yes, per bridge.', 'Oui, selon le pont.') : L('لا، حسب الجسر.', 'No, per bridge.', 'Non, selon le pont.'),
    });

    // 9. Real events
    const realEvents = connectionManager.getRealEvents();
    push({
      id: 'events', kind: 'real',
      status: realEvents.length > 0 ? 'pass' : 'na',
      label: L('أحداث حقيقية مستلمة', 'Real events received', 'Événements réels reçus'),
      detail: realEvents.length > 0
        ? `${realEvents.length} · ${L('آخر حدث', 'last', 'dernier')}: ${snap.lastEventType ?? na} · processed ${snap.eventsProcessed}/${snap.eventsReceived}`
        : L('لا أحداث حقيقية بعد في هذه الجلسة. المحاكاة لا تُحتسب هنا.', 'No real events yet this session. Simulated events do not count here.', 'Aucun événement réel pour le moment. La simulation ne compte pas.'),
    });

    // 10. Normalization (fixture — synthetic, not proof of connection)
    const fixture = normalizeEvent({
      id: 'diag-fixture-1', platform: 'tiktok', type: 'gift', timestamp: Date.now(),
      userId: 'diag-user', username: 'diag_user', displayName: 'Diag User',
      avatarUrl: 'https://cdn.example.com/diag.png', giftName: 'Rose',
      giftCount: 2, giftCoins: 2, simulated: false,
    }, 'tiktok');
    push({
      id: 'normalization', kind: 'fixture',
      status: fixture && fixture.gift?.name === 'Rose' && fixture.amount === 2 ? 'pass' : 'fail',
      label: L('تطبيع الأحداث (fixture)', 'Event normalization (fixture)', 'Normalisation (fixture)'),
      detail: fixture
        ? `gift Rose ×${fixture.gift?.count} = ${fixture.amount} coins · ${L('بيانات اختبار محلية — ليست دليل اتصال حقيقي.', 'local test data — not proof of a real connection.', 'données locales — pas une preuve de connexion réelle.')}`
        : L('فشل تطبيع الـ fixture.', 'Fixture failed to normalize.', 'Échec de normalisation.'),
    });

    // 11. Dedupe (synthetic)
    const mgr = new EventManager();
    const ev = normalizeEvent({ id: 'diag-dup', type: 'follow', username: 'diag_user', userId: 'diag-user', timestamp: Date.now() }, 'tiktok');
    const first = ev ? mgr.push(ev) : 'dropped';
    const second = ev ? mgr.push(ev) : 'dropped';
    push({
      id: 'dedupe', kind: 'synthetic',
      status: first === 'queued' && second === 'duplicate' ? 'pass' : 'fail',
      label: L('إزالة التكرار (synthetic)', 'Dedupe (synthetic)', 'Déduplication (synthetic)'),
      detail: `push#1=${first} push#2=${second} · ${L('اختبار محلي فقط.', 'local test only.', 'test local uniquement.')}`,
    });

    // 12. BroadcastChannel (synthetic, diagnostics-only channel)
    let broadcastOk = false;
    let broadcastDetail = na;
    try {
      if ('BroadcastChannel' in window) {
        broadcastOk = await new Promise<boolean>((resolve) => {
          const ch = new BroadcastChannel('dzoverlay-diagnostics');
          const timer = setTimeout(() => { ch.close(); resolve(false); }, 800);
          ch.onmessage = (m) => {
            if (m.data === 'dz-diag-ping') { clearTimeout(timer); ch.close(); resolve(true); }
          };
          const sender = new BroadcastChannel('dzoverlay-diagnostics');
          sender.postMessage('dz-diag-ping');
          sender.close();
        });
        broadcastDetail = broadcastOk
          ? L('قناة تشخيص محلية تعمل (synthetic).', 'Local diagnostics channel works (synthetic).', 'Canal local OK (synthetic).')
          : L('لم تصل رسالة القناة المحلية.', 'Local channel message not received.', 'Message local non reçu.');
      } else {
        broadcastDetail = L('BroadcastChannel غير مدعوم في هذا المتصفح.', 'BroadcastChannel unsupported in this browser.', 'BroadcastChannel non supporté.');
      }
    } catch (e) {
      broadcastDetail = e instanceof Error ? e.message : String(e);
    }
    push({
      id: 'broadcast', kind: 'synthetic', status: broadcastOk ? 'pass' : 'fail',
      label: L('البث بين التبويبات (synthetic)', 'BroadcastChannel (synthetic)', 'BroadcastChannel (synthetic)'),
      detail: broadcastDetail,
    });

    // 13. Widget rendering (synthetic preview)
    const rendered = (previewRef.current?.childElementCount ?? 0) > 0;
    push({
      id: 'widget-rendering', kind: 'synthetic',
      status: rendered && WIDGET_REGISTRY.length === 17 ? 'pass' : 'fail',
      label: L('تصيير الودجتات (معاينة SIMULATED)', 'Widget rendering (SIMULATED preview)', 'Rendu widgets (aperçu SIMULATED)'),
      detail: `${WIDGET_REGISTRY.length}/17 DZ widgets · DZ-01 preview ${rendered ? 'rendered' : 'not rendered'} · ${L('معاينة محاكاة — ليست حدثًا حقيقيًا.', 'simulated preview — not a real event.', 'aperçu simulé — pas un événement réel.')}`,
    });

    // 14. OBS URL
    const urlTest = await testObsUrl(sampleUrl, 3500, language);
    push({
      id: 'obs-url', kind: 'real',
      status: urlTest.ok && urlTest.bridgeOk !== false ? 'pass' : 'fail',
      label: L('رابط OBS (DZ-01)', 'OBS URL (DZ-01)', 'URL OBS (DZ-01)'),
      detail: [
        sampleUrl,
        ...urlTest.errors,
        ...urlTest.warnings,
        urlTest.bridgeDetail ?? '',
      ].filter(Boolean).join(' · '),
    });

    // 15. TikTok Studio compatibility (cannot be proven from here)
    const studioValidation = validateObsUrl(sampleUrl, { requireUsername: false, language });
    // Mixed-content warning only for the explicitly configured bridge
    // that the sample link actually carries — not the localhost default.
    const explicitBridge = normalizeBridgeUrl(bridgeUrl);
    const mixed = explicitBridge ? mixedContentWarning(window.location.protocol, explicitBridge, language) : null;
    push({
      id: 'tiktok-studio', kind: 'na', status: 'na',
      label: L('توافق TikTok LIVE Studio', 'TikTok LIVE Studio compatibility', 'Compatibilité TikTok LIVE Studio'),
      detail: [
        studioValidation.ok
          ? L('الرابط مستقل وبخلفية شفافة ومناسب كمصدر متصفح/رابط ويب، لكن التوافق داخل Studio نفسه لا يمكن إثباته من هذه الصفحة — جرّبه داخل Studio.', 'The link is standalone with a transparent background and suitable as a browser/web source, but compatibility inside Studio itself cannot be proven from this page — test it inside Studio.', "Le lien est autonome avec fond transparent, mais la compatibilité dans Studio ne peut pas être prouvée ici — testez-le dans Studio.")
          : studioValidation.errors.join(' '),
        mixed ?? '',
      ].filter(Boolean).join(' '),
    });

    // 16. Database (only if bridge diagnostics reports it)
    const diagBody = diag.body && typeof diag.body === 'object' ? (diag.body as Record<string, unknown>) : null;
    const db = diagBody?.database ?? diagBody?.db ?? null;
    push({
      id: 'database', kind: db ? 'real' : 'na',
      status: db ? 'pass' : 'na',
      label: L('قاعدة البيانات', 'Database', 'Base de données'),
      detail: db
        ? JSON.stringify(db).slice(0, 200)
        : L('الجسر لم يُبلغ عن قاعدة بيانات في /api/diagnostics — غير متاح من المتصفح.', 'Bridge did not report a database in /api/diagnostics — Not Available from the browser.', "Le pont n'a pas signalé de base de données — non disponible depuis le navigateur."),
    });

    // 17. Reconnection state machine (synthetic) + real attempts
    let s = initialSnapshot(bridge);
    s = reduceConnection(s, { type: 'connect_requested', username: 'diag_user', bridgeUrl: bridge, bridgeExplicit: true });
    s = reduceConnection(s, { type: 'socket_connected' });
    const socketOnlyNotConnected = s.state === 'BRIDGE_CONNECTED';
    s = reduceConnection(s, { type: 'socket_disconnected', willReconnect: true });
    const reconnecting = s.state === 'RECONNECTING';
    s = reduceConnection(s, { type: 'connection_status', payload: { state: 'TIKTOK_CONNECTED', username: 'diag_user', isLive: true } });
    push({
      id: 'reconnection', kind: 'synthetic',
      status: socketOnlyNotConnected && reconnecting && s.state === 'TIKTOK_CONNECTED' ? 'pass' : 'fail',
      label: L('إعادة الاتصال (آلة حالة synthetic)', 'Reconnection (synthetic state machine)', 'Reconnexion (machine synthetic)'),
      detail: `BRIDGE_CONNECTED≠Connected:${socketOnlyNotConnected} · RECONNECTING:${reconnecting} · ${L('محاولات حقيقية هذه الجلسة', 'real attempts this session', 'tentatives réelles')}: ${snap.reconnectAttempts} · ${L('لم يُقطع اتصالك للاختبار.', 'your connection was not dropped for this test.', "votre connexion n'a pas été coupée pour ce test.")}`,
    });

    setRunning(false);
    const failed = out.filter((r) => r.status === 'fail').length;
    showToast(
      failed === 0
        ? L('اكتمل التشخيص دون فشل', 'Diagnostics finished with no failures', 'Diagnostic terminé sans échec')
        : L(`اكتمل التشخيص: ${failed} فشل`, `Diagnostics finished: ${failed} failure(s)`, `Diagnostic terminé : ${failed} échec(s)`),
      failed === 0 ? 'success' : 'error',
    );
  };

  const kindBadge = (kind: CheckKind) => {
    const map: Record<CheckKind, string> = {
      real: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
      synthetic: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
      fixture: 'bg-purple-400/15 text-purple-300 border-purple-400/40',
      na: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/40',
    };
    const label = kind === 'real' ? 'REAL' : kind === 'synthetic' ? 'SYNTHETIC' : kind === 'fixture' ? 'FIXTURE' : 'N/A';
    return <span className={`px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${map[kind]}`}>{label}</span>;
  };

  const statusBadge = (status: CheckStatus) => {
    const map: Record<CheckStatus, string> = {
      idle: 'text-zinc-500', running: 'text-amber-300', pass: 'text-[#22C55E]', fail: 'text-[#EF4444]', na: 'text-zinc-400',
    };
    const label = status === 'pass' ? 'PASS' : status === 'fail' ? 'FAIL' : status === 'na' ? 'N/A' : status === 'running' ? '…' : '—';
    return <span className={`font-mono text-[11px] font-black shrink-0 ${map[status]}`}>{label}</span>;
  };

  return (
    <DashboardLayout title={t.nav.diagnostics} description={t.pageDescriptions.diagnostics}>
      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Activity className="w-4 h-4 text-[#E50914]" />
          <span>{L('الاتصال', 'Connection', 'Connexion')}</span>
          <span className="font-mono text-[11px] text-zinc-400" dir="ltr">{connection.state}</span>
        </div>
        <ConnectionPanel />
      </div>

      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
        <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">{L('فحوصات التشخيص', 'Diagnostic checks', 'Vérifications')}</h2>
          <button
            type="button"
            onClick={runAll}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] disabled:opacity-50 text-xs font-bold text-white"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? L('جارٍ الفحص…', 'Running…', 'En cours…') : L('تشغيل كل الفحوصات', 'Run all checks', 'Tout vérifier')}</span>
          </button>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-400">
          {L(
            'REAL = قياس فعلي الآن. SYNTHETIC/FIXTURE = بيانات اختبار محلية وليست دليل اتصال حقيقي. N/A = لا يمكن التحقق منه من المتصفح.',
            'REAL = measured live now. SYNTHETIC/FIXTURE = local test data, never proof of a real connection. N/A = cannot be verified from the browser.',
            'REAL = mesuré en direct. SYNTHETIC/FIXTURE = données locales, jamais une preuve de connexion réelle. N/A = non vérifiable depuis le navigateur.',
          )}
        </p>
        {rows.length === 0 ? (
          <p className="text-xs text-zinc-500">{L('لم تُشغَّل الفحوصات بعد.', 'Checks not run yet.', 'Vérifications non lancées.')}</p>
        ) : (
          <div className="space-y-1.5">
            {rows.map((row) => (
              <div key={row.id} className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-xs">
                {statusBadge(row.status)}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-zinc-100">
                    <span>{row.label}</span>
                    {kindBadge(row.kind)}
                  </div>
                  <div className="text-[11px] text-zinc-400 break-words" dir="auto">{row.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
          <span>{L('معاينة تصيير DZ-01', 'DZ-01 rendering preview', 'Aperçu de rendu DZ-01')}</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">SIMULATED</span>
        </div>
        <div ref={previewRef} className="rounded-xl bg-black border border-[#1F1F26] min-h-[140px] flex items-center justify-center overflow-hidden p-3">
          <WidgetRenderer widget={dz01} settings={getResolvedWidgetSettings(dz01, librarySettings[dz01.id])} compact />
        </div>
        <p className="text-[11px] font-mono text-zinc-500 break-all" dir="ltr">{sampleUrl}</p>
      </div>
    </DashboardLayout>
  );
};
