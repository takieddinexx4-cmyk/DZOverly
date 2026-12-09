import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Volume2,
  Play,
  Pause,
  Coins,
  Plus,
  Square,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Headphones,
  Copy,
  Send,
  ShieldCheck,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { PRICING_PLANS } from '../config/pricing';
import { useToast } from '../components/ui/ToastProvider';
import { useLiveBridge } from '../hooks/useLiveBridge';
import { BroadcastEventPayload } from '../utils/broadcast';
import { buildObsWidgetUrl, copyObsUrl, missingUsernameWarning, obsLinkMissingUsername } from '../utils/obsUrl';
import { ObsLinkActions } from '../components/ui/ObsLinkActions';
import {
  TTS_LANGUAGES,
  VOICE_PERSONAS,
  TTSEngineMode,
  TTSGenerationResult,
  VoiceServerHealth,
  checkVoiceServerHealth,
  generateAndPlayTTS,
  hasNativeVoiceForLang,
  stopAllTTS,
} from '../utils/ttsEngine';

interface DiagnosticRow {
  label: string;
  status: 'idle' | 'running' | 'pass' | 'fail';
  detail: string;
}

export const TTSPage: React.FC = () => {
  const { language, account, tiktokUsername } = useAppStore();
  const t = translations[language];
  const L = (ar: string, en: string, fr: string) => (language === 'ar' ? ar : language === 'fr' ? fr : en);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const planObj = PRICING_PLANS.find((p) => p.id === account.plan) ?? PRICING_PLANS[0];

  const [enabled, setEnabled] = useState(true);
  const [creditsUsed, setCreditsUsed] = useState(0);
  const [commentType, setCommentType] = useState<'any' | 'dot' | 'slash' | 'custom'>('any');
  const [customCmd, setCustomCmd] = useState('!tts');
  const [allowedRoles, setAllowedRoles] = useState<string[]>(['all']);
  const [specificUsers, setSpecificUsers] = useState('@dz_king, @amina_live');

  // Voice Settings
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(true);
  const [selectedPersonaId, setSelectedPersonaId] = useState('default');
  const [voiceLang, setVoiceLang] = useState('ar-SA');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [volume, setVolume] = useState(100);
  const [engineMode, setEngineMode] = useState<TTSEngineMode>('auto');
  const [detectedVoicesCount, setDetectedVoicesCount] = useState(0);

  // Advanced + Anti-Spam
  const [readAt, setReadAt] = useState(false);
  const [readEmojis, setReadEmojis] = useState(false);
  const [readNumbers, setReadNumbers] = useState(true);
  const [maxChars, setMaxChars] = useState(180);
  const [userCooldown, setUserCooldown] = useState(5);
  const [template, setTemplate] = useState('{nickname} قال {comment}');

  // Diagnostics & Real Player State
  const [serverHealth, setServerHealth] = useState<VoiceServerHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [lastSuccess, setLastSuccess] = useState<TTSGenerationResult | null>(null);
  const [lastFailure, setLastFailure] = useState<string | null>(null);
  const [customTestText, setCustomTestText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [diagRows, setDiagRows] = useState<DiagnosticRow[]>([]);
  const [runningDiag, setRunningDiag] = useState(false);

  // Controllable Audio Player for last generated server MP3
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const [playerUrl, setPlayerUrl] = useState<string | null>(null);
  const [playerPaused, setPlayerPaused] = useState(true);
  const [playerTime, setPlayerTime] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);

  const runHealthCheck = useCallback(async () => {
    setCheckingHealth(true);
    const h = await checkVoiceServerHealth();
    setServerHealth(h);
    setCheckingHealth(false);
  }, []);

  useEffect(() => {
    void runHealthCheck();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => setDetectedVoicesCount(window.speechSynthesis.getVoices().length);
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      stopAllTTS();
    };
  }, [runHealthCheck]);

  const currentPersona =
    VOICE_PERSONAS.find((p) => p.id === selectedPersonaId) ?? VOICE_PERSONAS[0];
  const currentLangObj =
    TTS_LANGUAGES.find((l) => l.code === voiceLang) ?? TTS_LANGUAGES[0];

  const remainingCredits = Math.max(0, planObj.ttsCredits - creditsUsed);
  const obsTtsUrl = buildObsWidgetUrl('tts', account.uid, tiktokUsername, {
    lang: voiceLang,
    voice: selectedPersonaId,
    gender,
  });

  const formatWithTemplate = useCallback(
    (comment: string, user = 'dz_viewer', nick?: string) => {
      const displayNick = nick || (voiceLang.startsWith('ar') ? 'كريم' : 'Karim');
      return template
        .replace('{username}', user.replace(/^@/, ''))
        .replace('{nickname}', displayNick)
        .replace('{comment}', comment);
    },
    [template, voiceLang]
  );

  const executeRealTTS = useCallback(
    async (
      rawText: string,
      overrides?: { lang?: string; personaId?: string; gender?: 'male' | 'female' }
    ): Promise<TTSGenerationResult> => {
      setGenerating(true);
      setLastFailure(null);

      const res = await generateAndPlayTTS({
        text: rawText,
        lang: overrides?.lang || voiceLang,
        gender: overrides?.gender || gender,
        personaId: overrides?.personaId || selectedPersonaId,
        speed,
        pitch,
        volume,
        readAt,
        readEmojis,
        readNumbers,
        maxChars,
        engineMode,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: (err) => {
          setIsSpeaking(false);
          setLastFailure(err);
        },
      });

      setGenerating(false);

      if (res.ok) {
        setLastSuccess(res);
        setCreditsUsed((c) => c + rawText.length);
        if (res.audioUrl) {
          setPlayerUrl(res.audioUrl);
        }
        if (res.errorCode === 'AUTOPLAY_BLOCKED') {
          showToast(res.errorMessage || L('الصوت جاهز — اضغط تشغيل', 'Audio ready — press Play', 'Audio prêt — appuyez sur Lecture'), 'error');
        } else {
          showToast(
            `${L('تم توليد الصوت وتشغيله', 'Audio generated and playing', 'Audio généré et en lecture')} (${res.provider} • ${res.latencyMs}ms)`,
            'success'
          );
        }
      } else {
        setLastFailure(res.errorMessage || res.errorCode || L('فشل توليد الصوت', 'Voice generation failed', 'Échec de génération vocale'));
        showToast(res.errorMessage || L('فشل توليد الصوت', 'Voice generation failed', 'Échec de génération vocale'), 'error');
      }

      return res;
    },
    [
      engineMode,
      gender,
      language,
      maxChars,
      pitch,
      readAt,
      readEmojis,
      readNumbers,
      selectedPersonaId,
      showToast,
      speed,
      voiceLang,
      volume,
    ]
  );

  // Listen to live comments from LiveRoom / Comments / Local Bridge
  const handleLiveEvent = useCallback(
    (ev: BroadcastEventPayload) => {
      // Simulated chat is labelled test data and is never spoken as real.
      if (!enabled || ev.simulated || ev.type !== 'chat' || !ev.message) return;
      const msg = ev.message.trim();
      if (commentType === 'dot' && !msg.startsWith('.')) return;
      if (commentType === 'slash' && !msg.startsWith('/')) return;
      if (commentType === 'custom' && customCmd && !msg.startsWith(customCmd)) return;

      const cleanedMsg =
        commentType === 'dot' || commentType === 'slash'
          ? msg.slice(1).trim()
          : commentType === 'custom' && customCmd
          ? msg.slice(customCmd.length).trim()
          : msg;

      if (!cleanedMsg) return;
      const spoken = formatWithTemplate(cleanedMsg, ev.username || 'viewer', ev.nickname);
      void executeRealTTS(spoken);
    },
    [commentType, customCmd, enabled, executeRealTTS, formatWithTemplate]
  );

  useLiveBridge(tiktokUsername, handleLiveEvent);

  const runFullDiagnostics = async () => {
    setRunningDiag(true);
    const rows: DiagnosticRow[] = [
      { label: L('حالة خادم الصوت', 'Voice server', 'Serveur vocal'), status: 'running', detail: L('جارٍ الفحص…', 'Checking…', 'Vérification…') },
      { label: L('العربية (ar-SA): توليد وتشغيل', 'Arabic (ar-SA): generate & play', 'Arabe (ar-SA) : génération et lecture'), status: 'idle', detail: L('بانتظار الفحص', 'Pending', 'En attente') },
      { label: L('الفرنسية (fr-FR): توليد وتشغيل', 'French (fr-FR): generate & play', 'Français (fr-FR) : génération et lecture'), status: 'idle', detail: L('بانتظار الفحص', 'Pending', 'En attente') },
      { label: L('الإنجليزية (en-US): توليد وتشغيل', 'English (en-US): generate & play', 'Anglais (en-US) : génération et lecture'), status: 'idle', detail: L('بانتظار الفحص', 'Pending', 'En attente') },
    ];
    setDiagRows([...rows]);

    const health = await checkVoiceServerHealth();
    setServerHealth(health);
    rows[0] = {
      label: L('حالة خادم الصوت', 'Voice server', 'Serveur vocal'),
      status: health.online ? 'pass' : 'fail',
      detail: health.online
        ? `${L('متصل', 'Online', 'En ligne')} (${health.service} • ${health.latencyMs}ms)`
        : health.error || L('خادم الصوت غير متاح — يُستخدم صوت المتصفح', 'Voice server unavailable — using browser voice', 'Serveur vocal indisponible — voix du navigateur'),
    };
    setDiagRows([...rows]);

    const tests = [
      { idx: 1, lang: 'ar-SA', text: 'اختبار الصوت العربي بنجاح' },
      { idx: 2, lang: 'fr-FR', text: 'Test audio français réussi' },
      { idx: 3, lang: 'en-US', text: 'English voice test successful' },
    ];

    for (const tc of tests) {
      rows[tc.idx].status = 'running';
      rows[tc.idx].detail = L('جارٍ توليد الصوت…', 'Generating audio…', 'Génération audio…');
      setDiagRows([...rows]);

      const r = await executeRealTTS(tc.text, { lang: tc.lang });
      if (r.ok) {
        await new Promise((res) => setTimeout(res, 2200));
      }
      rows[tc.idx] = {
        label: rows[tc.idx].label,
        status: r.ok ? 'pass' : 'fail',
        detail: r.ok
          ? `${L('ناجح', 'Pass', 'Réussi')} • ${r.provider} • ${r.bytes}B • ${r.latencyMs}ms`
          : `${L('فشل', 'Fail', 'Échec')} • ${r.errorCode || 'ERR'}: ${r.errorMessage || L('فشل', 'Failed', 'Échec')}`,
      };
      setDiagRows([...rows]);
    }
    setRunningDiag(false);
  };

  const toggleRole = (role: string) => {
    setAllowedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleToken = (token: string) => {
    if (template.includes(token)) {
      setTemplate(template.replace(token, '').replace(/\s+/g, ' ').trim());
    } else {
      setTemplate((prev) => (prev ? `${prev} ${token}` : token));
    }
  };

  const handleStopSpeech = () => {
    stopAllTTS();
    if (playerRef.current) {
      playerRef.current.pause();
      playerRef.current.currentTime = 0;
    }
    setIsSpeaking(false);
    setPlayerPaused(true);
  };

  const handleCopyObsTts = async () => {
    const copied = await copyObsUrl(obsTtsUrl);
    if (!copied.ok) {
      showToast(L(`تعذّر النسخ (${copied.error ?? ''})`, `Copy failed (${copied.error ?? ''})`, `Copie impossible (${copied.error ?? ''})`), 'error');
      return;
    }
    if (obsLinkMissingUsername(obsTtsUrl)) showToast(missingUsernameWarning(language), 'error');
    else showToast(t.common.copied, 'success');
  };

  return (
    <DashboardLayout title={t.nav.tts} description={t.pageDescriptions.tts}>
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* 1. VOICE SERVER DIAGNOSTIC DASHBOARD */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3 text-xs">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#E50914]" />
              <h3 className="text-sm font-extrabold text-white">
                {L('تشخيص خادم الصوت', 'Voice server diagnostics', 'Diagnostic du serveur vocal')}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  serverHealth?.online
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    serverHealth?.online ? 'bg-[#22C55E]' : 'bg-amber-400'
                  }`}
                />
                {serverHealth?.online
                  ? `${L('الخادم متصل', 'Server online', 'Serveur en ligne')} (${serverHealth.service} • ${serverHealth.latencyMs}ms)`
                  : L('الخادم غير متاح — صوت المتصفح', 'Server unavailable — browser voice', 'Serveur indisponible — voix du navigateur')}
              </span>
              <button
                type="button"
                onClick={() => void runHealthCheck()}
                disabled={checkingHealth}
                className="p-1.5 rounded-lg bg-[#18181E] border border-[#2a2a34] text-zinc-300 hover:text-white"
                title={L('تحديث حالة الخادم', 'Refresh server status', 'Actualiser l’état du serveur')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Quick Real Multi-Language Test Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={() => void executeRealTTS('اختبار الصوت', { lang: 'ar-SA' })}
              className="px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#E50914] border border-[#2a2a34] text-white font-bold transition-colors disabled:opacity-50"
            >
              {L('اختبار العربية', 'Test Arabic', 'Tester l’arabe')}
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void executeRealTTS('Bienvenue sur le direct DZOverlay, merci à tous !', { lang: 'fr-FR' })}
              className="px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#E50914] border border-[#2a2a34] text-white font-bold transition-colors disabled:opacity-50"
            >
              {L('اختبار الفرنسية', 'Test French', 'Tester le français')}
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void executeRealTTS('Welcome to the live stream on DZOverlay!', { lang: 'en-US' })}
              className="px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#E50914] border border-[#2a2a34] text-white font-bold transition-colors disabled:opacity-50"
            >
              {L('اختبار الإنجليزية', 'Test English', 'Tester l’anglais')}
            </button>
            <button
              type="button"
              disabled={runningDiag || generating}
              onClick={() => void runFullDiagnostics()}
              className="ms-auto px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B700] to-[#D99B16] text-black font-extrabold shadow-gold disabled:opacity-50"
            >
              {runningDiag ? L('جارٍ الفحص…', 'Running…', 'En cours…') : L('فحص كامل', 'Full check', 'Vérification complète')}
            </button>
          </div>

          {/* Last Success / Failure Real Telemetry */}
          {(lastSuccess || lastFailure) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {lastSuccess && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate font-mono text-[11px]">
                    {L('آخر نجاح:', 'Last success:', 'Dernier succès :')} {lastSuccess.provider} • {lastSuccess.bytes}B • {lastSuccess.latencyMs}ms
                  </span>
                </div>
              )}
              {lastFailure && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-red-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" />
                  <span className="text-[11px] break-words">{lastFailure}</span>
                </div>
              )}
            </div>
          )}

          {/* Diagnostic Results Table */}
          {diagRows.length > 0 && (
            <div className="rounded-xl bg-[#070709] border border-[#1F1F26] divide-y divide-[#1F1F26] text-[11px] font-mono">
              {diagRows.map((row) => (
                <div key={row.label} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="text-zinc-200 font-sans font-semibold">{row.label}</span>
                  <span
                    className={
                      row.status === 'pass'
                        ? 'text-[#22C55E]'
                        : row.status === 'fail'
                        ? 'text-[#EF4444]'
                        : 'text-[#F5B700]'
                    }
                  >
                    {row.detail}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Real Controllable Frontend Audio Player (when server MP3 is generated) */}
          {playerUrl && (
            <div className="rounded-xl bg-[#070709] border border-[#E50914]/40 p-3 flex flex-wrap items-center gap-3">
              <audio
                ref={playerRef}
                src={playerUrl}
                onPlay={() => setPlayerPaused(false)}
                onPause={() => setPlayerPaused(true)}
                onEnded={() => setPlayerPaused(true)}
                onTimeUpdate={(e) => setPlayerTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setPlayerDuration(e.currentTarget.duration || 0)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  const el = playerRef.current;
                  if (!el) return;
                  if (el.paused) void el.play();
                  else el.pause();
                }}
                className="w-8 h-8 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0"
              >
                {playerPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = playerRef.current;
                  if (!el) return;
                  el.currentTime = 0;
                  void el.play();
                }}
                className="p-1.5 rounded-lg bg-[#18181E] text-zinc-300 hover:text-white"
                title={L('إعادة التشغيل', 'Replay', 'Rejouer')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1 min-w-[120px]">
                <div className="h-1.5 rounded-full bg-[#18181E] overflow-hidden">
                  <div
                    className="h-full bg-[#E50914] transition-all"
                    style={{
                      width: `${playerDuration > 0 ? Math.min(100, (playerTime / playerDuration) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
              <span className="font-mono text-[11px] text-zinc-300">
                {playerTime.toFixed(1)}s / {playerDuration.toFixed(1)}s
              </span>
            </div>
          )}
        </div>

        {/* 2. Top Enable, Credits & Test Card */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Volume2 className={`w-5 h-5 ${isSpeaking ? 'text-[#22C55E] animate-pulse' : 'text-[#E50914]'}`} />
              <span className="text-sm font-bold text-white">{L('قراءة التعليقات صوتيًا', 'Read comments aloud', 'Lire les commentaires à voix haute')}</span>
              <button
                type="button"
                onClick={() => setEnabled(!enabled)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                  enabled ? 'bg-[#E50914]' : 'bg-[#23232A]'
                }`}
              >
                <motion.div
                  layout
                  className={`w-5 h-5 rounded-full bg-white ${enabled ? 'ms-auto' : ''}`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-mono text-zinc-200">
                <Coins className="w-3.5 h-3.5 text-[#F5B700]" />
                <span>{remainingCredits.toLocaleString()} {L('حرف', 'chars', 'caractères')}</span>
              </span>

              <button
                type="button"
                onClick={() => navigate('/account')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#FF1E2D] text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{L('إضافة رصيد', 'Add credits', 'Ajouter des crédits')}</span>
              </button>

              <button
                type="button"
                disabled={generating}
                onClick={() => {
                  const sample = customTestText.trim() || currentLangObj.sample;
                  void executeRealTTS(formatWithTemplate(sample));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B700] to-[#D99B16] text-black text-xs font-bold shadow-gold disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{generating ? L('جارٍ التوليد…', 'Generating…', 'Génération…') : L('اختبار الصوت', 'Test sound', 'Tester le son')}</span>
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={handleStopSpeech}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#23232A] border border-[#EF4444]/40 text-[#EF4444] text-xs font-bold"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{L('إيقاف', 'Stop', 'Arrêter')}</span>
                </button>
              )}
            </div>
          </div>

          {/* OBS TTS Audio Browser Source Link */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1F1F26]">
            <span className="text-[11px] font-semibold text-zinc-400">{L('رابط OBS للصوت:', 'OBS audio link:', 'Lien audio OBS :')}</span>
            <input
              type="text"
              readOnly
              dir="ltr"
              value={obsTtsUrl}
              className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-[#070709] border border-[#1F1F26] text-[11px] font-mono text-zinc-300"
            />
            <button
              type="button"
              onClick={handleCopyObsTts}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#23232A] hover:bg-[#2d2d36] text-xs font-semibold text-white"
            >
              <Copy className="w-3 h-3" />
              <span>{t.common.copy}</span>
            </button>
            <ObsLinkActions url={obsTtsUrl} hideCopy compact />
          </div>
        </div>

        {/* 3. Live Custom Comment Tester */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3 text-xs">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#E50914]" />
              <span>
                {L('اختبار قراءة تعليق', 'Test reading a comment', 'Tester la lecture d’un commentaire')}
              </span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181E] border border-[#2a2a34] text-zinc-300 font-mono">
                {hasNativeVoiceForLang(voiceLang)
                  ? `${L('أصوات الجهاز', 'Device voices', 'Voix de l’appareil')} (${detectedVoicesCount})`
                  : L('لا صوت على الجهاز — استخدم الخادم', 'No device voice — use server', 'Aucune voix sur l’appareil — utilisez le serveur')}
              </span>
              <select
                value={engineMode}
                onChange={(e) => setEngineMode(e.target.value as TTSEngineMode)}
                className="px-2 py-1 rounded-lg bg-[#18181E] border border-[#2a2a34] text-[11px] text-zinc-200"
              >
                <option value="auto">{L('المحرك: تلقائي (الخادم ثم المتصفح)', 'Engine: auto (server, then browser)', 'Moteur : auto (serveur, puis navigateur)')}</option>
                <option value="server">{L('المحرك: خادم الصوت فقط', 'Engine: voice server only', 'Moteur : serveur vocal uniquement')}</option>
                <option value="browser">{L('المحرك: صوت المتصفح فقط', 'Engine: browser voice only', 'Moteur : voix du navigateur uniquement')}</option>
              </select>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sample = customTestText.trim() || currentLangObj.sample;
              void executeRealTTS(formatWithTemplate(sample));
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={customTestText}
              onChange={(e) => setCustomTestText(e.target.value)}
              placeholder={currentLangObj.sample}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#18181E] border border-[#1F1F26] text-white focus:outline-none focus:border-[#E50914]"
            />
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#FF1E2D] text-white font-bold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{generating ? '…' : L('اقرأ', 'Speak', 'Lire')}</span>
            </button>
          </form>
        </div>

        {/* 4. Voice Settings (Personas, Dialects, Gender, Sliders) */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">{L('إعدادات الصوت', 'Voice settings', 'Réglages de la voix')}</h3>

          <div className="rounded-xl bg-[#18181E] border border-[#1F1F26] overflow-hidden">
            <button
              type="button"
              onClick={() => setVoiceMenuOpen((o) => !o)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-white hover:bg-[#23232A]/60"
            >
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#22C55E]/20 text-[#22C55E] text-[10px]">
                  {currentPersona.badge}
                </span>
                <span>{currentPersona.name}</span>
                <span className="text-zinc-400 font-normal">
                  ({L(currentPersona.descAr, currentPersona.descEn, currentPersona.descEn)})
                </span>
              </div>
              {voiceMenuOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {voiceMenuOpen && (
              <div className="border-t border-[#1F1F26] divide-y divide-[#1F1F26] bg-[#0c0c10]">
                {VOICE_PERSONAS.map((persona) => {
                  const active = selectedPersonaId === persona.id;
                  return (
                    <div
                      key={persona.id}
                      onClick={() => {
                        setSelectedPersonaId(persona.id);
                        if (persona.id !== 'default') setGender(persona.gender);
                      }}
                      className={`flex items-center justify-between px-4 py-2.5 text-xs cursor-pointer transition-colors ${
                        active ? 'bg-[#E50914]/15' : 'hover:bg-[#18181E]/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPersonaId(persona.id);
                            if (persona.id !== 'default') setGender(persona.gender);
                            void executeRealTTS(currentLangObj.sample, {
                              personaId: persona.id,
                              gender: persona.gender,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#23232A] hover:bg-[#F5B700] hover:text-black text-[11px] font-bold text-zinc-200 transition-colors"
                        >
                          <span>{L('معاينة', 'Preview', 'Aperçu')}</span>
                          <Play className="w-2.5 h-2.5 fill-current" />
                        </button>
                        <span className="text-[10px] text-[#22C55E] font-semibold">
                          {persona.badge}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`font-bold ${active ? 'text-[#FF1E2D]' : 'text-white'}`}>
                          {persona.name}
                        </span>
                        <span className="text-[10px] text-zinc-500 capitalize">
                          ({persona.gender === 'male' ? L('ذكر', 'Male', 'Homme') : L('أنثى', 'Female', 'Femme')})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">{L('لغة الصوت', 'Voice language', 'Langue de la voix')}</label>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#18181E] border border-[#1F1F26] text-white focus:outline-none focus:border-[#E50914]"
              >
                {TTS_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">{L('الجنس', 'Gender', 'Genre')}</label>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2.5 rounded-xl font-bold capitalize border transition-colors ${
                      gender === g
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-crimson-sm'
                        : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
                    }`}
                  >
                    {g === 'male' ? L('ذكر', 'Male', 'Homme') : L('أنثى', 'Female', 'Femme')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>{L('السرعة', 'Speed', 'Vitesse')}</span>
                <span className="font-mono text-white">{speed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>

            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>{L('حدة الصوت', 'Pitch', 'Hauteur')}</span>
                <span className="font-mono text-white">{pitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>

            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>{L('مستوى الصوت', 'Volume', 'Volume')}</span>
                <span className="font-mono text-white">{volume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
          </div>
        </div>

        {/* 5. Allowed Comment Types */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-2.5">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">{L('التعليقات المقروءة', 'Comments to read', 'Commentaires à lire')}</h3>
          <div className="space-y-2 text-xs">
            {[
              { id: 'any', label: L('كل التعليقات', 'Any comment', 'Tous les commentaires') },
              { id: 'dot', label: L('تبدأ بنقطة (.)', 'Starting with a dot (.)', 'Commençant par un point (.)') },
              { id: 'slash', label: L('تبدأ بشرطة (/)', 'Starting with a slash (/)', 'Commençant par un slash (/)') },
              { id: 'custom', label: L('أمر مخصص', 'Custom command', 'Commande personnalisée') },
            ].map((opt) => (
              <label
                key={opt.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer"
              >
                <span className="text-zinc-200">{opt.label}</span>
                <input
                  type="radio"
                  name="ttsType"
                  checked={commentType === opt.id}
                  onChange={() => setCommentType(opt.id as typeof commentType)}
                  className="accent-[#E50914]"
                />
              </label>
            ))}
            {commentType === 'custom' && (
              <input
                type="text"
                dir="ltr"
                value={customCmd}
                onChange={(e) => setCustomCmd(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070709] border border-[#E50914]/50 text-xs font-mono text-white"
              />
            )}
          </div>
        </div>

        {/* 6. Allowed Roles */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">{L('من تُقرأ تعليقاته', 'Whose comments are read', 'Commentaires lus de')}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {[
              { id: 'all', label: L('كل المستخدمين', 'All users', 'Tous les utilisateurs') },
              { id: 'followers', label: L('المتابعون فقط', 'Followers only', 'Abonnés uniquement') },
              { id: 'subscribers', label: L('المشتركون فقط', 'Subscribers only', 'Abonnés payants uniquement') },
              { id: 'top3', label: L('أفضل 3 في البث', 'Top 3 in stream', 'Top 3 du direct') },
              { id: 'team', label: L('أعضاء الفريق', 'Team members', 'Membres de l’équipe') },
              { id: 'mods', label: L('المشرفون فقط', 'Moderators only', 'Modérateurs uniquement') },
              { id: 'specific', label: L('مستخدمون محددون', 'Specific users', 'Utilisateurs précis') },
            ].map((r) => (
              <label
                key={r.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer"
              >
                <span className="text-zinc-200">{r.label}</span>
                <input
                  type="checkbox"
                  checked={allowedRoles.includes(r.id)}
                  onChange={() => toggleRole(r.id)}
                  className="accent-[#E50914]"
                />
              </label>
            ))}
          </div>

          {allowedRoles.includes('specific') && (
            <input
              type="text"
              dir="ltr"
              value={specificUsers}
              onChange={(e) => setSpecificUsers(e.target.value)}
              placeholder="@user1, @user2"
              className="w-full px-3 py-2 rounded-lg bg-[#070709] border border-[#E50914]/50 text-xs font-mono text-white"
            />
          )}
        </div>

        {/* 7. Advanced Settings, Anti-Spam & Message Template */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-4 text-xs">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#E50914]" />
            <span>{L('إعدادات متقدمة وقالب الرسالة', 'Advanced settings & message template', 'Réglages avancés et modèle de message')}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer">
              <span>{L('قراءة التعليقات ذات @', 'Read @ comments', 'Lire les commentaires avec @')}</span>
              <input
                type="checkbox"
                checked={readAt}
                onChange={(e) => setReadAt(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer">
              <span>{L('قراءة الإيموجي', 'Read emojis', 'Lire les emojis')}</span>
              <input
                type="checkbox"
                checked={readEmojis}
                onChange={(e) => setReadEmojis(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer">
              <span>{L('قراءة الأرقام', 'Read numbers', 'Lire les chiffres')}</span>
              <input
                type="checkbox"
                checked={readNumbers}
                onChange={(e) => setReadNumbers(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>{L('أقصى طول للتعليق', 'Max comment length', 'Longueur max du commentaire')}</span>
                <span className="font-mono text-white">{maxChars} {L('حرف', 'chars', 'caractères')}</span>
              </div>
              <input
                type="range"
                min={30}
                max={300}
                step={10}
                value={maxChars}
                onChange={(e) => setMaxChars(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>{L('تهدئة لكل مستخدم', 'Cooldown per user', 'Délai par utilisateur')}</span>
                <span className="font-mono text-white">{userCooldown}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={userCooldown}
                onChange={(e) => setUserCooldown(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">{L('قالب الرسالة', 'Message template', 'Modèle de message')}</label>
            <input
              type="text"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {['{comment}', '{username}', '{nickname}'].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => toggleToken(tok)}
                  dir="ltr"
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] ${
                    template.includes(tok)
                      ? 'bg-[#E50914]/20 border-[#E50914] text-[#FF1E2D]'
                      : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
                  }`}
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
