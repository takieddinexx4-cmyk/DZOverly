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
import { useAppStore } from './store/useAppStore';
import { getDirection } from './i18n';

export const App: React.FC = () => {
  const language = useAppStore((s) => s.language);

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

          {/* Transparent OBS Browser Source Routes */}
          <Route path="/widgets/:type" element={<ObsWidgetView />} />
          <Route path="/scene" element={<ObsSceneView />} />

          <Route path="*" element={<Navigate to="/overlays" replace />} />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
};

export default App;
