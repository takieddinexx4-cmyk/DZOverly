export type WidgetCategoryId =
  | 'alerts'
  | 'leaderboards'
  | 'gaming'
  | 'battles'
  | 'goals'
  | 'social'
  | 'chat'
  | 'premium3d'
  | 'streamInfo'
  | 'interactive';

export type DesignCollectionId =
  | 'ice' | 'cyber' | 'luxury' | 'glass' | 'esports' | 'elemental' | 'minimal' | 'fantasy'
  // Reference-design collections (Royal Gold / Ice Dragon / …):
  | 'royalGold' | 'iceDragon' | 'purpleNeon' | 'pinkLove' | 'phoenixFire'
  | 'luxuryBlack' | 'diamondBlue' | 'fantasyKingdom' | 'minimalGlass';

/** Template kind — the event/purpose a template is built for. */
export type TemplateKind =
  | 'follow' | 'gift' | 'like' | 'welcome' | 'join' | 'vip' | 'member' | 'topSupporters'
  | 'leaderboard' | 'giftGoal' | 'heartMeGoal' | 'donationGoal' | 'counter' | 'social' | 'timer'
  | 'commentHighlight'
  | 'gamingHud' | 'fx' | 'custom';

export type EntranceAnim = 'pop' | 'slideUp' | 'slideLeft' | 'zoomSpin' | 'glitch';
export type IdleAnim = 'none' | 'float' | 'pulse' | 'shimmer' | 'tilt3d';

export interface LibraryWidgetSettings {
  // Visual
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgOpacity: number;
  blur: number;
  borderRadius: number;
  glowIntensity: number;
  fontSize: number;
  // Layout
  scale: number;
  rotation: number;
  padding: number;
  align: 'left' | 'center' | 'right';
  // Animation
  entrance: EntranceAnim;
  idle: IdleAnim;
  speed: number;
  particles: boolean;
  // Content
  title: string;
  subtitle: string;
  username: string;
  value: number;
  target: number;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  // Audio
  soundEnabled: boolean;
  soundType: 'like' | 'follow' | 'gift' | 'bigGift' | 'coin' | 'firework' | 'share' | 'rank';
  volume: number;
  // Engine / studio extensions
  fontFamily: string;
  displayDurationMs: number;
  offsetX: number;
  offsetY: number;
  avatarShape: 'circle' | 'square' | 'rounded';
  showAvatar: boolean;
  /** Text position as % of frame width (x) / frame height (y); 0 = measured centre. */
  textOffsetXPct: number;
  textOffsetYPct: number;
  /** Text alignment inside the measured text zone. */
  textAlign: 'center' | 'start' | 'end';
  /** Leaderboard metric for ranking widgets (DZ-05/DZ-06). */
  leaderboardMetric: 'giftValue' | 'likeCount';
  /** DZ-10 streamer social accounts, one per line:
   *  `Platform:@handle` or `Platform|Display Name|@handle`. */
  socialAccounts: string;
  /** DZ-13 configured game title shown on the gaming HUD. */
  gameTitle: string;
  /** DZ-13 configured stream status shown on the gaming HUD. */
  streamStatus: string;
}

export interface LibraryWidgetDef {
  id: string;
  name: string;
  nameAr: string;
  category: WidgetCategoryId;
  collection: DesignCollectionId;
  variant: string;
  icon: string;
  tags: string[];
  popular?: boolean;
  isNew?: boolean;
  kind?: TemplateKind;
  defaults: Partial<LibraryWidgetSettings>;
}

export interface SimLeader { name: string; avatarUrl?: string; userId?: string; pts: number }

export interface SimEventState {
  pulseKey: number;
  lastUser: string;
  lastMessage: string;
  valueDelta: number;
  teamADelta: number;
  teamBDelta: number;
  paused: boolean;
  /** Real event user (avatar/displayName) when driven by the engine. */
  avatarUrl?: string;
  displayName?: string;
  userId?: string;
  simulated?: boolean;
  /** true in OBS live views: no sample names/leaders are invented. */
  live?: boolean;
  leaders?: SimLeader[];
  /** Real follower count when the provider supplies one; never invented. */
  followerCount?: number;
  /** Real gift data when supplied by the event; never invented. */
  giftName?: string;
  giftCount?: number;
  /** Total gift value in coins when supplied. */
  giftCoins?: number;
  giftImageUrl?: string;
  /** Real event kind driving the reaction (follow/like/subscribe/gift…)
   *  when supplied by the provider/simulator; never invented. */
  eventType?: string;
  /** Real gift coins accumulated this session (goal widgets, DZ-07);
   *  only summed from gift events carrying a real coin value. */
  giftTotal?: number;
  /** Real hearts accumulated this session (DZ-08): like amount +
   *  1 per subscription/member; never invented. */
  likeTotal?: number;
  /** Real accumulated/coalesced like count of the current like event
   *  (DZ-17); set only when the provider supplies an amount. */
  likeCount?: number;
  /** Real new follows accumulated this session (DZ-09); reset when an
   *  authoritative followerCount arrives so follows never double-count. */
  followTotal?: number;
  /** Latest/highlighted REAL chat comment (DZ-12), set only on chat
   *  events with the author's real avatar/name/message; other event
   *  types never replace it. Simulated comments carry simulated:true. */
  comment?: {
    id?: string;
    displayName: string;
    username: string;
    avatarUrl?: string;
    userId?: string;
    text: string;
    simulated?: boolean;
  };
}

export const BASE_WIDGET_SETTINGS: LibraryWidgetSettings = {
  primaryColor: '#E50914',
  secondaryColor: '#9333EA',
  accentColor: '#F5B700',
  bgOpacity: 82,
  blur: 10,
  borderRadius: 16,
  glowIntensity: 70,
  fontSize: 15,
  scale: 1,
  rotation: 0,
  padding: 16,
  align: 'center',
  entrance: 'pop',
  idle: 'shimmer',
  speed: 1,
  particles: true,
  title: 'DZOverlay Widget',
  subtitle: 'Live Interactive Stream Element',
  username: '@dz_king',
  value: 74,
  target: 100,
  teamAName: 'Team Crimson',
  teamBName: 'Team Cyber',
  teamAScore: 1450,
  teamBScore: 1290,
  soundEnabled: true,
  soundType: 'gift',
  volume: 85,
  fontFamily: 'inherit',
  displayDurationMs: 5000,
  offsetX: 0,
  offsetY: 0,
  avatarShape: 'circle',
  showAvatar: true,
  textOffsetXPct: 0,
  textOffsetYPct: 0,
  textAlign: 'center',
  leaderboardMetric: 'giftValue',
  socialAccounts: '',
  gameTitle: '',
  streamStatus: '',
};
