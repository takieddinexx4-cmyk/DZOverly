import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Language, getDirection } from '../i18n';
import { PlanId } from '../config/pricing';
import { LibraryWidgetSettings } from '../widget-library/types';
import {
  cleanUsername,
  initialSnapshot,
  normalizeBridgeUrl,
  type ConnectionSnapshot,
  type RealSessionStats,
} from '../connection/connectionCore';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';
export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface WidgetConfig {
  accentColor: string;
  fontSize: number;
  duration: number;
  showAvatar: boolean;
  soundEnabled: boolean;
  animationStyle: 'pop' | 'slide' | 'neon';
  customLabel: string;
  nameSize?: number;
  messageSize?: number;
  nameColor?: string;
  messageColor?: string;
  hueRotate?: number;
  fontFamily?: string;
  theme?: string;
  direction?: 'left' | 'right';
  showTotal?: boolean;
}

export interface ActionRule {
  id: string;
  name: string;
  trigger: 'gift' | 'follow' | 'like' | 'share' | 'comment';
  effect: 'image' | 'video' | 'sound' | 'tts' | 'scene' | 'hotkey';
  screen: 1 | 2 | 3 | 4 | 5;
  cooldown: number;
  enabled: boolean;
  payload: string;
}

export interface ScreenConfig {
  screen: 1 | 2 | 3 | 4 | 5;
  respectScreen: boolean;
  maxQueue: number;
}

export interface SceneWidgetItem {
  id: string;
  widgetType: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LinkScene {
  id: string;
  name: string;
  resolution: '1920x1080' | '1080x1920';
  items: SceneWidgetItem[];
}

export interface UserAccount {
  uid: string;
  name: string;
  email: string;
  avatar: string;
  plan: PlanId;
  isGoogleAuth: boolean;
}

export interface LiveStats {
  /** null = Not Available (never invented). */
  viewers: number | null;
  likes: number | null;
  followers: number | null;
  diamonds: number | null;
}

export interface AppState {
  language: Language;
  tiktokUsername: string;
  connectionEnabled: boolean;
  connectionStatus: ConnectionStatus;
  /** Explicit bridge URL from settings; '' = not configured. Only an
   *  explicitly configured bridge is carried into OBS links. */
  bridgeUrl: string;
  /** Live snapshot from the central Connection Manager (not persisted). */
  connection: ConnectionSnapshot;
  /** Real-events-only session aggregates (not persisted). */
  realStats: RealSessionStats | null;
  liveStats: LiveStats;
  account: UserAccount;
  widgets: Record<string, WidgetConfig>;
  actionsEnabled: boolean;
  actions: ActionRule[];
  screens: ScreenConfig[];
  scenes: LinkScene[];
  googleClientId: string;
  googleAccessToken: string;
  cloudSyncStatus: CloudSyncStatus;
  lastCloudSyncAt: string | null;
  librarySettings: Record<string, Partial<LibraryWidgetSettings>>;
  favoriteWidgetIds: string[];
  recentWidgetIds: string[];

  setLanguage: (lang: Language) => void;
  setTiktokUsername: (username: string) => void;
  setConnectionEnabled: (enabled: boolean) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setBridgeUrl: (url: string) => void;
  setConnectionSnapshot: (snapshot: ConnectionSnapshot, realStats: RealSessionStats | null) => void;
  updateLiveStats: (partial: Partial<LiveStats>) => void;
  setAccount: (partial: Partial<UserAccount>) => void;
  setPlan: (plan: PlanId) => void;
  updateWidgetConfig: (widgetId: string, partial: Partial<WidgetConfig>) => void;
  resetWidgetConfig: (widgetId: string) => void;
  setActionsEnabled: (enabled: boolean) => void;
  addAction: (action: ActionRule) => void;
  removeAction: (id: string) => void;
  updateScreenConfig: (screen: 1 | 2 | 3 | 4 | 5, partial: Partial<ScreenConfig>) => void;
  saveScene: (scene: LinkScene) => void;
  deleteScene: (id: string) => void;
  exportAllData: () => string;
  importAllData: (jsonStr: string) => boolean;
  setGoogleClientId: (clientId: string) => void;
  setGoogleAccessToken: (token: string) => void;
  setCloudSyncStatus: (status: CloudSyncStatus) => void;
  setLastCloudSyncAt: (iso: string | null) => void;
  updateLibraryWidgetSettings: (id: string, partial: Partial<LibraryWidgetSettings>) => void;
  resetLibraryWidgetSettings: (id: string) => void;
  toggleFavoriteWidget: (id: string) => void;
  markWidgetUsed: (id: string) => void;
}

const DEFAULT_WIDGET_CONFIG: WidgetConfig = {
  accentColor: '#E50914',
  fontSize: 18,
  duration: 5,
  showAvatar: true,
  soundEnabled: true,
  animationStyle: 'neon',
  customLabel: '',
};

function generateUid(): string {
  const part = () => Math.random().toString(36).substring(2, 6);
  return `dz-${part()}-${part()}-${part()}`;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      language: 'ar',
      tiktokUsername: '',
      connectionEnabled: false,
      connectionStatus: 'disconnected',
      bridgeUrl: '',
      connection: initialSnapshot(),
      realStats: null,
      liveStats: {
        viewers: null,
        likes: null,
        followers: null,
        diamonds: null,
      },
      account: {
        uid: generateUid(),
        name: 'DZ Streamer',
        email: 'local@dzoverlay.app',
        avatar: '',
        plan: 'free',
        isGoogleAuth: false,
      },
      widgets: {
        like: { ...DEFAULT_WIDGET_CONFIG, accentColor: '#E50914', customLabel: 'أرسل إعجاب' },
        follow: { ...DEFAULT_WIDGET_CONFIG, accentColor: '#9333EA', customLabel: 'شكراً على المتابعة' },
        'total-followers': { ...DEFAULT_WIDGET_CONFIG, accentColor: '#E50914', customLabel: 'إجمالي المتابعين' },
        'top-3': { ...DEFAULT_WIDGET_CONFIG, accentColor: '#F5B700' },
        fireworks: { ...DEFAULT_WIDGET_CONFIG, accentColor: '#F5B700' },
        'coin-jar': { ...DEFAULT_WIDGET_CONFIG, accentColor: '#F5B700' },
        'heart-fountain': { ...DEFAULT_WIDGET_CONFIG, accentColor: '#E50914' },
      },
      actionsEnabled: true,
      actions: [],
      screens: [
        { screen: 1, respectScreen: true, maxQueue: 10 },
        { screen: 2, respectScreen: true, maxQueue: 10 },
        { screen: 3, respectScreen: true, maxQueue: 10 },
        { screen: 4, respectScreen: true, maxQueue: 10 },
        { screen: 5, respectScreen: true, maxQueue: 10 },
      ],
      scenes: [
        {
          id: 'main-scene',
          name: 'Main Stream Scene',
          resolution: '1920x1080',
          items: [],
        },
      ],
      googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
      googleAccessToken: '',
      cloudSyncStatus: 'idle',
      lastCloudSyncAt: null,
      librarySettings: {},
      favoriteWidgetIds: [],
      recentWidgetIds: [],

      setLanguage: (lang) => {
        document.documentElement.lang = lang;
        document.documentElement.dir = getDirection(lang);
        set({ language: lang });
      },

      setTiktokUsername: (username) => set({ tiktokUsername: cleanUsername(username) }),

      setConnectionEnabled: (connectionEnabled) =>
        set(connectionEnabled ? { connectionEnabled } : { connectionEnabled, connectionStatus: 'disconnected' as ConnectionStatus }),

      setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

      setBridgeUrl: (url) => set({ bridgeUrl: normalizeBridgeUrl(url) ?? '' }),

      setConnectionSnapshot: (connection, realStats) =>
        set({
          connection,
          realStats,
          connectionStatus:
            connection.state === 'TIKTOK_CONNECTED'
              ? 'connected'
              : connection.state === 'CONNECTING' ||
                  connection.state === 'RECONNECTING' ||
                  connection.state === 'BRIDGE_CONNECTED'
                ? 'connecting'
                : 'disconnected',
          connectionEnabled: connection.state !== 'DISCONNECTED',
          liveStats: {
            viewers: connection.viewers ?? realStats?.viewers ?? null,
            likes: connection.totalLikes ?? realStats?.likes ?? null,
            followers: realStats?.followers ?? null,
            diamonds: realStats ? realStats.giftCoins : null,
          },
        }),

      updateLiveStats: (partial) =>
        set((state) => ({
          liveStats: { ...state.liveStats, ...partial },
        })),

      setAccount: (partial) =>
        set((state) => ({
          account: { ...state.account, ...partial },
        })),

      setPlan: (plan) =>
        set((state) => ({
          account: { ...state.account, plan },
        })),

      updateWidgetConfig: (widgetId, partial) =>
        set((state) => ({
          widgets: {
            ...state.widgets,
            [widgetId]: {
              ...(state.widgets[widgetId] ?? DEFAULT_WIDGET_CONFIG),
              ...partial,
            },
          },
        })),

      resetWidgetConfig: (widgetId) =>
        set((state) => ({
          widgets: {
            ...state.widgets,
            [widgetId]: { ...DEFAULT_WIDGET_CONFIG },
          },
        })),

      setActionsEnabled: (actionsEnabled) => set({ actionsEnabled }),

      addAction: (action) => set((state) => ({ actions: [...state.actions, action] })),

      removeAction: (id) =>
        set((state) => ({ actions: state.actions.filter((a) => a.id !== id) })),

      updateScreenConfig: (screen, partial) =>
        set((state) => ({
          screens: state.screens.map((s) => (s.screen === screen ? { ...s, ...partial } : s)),
        })),

      saveScene: (scene) =>
        set((state) => {
          const exists = state.scenes.some((s) => s.id === scene.id);
          return {
            scenes: exists
              ? state.scenes.map((s) => (s.id === scene.id ? scene : s))
              : [...state.scenes, scene],
          };
        }),

      setGoogleClientId: (googleClientId) => set({ googleClientId: googleClientId.trim() }),
      setGoogleAccessToken: (googleAccessToken) => set({ googleAccessToken }),
      setCloudSyncStatus: (cloudSyncStatus) => set({ cloudSyncStatus }),
      setLastCloudSyncAt: (lastCloudSyncAt) => set({ lastCloudSyncAt }),

      updateLibraryWidgetSettings: (id, partial) =>
        set((state) => ({
          librarySettings: {
            ...state.librarySettings,
            [id]: { ...(state.librarySettings[id] ?? {}), ...partial },
          },
        })),

      resetLibraryWidgetSettings: (id) =>
        set((state) => {
          const next = { ...state.librarySettings };
          delete next[id];
          return { librarySettings: next };
        }),

      toggleFavoriteWidget: (id) =>
        set((state) => ({
          favoriteWidgetIds: state.favoriteWidgetIds.includes(id)
            ? state.favoriteWidgetIds.filter((x) => x !== id)
            : [...state.favoriteWidgetIds, id],
        })),

      markWidgetUsed: (id) =>
        set((state) => ({
          recentWidgetIds: [id, ...state.recentWidgetIds.filter((x) => x !== id)].slice(0, 16),
        })),

      deleteScene: (id) =>
        set((state) => ({ scenes: state.scenes.filter((s) => s.id !== id) })),

      exportAllData: () => {
        const s = get();
        const payload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          language: s.language,
          tiktokUsername: s.tiktokUsername,
          bridgeUrl: s.bridgeUrl,
          account: s.account,
          widgets: s.widgets,
          actionsEnabled: s.actionsEnabled,
          actions: s.actions,
          screens: s.screens,
          scenes: s.scenes,
          librarySettings: s.librarySettings,
          favoriteWidgetIds: s.favoriteWidgetIds,
        };
        return JSON.stringify(payload, null, 2);
      },

      importAllData: (jsonStr) => {
        try {
          const parsed = JSON.parse(jsonStr);
          if (!parsed || typeof parsed !== 'object' || !parsed.account) return false;
          set((state) => ({
            language: parsed.language ?? state.language,
            tiktokUsername: parsed.tiktokUsername ?? state.tiktokUsername,
            bridgeUrl: normalizeBridgeUrl(parsed.bridgeUrl) ?? state.bridgeUrl,
            account: { ...state.account, ...parsed.account },
            widgets: parsed.widgets ?? state.widgets,
            actionsEnabled: parsed.actionsEnabled ?? state.actionsEnabled,
            actions: Array.isArray(parsed.actions) ? parsed.actions : state.actions,
            screens: Array.isArray(parsed.screens) ? parsed.screens : state.screens,
            scenes: Array.isArray(parsed.scenes) ? parsed.scenes : state.scenes,
            librarySettings: parsed.librarySettings ?? state.librarySettings,
            favoriteWidgetIds: Array.isArray(parsed.favoriteWidgetIds)
              ? parsed.favoriteWidgetIds
              : state.favoriteWidgetIds,
          }));
          if (parsed.language) {
            document.documentElement.lang = parsed.language;
            document.documentElement.dir = getDirection(parsed.language);
          }
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'dzoverlay-storage-v1',
      partialize: (state) => ({
        language: state.language,
        tiktokUsername: state.tiktokUsername,
        bridgeUrl: state.bridgeUrl,
        account: state.account,
        widgets: state.widgets,
        actionsEnabled: state.actionsEnabled,
        actions: state.actions,
        screens: state.screens,
        scenes: state.scenes,
        googleClientId: state.googleClientId,
        lastCloudSyncAt: state.lastCloudSyncAt,
        librarySettings: state.librarySettings,
        favoriteWidgetIds: state.favoriteWidgetIds,
        recentWidgetIds: state.recentWidgetIds,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.language) {
          document.documentElement.lang = state.language;
          document.documentElement.dir = getDirection(state.language);
        }
      },
    }
  )
);
