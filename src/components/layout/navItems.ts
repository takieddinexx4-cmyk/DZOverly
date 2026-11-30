import {
  User,
  Radio,
  Layers,
  History,
  BarChart3,
  Crown,
  Target,
  Zap,
  Gift,
  Volume2,
  MessageSquare,
  Bot,
  Music,
  Trophy,
  Share2,
  Gamepad2,
  LayoutGrid,
  LucideIcon,
} from 'lucide-react';
import { Translations } from '../../i18n';

export interface NavItemConfig {
  id: keyof Translations['nav'];
  path: string;
  icon: LucideIcon;
  isNew?: boolean;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'account', path: '/account', icon: User },
  { id: 'liveRoom', path: '/live-room', icon: Radio, isNew: true },
  { id: 'overlays', path: '/overlays', icon: Layers },
  { id: 'latestEvents', path: '/events', icon: History },
  { id: 'statistics', path: '/stats', icon: BarChart3 },
  { id: 'top', path: '/top', icon: Crown },
  { id: 'goals', path: '/goals', icon: Target },
  { id: 'actions', path: '/actions', icon: Zap },
  { id: 'streamlabs', path: '/streamlabs', icon: Gift },
  { id: 'tts', path: '/tts', icon: Volume2 },
  { id: 'comments', path: '/comments', icon: MessageSquare },
  { id: 'botChat', path: '/bot-chat', icon: Bot },
  { id: 'musicPlayer', path: '/music', icon: Music },
  { id: 'supporters', path: '/supporters', icon: Trophy },
  { id: 'socialMedia', path: '/social', icon: Share2 },
  { id: 'challenges', path: '/challenges', icon: Gamepad2 },
  { id: 'linkScenes', path: '/link-scenes', icon: LayoutGrid },
];
