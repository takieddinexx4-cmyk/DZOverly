import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Language, getDirection } from '../i18n';
import { PlanId } from '../config/pricing';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface WidgetConfig {
  accentColor: string;
  fontSize: number;
  duration: number;
  showAvatar: boolean;
  soundEnabled: boolean;
  animationStyle: 'pop' | 'slide' | 'neon';
  customLabel: string;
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
  viewers: number;
  likes: number;
  followers: number;
  diamonds: number;
}

export interface AppState {
  language: Language;
  tiktokUsername: string;
  connectionStatus: ConnectionStatus;
  liveStats: LiveStats;
  account: UserAccount;
  widgets: Record<string, WidgetConfig>;
  actionsEnabled: boolean;
  actions: ActionRule[];
  screens: ScreenConfig[];
  scenes: LinkScene[];

  setLanguage: (lang: Language) => void;
  setTiktokUsername: (username: string) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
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
      connectionStatus: 'disconnected',
      liveStats: {
        viewers: 0,
        likes: 0,
        followers: 0,
        diamonds: 0,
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

      setLanguage: (lang) => {
        document.documentElement.lang = lang;
        document.documentElement.dir = getDirection(lang);
        set({ language: lang });
      },

      setTiktokUsername: (username) => set({ tiktokUsername: username.replace(/^@+/, '').trim() }),

      setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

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

      deleteScene: (id) =>
        set((state) => ({ scenes: state.scenes.filter((s) => s.id !== id) })),

      exportAllData: () => {
        const s = get();
        const payload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          language: s.language,
          tiktokUsername: s.tiktokUsername,
          account: s.account,
          widgets: s.widgets,
          actionsEnabled: s.actionsEnabled,
          actions: s.actions,
          screens: s.screens,
          scenes: s.scenes,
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
            account: { ...state.account, ...parsed.account },
            widgets: parsed.widgets ?? state.widgets,
            actionsEnabled: parsed.actionsEnabled ?? state.actionsEnabled,
            actions: Array.isArray(parsed.actions) ? parsed.actions : state.actions,
            screens: Array.isArray(parsed.screens) ? parsed.screens : state.screens,
            scenes: Array.isArray(parsed.scenes) ? parsed.scenes : state.scenes,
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
      onRehydrateStorage: () => (state) => {
        if (state?.language) {
          document.documentElement.lang = state.language;
          document.documentElement.dir = getDirection(state.language);
        }
      },
    }
  )
);
