import React, { useRef, useState } from 'react';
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
  UserCheck,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Language, translations } from '../../i18n';
import { useToast } from '../ui/ToastProvider';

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
    setConnectionStatus,
    liveStats,
    account,
    setAccount,
    exportAllData,
    importAllData,
  } = useAppStore();

  const t = translations[language];
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [usernameInput, setUsernameInput] = useState(tiktokUsername);

  const handleToggleConnection = () => {
    const clean = usernameInput.replace(/^@+/, '').trim();
    if (connectionStatus === 'connected') {
      setConnectionStatus('disconnected');
      return;
    }
    if (!clean) {
      showToast(t.common.enterUsernameFirst, 'error');
      return;
    }
    setTiktokUsername(clean);
    setConnectionStatus('connecting');
    setTimeout(() => {
      setConnectionStatus('connected');
      showToast(`${t.common.connected}: @${clean}`, 'success');
    }, 600);
  };

  const handleGoogleAuth = () => {
    if (account.isGoogleAuth) {
      setAccount({
        isGoogleAuth: false,
        name: 'DZ Streamer',
        email: 'local@dzoverlay.app',
        avatar: '',
      });
      return;
    }

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const win = window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (cfg: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string }) => void;
            }) => { requestAccessToken: () => void };
          };
        };
      };
    };

    if (clientId && win.google?.accounts?.oauth2) {
      const client = win.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'profile email',
        callback: async (resp) => {
          if (resp.access_token) {
            try {
              const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${resp.access_token}` },
              });
              const profile = await res.json();
              setAccount({
                isGoogleAuth: true,
                name: profile.name || 'Google User',
                email: profile.email || '',
                avatar: profile.picture || '',
              });
            } catch {
              setAccount({ isGoogleAuth: true, name: 'Google Streamer' });
            }
          }
        },
      });
      client.requestAccessToken();
    } else {
      // Automatic local account mode when VITE_GOOGLE_CLIENT_ID is not configured
      setAccount({
        isGoogleAuth: true,
        name: tiktokUsername ? `@${tiktokUsername}` : 'DZ Creator (Local)',
        email: 'creator@dzoverlay.local',
      });
      showToast(t.common.localAccount, 'success');
    }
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
              {t.common[connectionStatus]}
            </span>
          </div>
        </div>

        {/* Center: @username + Connect/Disconnect */}
        <div className="flex items-center gap-2 flex-1 max-w-md min-w-[210px]">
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 ${
              connectionStatus === 'connected'
                ? 'bg-[#23232A] hover:bg-red-950/60 border border-[#EF4444]/40 text-[#EF4444]'
                : 'bg-[#E50914] hover:bg-[#FF1E2D] text-white shadow-crimson-sm'
            }`}
          >
            {connectionStatus === 'connected' ? (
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
        </div>

        {/* Right: Live Counters + Backup + Google Auth */}
        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs text-zinc-300">
            <span className="flex items-center gap-1" title={t.common.viewers}>
              <Eye className="w-3.5 h-3.5 text-[#E50914]" />
              {liveStats.viewers}
            </span>
            <span className="flex items-center gap-1" title={t.common.likes}>
              <Heart className="w-3.5 h-3.5 text-[#FF1E2D]" />
              {liveStats.likes}
            </span>
            <span className="flex items-center gap-1" title={t.common.followers}>
              <Users className="w-3.5 h-3.5 text-[#9333EA]" />
              {liveStats.followers}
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

          <button
            type="button"
            onClick={handleGoogleAuth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] hover:bg-[#23232A] border border-[#1F1F26] text-xs font-medium text-zinc-100 transition-colors"
          >
            {account.isGoogleAuth ? (
              <>
                <UserCheck className="w-3.5 h-3.5 text-[#22C55E]" />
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
