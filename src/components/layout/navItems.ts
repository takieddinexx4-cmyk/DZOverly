import React from 'react';
import {
  DZAccountIcon,
  DZLiveRoomIcon,
  DZOverlaysIcon,
  DZLibraryIcon,
  DZEventsIcon,
  DZStatsIcon,
  DZTopIcon,
  DZGoalsIcon,
  DZActionsIcon,
  DZStreamlabsIcon,
  DZTTSIcon,
  DZCommentsIcon,
  DZBotChatIcon,
  DZMusicIcon,
  DZSupportersIcon,
  DZSocialIcon,
  DZChallengesIcon,
  DZLinkScenesIcon,
} from '../icons/DZIconSet';
import { Translations } from '../../i18n';
import { Activity } from 'lucide-react';

export interface NavItemConfig {
  id: keyof Translations['nav'];
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'account', path: '/account', icon: DZAccountIcon },
  { id: 'liveRoom', path: '/live-room', icon: DZLiveRoomIcon },
  { id: 'overlays', path: '/overlays', icon: DZOverlaysIcon },
  { id: 'widgetLibrary', path: '/widget-library', icon: DZLibraryIcon },
  { id: 'latestEvents', path: '/events', icon: DZEventsIcon },
  { id: 'statistics', path: '/stats', icon: DZStatsIcon },
  { id: 'top', path: '/top', icon: DZTopIcon },
  { id: 'goals', path: '/goals', icon: DZGoalsIcon },
  { id: 'actions', path: '/actions', icon: DZActionsIcon },
  { id: 'streamlabs', path: '/streamlabs', icon: DZStreamlabsIcon },
  { id: 'tts', path: '/tts', icon: DZTTSIcon },
  { id: 'comments', path: '/comments', icon: DZCommentsIcon },
  { id: 'botChat', path: '/bot-chat', icon: DZBotChatIcon },
  { id: 'musicPlayer', path: '/music', icon: DZMusicIcon },
  { id: 'supporters', path: '/supporters', icon: DZSupportersIcon },
  { id: 'socialMedia', path: '/social', icon: DZSocialIcon },
  { id: 'challenges', path: '/challenges', icon: DZChallengesIcon },
  { id: 'linkScenes', path: '/link-scenes', icon: DZLinkScenesIcon },
  { id: 'diagnostics', path: '/diagnostics', icon: Activity },
];
