import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/ToastProvider';
import { AccountPage } from './pages/AccountPage';
import { OverlaysPage } from './pages/OverlaysPage';
import { TopRankingsPage } from './pages/TopRankingsPage';
import { GoalsPage } from './pages/GoalsPage';
import { SocialMediaPage } from './pages/SocialMediaPage';
import { LiveRoomPage } from './pages/LiveRoomPage';
import { ActionsPage } from './pages/ActionsPage';
import { TTSPage } from './pages/TTSPage';
import { StatsPage } from './pages/StatsPage';
import { LinkScenesPage } from './pages/LinkScenesPage';
import { EventsPage } from './pages/EventsPage';
import { CommentsPage } from './pages/CommentsPage';
import { BotChatPage } from './pages/BotChatPage';
import { MusicPlayerPage } from './pages/MusicPlayerPage';
import { SupportersPage } from './pages/SupportersPage';
import { ChallengesPage } from './pages/ChallengesPage';
import { StreamlabsPage } from './pages/StreamlabsPage';
import { ObsWidgetView } from './pages/obs/ObsWidgetView';
import { ObsSceneView } from './pages/obs/ObsSceneView';
import { WidgetLibraryPage } from './pages/WidgetLibraryPage';
import { ObsLibraryWidgetView } from './pages/obs/ObsLibraryWidgetView';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { useConnectionSync } from './connection/useConnectionSync';
import { useAppStore } from './store/useAppStore';
import { saveConfigToGoogleDrive } from './utils/googleCloudSync';
import { getDirection } from './i18n';

export const App: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const googleAccessToken = useAppStore((s) => s.googleAccessToken);
  const tiktokUsername = useAppStore((s) => s.tiktokUsername);
  const widgets = useAppStore((s) => s.widgets);
  const actions = useAppStore((s) => s.actions);
  const screens = useAppStore((s) => s.screens);
  const scenes = useAppStore((s) => s.scenes);
  const accountPlan = useAppStore((s) => s.account.plan);
  useConnectionSync();

  useEffect(() => {
    if (!googleAccessToken) return;
    const timer = setTimeout(async () => {
      const state = useAppStore.getState();
      state.setCloudSyncStatus('syncing');
      try {
        await saveConfigToGoogleDrive(googleAccessToken, state.exportAllData());
        state.setCloudSyncStatus('synced');
        state.setLastCloudSyncAt(new Date().toISOString());
      } catch {
        state.setCloudSyncStatus('error');
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [googleAccessToken, language, tiktokUsername, widgets, actions, screens, scenes, accountPlan]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = getDirection(language);
  }, [language]);

  return (
    <ToastProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/overlays" replace />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/live-room" element={<LiveRoomPage />} />
          <Route path="/overlays" element={<OverlaysPage />} />
          <Route path="/widget-library" element={<WidgetLibraryPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/top" element={<TopRankingsPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/actions" element={<ActionsPage />} />
          <Route path="/streamlabs" element={<StreamlabsPage />} />
          <Route path="/tts" element={<TTSPage />} />
          <Route path="/comments" element={<CommentsPage />} />
          <Route path="/bot-chat" element={<BotChatPage />} />
          <Route path="/music" element={<MusicPlayerPage />} />
          <Route path="/supporters" element={<SupportersPage />} />
          <Route path="/social" element={<SocialMediaPage />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/link-scenes" element={<LinkScenesPage />} />
          <Route path="/diagnostics" element={<DiagnosticsPage />} />

          {/* Transparent OBS Browser Source Routes */}
          <Route path="/widgets/lib/:widgetId" element={<ObsLibraryWidgetView />} />
          <Route path="/widgets/:type" element={<ObsWidgetView />} />
          <Route path="/scene" element={<ObsSceneView />} />

          <Route path="/widgets/*" element={<ObsLibraryWidgetView />} />
          <Route path="*" element={<Navigate to="/overlays" replace />} />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
};

export default App;
