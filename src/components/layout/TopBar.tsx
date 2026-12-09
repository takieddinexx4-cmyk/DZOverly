import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Eye,
  Heart,
  Users,
  Wifi,
  WifiOff,
  Download,
  Upload,
  LogIn,
  LogOut,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Language, translations } from '../../i18n';
import { useToast } from '../ui/ToastProvider';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { connectionManager } from '../../connection/connectionManager';
import { isBusyState, localizeConnectionDetail, validateUsername } from '../../connection/connectionCore';
import { Loader2 } from 'lucide-react';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    language,
    setLanguage,
    tiktokUsername,
    setTiktokUsername,
    connectionStatus,
    connection,
    bridgeUrl,
    liveStats,
    account,
    googleAccessToken,
    cloudSyncStatus,
    exportAllData,
    importAllData,
  } = useAppStore();

  const t = translations[language];
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { signInWithGoogle, signOutGoogle, syncToCloud } = useGoogleAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [usernameInput, setUsernameInput] = useState(tiktokUsername);
  useEffect(() => { if (tiktokUsername && !usernameInput) setUsernameInput(tiktokUsername); }, [tiktokUsername]); // eslint-disable-line react-hooks/exhaustive-deps

  const [connectBusy, setConnectBusy] = useState(false);
  const busyState = isBusyState(connection.state);
  const tiktokConnected = connection.state === 'TIKTOK_CONNECTED';

  // Real connect: health check → Socket.IO → connect_tiktok → wait for
  // connection_status. "Connected" only on TIKTOK_CONNECTED.
  const handleToggleConnection = async () => {
    if (connectBusy || busyState) return;
    if (tiktokConnected || connection.state !== 'DISCONNECTED') {
      setConnectBusy(true);
      await connectionManager.disconnect({ notifyBridge: true });
      setConnectBusy(false);
      showToast(language === 'ar' ? 'قُطع الاتصال' : language === 'fr' ? 'Déconnecté' : 'Disconnected', 'success');
      return;
    }
    const check = validateUsername(usernameInput);
    if (!check.ok) {
      showToast(t.common.enterUsernameFirst, 'error');
      return;
    }
    setConnectBusy(true);
    setTiktokUsername(check.username);
    setUsernameInput(check.username);
    await connectionManager.connect(check.username, {
      bridgeUrl: bridgeUrl || null,
      bridgeSource: 'settings',
      userInitiated: true,
    });
    setConnectBusy(false);
    const snap = connectionManager.getSnapshot();
    if (snap.state === 'TIKTOK_CONNECTED') {
      showToast(language === 'ar' ? `متصل بـ TikTok (@${snap.username})` : language === 'fr' ? `Connecté à TikTok (@${snap.username})` : `Connected to TikTok (@${snap.username})`, 'success');
    } else if (isBusyState(snap.state)) {
      showToast(language === 'ar' ? `جارٍ الاتصال… ${snap.state}` : language === 'fr' ? `Connexion… ${snap.state}` : `Connecting… ${snap.state}`, 'success');
    } else {
      const detail = localizeConnectionDetail(snap, language);
      showToast(`${snap.state}${detail ? ` — ${detail}` : ''}`, 'error');
    }
  };

  const handleReconnect = async () => {
    if (connectBusy) return;
    setConnectBusy(true);
    await connectionManager.reconnect();
    setConnectBusy(false);
    const snap = connectionManager.getSnapshot();
    showToast(
      snap.state === 'TIKTOK_CONNECTED'
        ? language === 'ar' ? 'أُعيد الاتصال بـ TikTok' : language === 'fr' ? 'Reconnecté à TikTok' : 'Reconnected to TikTok'
        : `${snap.state}${localizeConnectionDetail(snap, language) ? ` — ${localizeConnectionDetail(snap, language)}` : ''}`,
      snap.state === 'TIKTOK_CONNECTED' || isBusyState(snap.state) ? 'success' : 'error',
    );
  };

  const handleGoogleButton = () => {
    if (account.isGoogleAuth) {
      signOutGoogle();
      return;
    }
    signInWithGoogle(() => {
      showToast(
        language === 'ar'
          ? 'أضف Google Client ID في صفحة الحساب لتفعيل الدخول'
          : language === 'fr'
            ? 'Ajoutez votre Google Client ID dans le Compte pour activer la connexion'
            : 'Add your Google Client ID in Account to enable sign-in',
        'error'
      );
      navigate('/account');
    });
  };

  const handleManualSync = async () => {
    if (!googleAccessToken) {
      signInWithGoogle(() => navigate('/account'));
      return;
    }
    const ok = await syncToCloud();
    showToast(
      ok
        ? language === 'ar'
          ? 'تمت مزامنة الإعدادات مع Google Drive'
          : language === 'fr'
            ? 'Paramètres synchronisés avec Google Drive'
            : 'Settings synced to Google Drive'
        : language === 'ar'
          ? 'تعذّرت المزامنة'
          : language === 'fr'
            ? 'Échec de la synchronisation'
            : 'Sync failed',
      ok ? 'success' : 'error'
    );
  };

  const handleExport = () => {
    const data = exportAllData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dzoverlay-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.common.backupExported, 'success');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importAllData(String(reader.result || ''));
      showToast(ok ? t.common.backupImported : t.common.backupError, ok ? 'success' : 'error');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="sticky top-0 z-20 bg-[#0C0C0F]/90 backdrop-blur-md border-b border-[#1F1F26] px-3 sm:px-5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Mobile Menu + Language Switcher + Status */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t.common.menu}
            className="lg:hidden p-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-zinc-200 hover:text-white"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Language Switcher AR | EN | FR */}
          <div className="flex items-center rounded-lg bg-[#18181E] border border-[#1F1F26] p-0.5 text-[11px] font-bold">
            {(['ar', 'en', 'fr'] as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-2 py-1 rounded-md uppercase transition-colors ${
                  language === lang
                    ? 'bg-[#E50914] text-white shadow-crimson-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          {/* Connection Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-[#22C55E] shadow-[0_0_8px_#22C55E]'
                  : connectionStatus === 'connecting'
                  ? 'bg-[#F5B700] animate-pulse'
                  : 'bg-[#EF4444]'
              }`}
            />
            <span
              className={
                connectionStatus === 'connected'
                  ? 'text-[#22C55E] font-medium'
                  : connectionStatus === 'connecting'
                  ? 'text-[#F5B700] font-medium'
                  : 'text-[#EF4444] font-medium'
              }
            >
              {connection.state === 'TIKTOK_CONNECTED' ? t.common.connected : busyState ? t.common.connecting : connection.state}
            </span>
          </div>
        </div>

        {/* Center: @username + Connect/Disconnect */}
        <div className="flex items-center gap-2 flex-1 max-w-md min-w-[200px]">
          <input
            type="text"
            dir="ltr"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleToggleConnection()}
            placeholder={t.common.usernamePlaceholder}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
          />
          <button
            type="button"
            onClick={handleToggleConnection}
            disabled={connectBusy || busyState}
            title={localizeConnectionDetail(connection, language) ?? connection.state}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 disabled:opacity-60 ${
              connectionStatus === 'connected'
                ? 'bg-[#23232A] hover:bg-red-950/60 border border-[#EF4444]/40 text-[#EF4444]'
                : 'bg-[#E50914] hover:bg-[#FF1E2D] text-white shadow-crimson-sm'
            }`}
          >
            {connectBusy || busyState ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.common.connecting}</span>
              </>
            ) : connection.state !== 'DISCONNECTED' ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>{t.common.disconnect}</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>{t.common.connect}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleReconnect}
            disabled={connectBusy || !usernameInput.trim()}
            title={language === 'ar' ? 'إعادة الاتصال' : language === 'fr' ? 'Reconnecter' : 'Reconnect'}
            aria-label={language === 'ar' ? 'إعادة الاتصال' : language === 'fr' ? 'Reconnecter' : 'Reconnect'}
            className="p-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-zinc-300 hover:text-white disabled:opacity-50 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Live Counters + Backup + Cloud Sync + Google Auth */}
        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-zinc-300">
            <span className="flex items-center gap-1" title={t.common.viewers}>
              <Eye className="w-3.5 h-3.5 text-[#E50914]" />
              {liveStats.viewers?.toLocaleString() ?? 'N/A'}
            </span>
            <span className="flex items-center gap-1" title={t.common.likes}>
              <Heart className="w-3.5 h-3.5 text-[#FF1E2D]" />
              {liveStats.likes?.toLocaleString() ?? 'N/A'}
            </span>
            <span className="flex items-center gap-1" title={t.common.followers}>
              <Users className="w-3.5 h-3.5 text-[#9333EA]" />
              {liveStats.followers?.toLocaleString() ?? 'N/A'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleExport}
            title={t.common.exportBackup}
            className="p-2 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-zinc-300 hover:text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={t.common.importBackup}
            className="p-2 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-zinc-300 hover:text-white transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />

          {account.isGoogleAuth && (
            <button
              type="button"
              onClick={handleManualSync}
              title={language === 'ar' ? 'مزامنة مع Google Drive' : language === 'fr' ? 'Synchroniser avec Google Drive' : 'Sync to Google Drive'}
              className="p-2 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-zinc-300 hover:text-white transition-colors"
            >
              {cloudSyncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-[#F5B700] animate-spin" />
              ) : (
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    cloudSyncStatus === 'synced'
                      ? 'text-[#22C55E]'
                      : cloudSyncStatus === 'error'
                      ? 'text-[#EF4444]'
                      : 'text-zinc-400'
                  }`}
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleGoogleButton}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-medium text-zinc-100 transition-colors"
          >
            {account.isGoogleAuth ? (
              <>
                {account.avatar ? (
                  <img
                    src={account.avatar}
                    alt={account.name}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">{account.name}</span>
                <LogOut className="w-3 h-3 text-zinc-400" />
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-[#E50914]" />
                <span className="hidden sm:inline">{t.common.signInGoogle}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
