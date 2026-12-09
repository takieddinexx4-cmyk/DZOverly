import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { DEFAULT_GOOGLE_CLIENT_ID } from '../config/google';
import {
  fetchGoogleUserProfile,
  loadConfigFromGoogleDrive,
  saveConfigToGoogleDrive,
} from '../utils/googleCloudSync';
import { useToast } from '../components/ui/ToastProvider';

interface GoogleOAuthWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (cfg: {
          client_id: string;
          scope: string;
          callback: (resp: { access_token?: string; error?: string }) => void;
        }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        revoke?: (token: string, cb?: () => void) => void;
      };
    };
  };
}

export function useGoogleAuth() {
  const {
    language,
    googleClientId,
    googleAccessToken,
    setAccount,
    setGoogleAccessToken,
    setCloudSyncStatus,
    setLastCloudSyncAt,
    exportAllData,
    importAllData,
  } = useAppStore();
  const { showToast } = useToast();

  const syncToCloud = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || useAppStore.getState().googleAccessToken;
      if (!token) return false;
      setCloudSyncStatus('syncing');
      try {
        await saveConfigToGoogleDrive(token, exportAllData());
        setCloudSyncStatus('synced');
        setLastCloudSyncAt(new Date().toISOString());
        return true;
      } catch {
        setCloudSyncStatus('error');
        return false;
      }
    },
    [exportAllData, setCloudSyncStatus, setLastCloudSyncAt]
  );

  const restoreFromCloud = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || useAppStore.getState().googleAccessToken;
      if (!token) return false;
      setCloudSyncStatus('syncing');
      try {
        const cloudJson = await loadConfigFromGoogleDrive(token);
        if (cloudJson) {
          const ok = importAllData(cloudJson);
          if (ok) {
            setCloudSyncStatus('synced');
            setLastCloudSyncAt(new Date().toISOString());
            return true;
          }
        }
        setCloudSyncStatus('idle');
        return false;
      } catch {
        setCloudSyncStatus('error');
        return false;
      }
    },
    [importAllData, setCloudSyncStatus, setLastCloudSyncAt]
  );

  const signInWithGoogle = useCallback(
    (onMissingClientId?: () => void) => {
      const effectiveClientId = (DEFAULT_GOOGLE_CLIENT_ID || googleClientId || '').trim();
      if (!effectiveClientId) {
        if (onMissingClientId) {
          onMissingClientId();
        } else {
          showToast(
            language === 'ar'
              ? 'أضف Google Client ID أولاً من صفحة الحساب'
              : 'Please configure your Google Client ID in Account first',
            'error'
          );
        }
        return;
      }

      const win = window as unknown as GoogleOAuthWindow;
      if (!win.google?.accounts?.oauth2) {
        showToast(
          language === 'ar'
            ? 'جاري تحميل خدمة Google، أعد المحاولة بعد ثوانٍ'
            : 'Google Sign-In script is still loading, please retry',
          'error'
        );
        return;
      }

      const client = win.google.accounts.oauth2.initTokenClient({
        client_id: effectiveClientId,
        scope: 'profile email https://www.googleapis.com/auth/drive.appdata',
        callback: async (resp) => {
          if (resp.error || !resp.access_token) {
            showToast(
              language === 'ar' ? 'تم إلغاء تسجيل الدخول بـ Google' : 'Google sign-in cancelled',
              'error'
            );
            return;
          }

          const token = resp.access_token;
          setGoogleAccessToken(token);
          setCloudSyncStatus('syncing');

          try {
            const profile = await fetchGoogleUserProfile(token);
            const cloudJson = await loadConfigFromGoogleDrive(token);

            if (cloudJson) {
              importAllData(cloudJson);
            }

            setAccount({
              isGoogleAuth: true,
              name: profile.name,
              email: profile.email,
              avatar: profile.picture,
            });

            if (!cloudJson) {
              await saveConfigToGoogleDrive(token, useAppStore.getState().exportAllData());
            }

            setCloudSyncStatus('synced');
            setLastCloudSyncAt(new Date().toISOString());
            showToast(
              language === 'ar'
                ? cloudJson
                  ? `مرحباً ${profile.name} — تم استرجاع إعداداتك من Google!`
                  : `مرحباً ${profile.name} — تم ربط حسابك وحفظ الإعدادات!`
                : cloudJson
                ? `Welcome ${profile.name} — settings restored from Google!`
                : `Welcome ${profile.name} — settings synced to Google!`,
              'success'
            );
          } catch {
            setCloudSyncStatus('error');
            showToast(
              language === 'ar'
                ? 'تم الدخول لكن تعذرت المزامنة مع Google Drive'
                : 'Signed in, but Google Drive sync failed',
              'error'
            );
          }
        },
      });

      client.requestAccessToken({ prompt: 'consent' });
    },
    [
      googleClientId,
      importAllData,
      language,
      setAccount,
      setCloudSyncStatus,
      setGoogleAccessToken,
      setLastCloudSyncAt,
      showToast,
    ]
  );

  const signOutGoogle = useCallback(() => {
    const win = window as unknown as GoogleOAuthWindow;
    if (googleAccessToken && win.google?.accounts?.oauth2?.revoke) {
      win.google.accounts.oauth2.revoke(googleAccessToken);
    }
    setGoogleAccessToken('');
    setCloudSyncStatus('idle');
    setAccount({
      isGoogleAuth: false,
      name: 'DZ Streamer',
      email: 'local@dzoverlay.app',
      avatar: '',
    });
    showToast(
      language === 'ar' ? 'تم تسجيل الخروج من حساب Google' : 'Signed out of Google',
      'success'
    );
  }, [googleAccessToken, language, setAccount, setCloudSyncStatus, setGoogleAccessToken, showToast]);

  return {
    signInWithGoogle,
    signOutGoogle,
    syncToCloud,
    restoreFromCloud,
  };
}
