import { DesignCollectionId, WidgetCategoryId } from './types';

export interface CollectionTheme {
  id: DesignCollectionId;
  name: string;
  nameAr: string;
  primary: string;
  secondary: string;
  accent: string;
  surfaceBg: string;
  borderStyle: string;
  badgeClass: string;
  patternCss?: string;
}

export const DESIGN_COLLECTIONS: Record<DesignCollectionId, CollectionTheme> = {
  ice: {
    id: 'ice',
    name: 'Ice Crystal',
    nameAr: 'كريستال جليدي',
    primary: '#38BDF8',
    secondary: '#0EA5E9',
    accent: '#E0F2FE',
    surfaceBg: 'linear-gradient(135deg, rgba(12,74,110,0.78), rgba(8,47,73,0.9))',
    borderStyle: '1.5px solid rgba(125,211,252,0.7)',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    patternCss: 'radial-gradient(circle at 20% 20%, rgba(186,230,253,0.22), transparent 55%)',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyberpunk HUD',
    nameAr: 'سايبربانك',
    primary: '#EC4899',
    secondary: '#06B6D4',
    accent: '#FACC15',
    surfaceBg: 'linear-gradient(135deg, rgba(24,8,44,0.88), rgba(6,24,42,0.92))',
    borderStyle: '1.5px solid rgba(236,72,153,0.75)',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
    patternCss:
      'linear-gradient(to right, rgba(6,182,212,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(236,72,153,0.12) 1px, transparent 1px)',
  },
  luxury: {
    id: 'luxury',
    name: 'Luxury Gold',
    nameAr: 'ذهبي فاخر',
    primary: '#F5B700',
    secondary: '#B45309',
    accent: '#FEF08A',
    surfaceBg: 'linear-gradient(135deg, rgba(28,19,4,0.92), rgba(9,9,11,0.95))',
    borderStyle: '1.5px solid rgba(245,183,0,0.75)',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    patternCss: 'radial-gradient(circle at 80% 15%, rgba(250,204,21,0.18), transparent 50%)',
  },
  glass: {
    id: 'glass',
    name: 'Frosted Glass',
    nameAr: 'زجاج ضبابي',
    primary: '#A78BFA',
    secondary: '#60A5FA',
    accent: '#FFFFFF',
    surfaceBg: 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))',
    borderStyle: '1.5px solid rgba(255,255,255,0.28)',
    badgeClass: 'bg-white/10 text-zinc-200 border-white/25',
  },
  esports: {
    id: 'esports',
    name: 'Esports Tactical',
    nameAr: 'رياضات إلكترونية',
    primary: '#E50914',
    secondary: '#FF1E2D',
    accent: '#F5B700',
    surfaceBg: 'linear-gradient(135deg, rgba(35,6,10,0.92), rgba(10,10,14,0.96))',
    borderStyle: '1.5px solid rgba(229,9,20,0.8)',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    patternCss: 'repeating-linear-gradient(-45deg, rgba(229,9,20,0.06) 0 8px, transparent 8px 16px)',
  },
  elemental: {
    id: 'elemental',
    name: 'Elemental Energy',
    nameAr: 'طاقة العناصر',
    primary: '#F97316',
    secondary: '#EF4444',
    accent: '#FDE047',
    surfaceBg: 'linear-gradient(135deg, rgba(67,20,7,0.9), rgba(24,7,14,0.94))',
    borderStyle: '1.5px solid rgba(249,115,22,0.8)',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    patternCss: 'radial-gradient(circle at 50% 100%, rgba(249,115,22,0.28), transparent 60%)',
  },
  minimal: {
    id: 'minimal',
    name: 'Clean Minimal',
    nameAr: 'بسيط',
    primary: '#F4F4F5',
    secondary: '#A1A1AA',
    accent: '#22C55E',
    surfaceBg: 'linear-gradient(135deg, rgba(24,24,27,0.9), rgba(9,9,11,0.95))',
    borderStyle: '1px solid rgba(255,255,255,0.16)',
    badgeClass: 'bg-zinc-500/20 text-zinc-200 border-zinc-400/30',
  },
  fantasy: {
    id: 'fantasy',
    name: 'Mythic Fantasy',
    nameAr: 'خيال أسطوري',
    primary: '#C084FC',
    secondary: '#9333EA',
    accent: '#F472B6',
    surfaceBg: 'linear-gradient(135deg, rgba(46,16,101,0.88), rgba(19,6,36,0.94))',
    borderStyle: '1.5px solid rgba(192,132,252,0.75)',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
    patternCss: 'radial-gradient(circle at 50% 0%, rgba(244,114,182,0.22), transparent 55%)',
  },
  royalGold: { id:'royalGold', name:'Royal Gold', nameAr:'الذهب الملكي', primary:'#F5B700', secondary:'#92400E', accent:'#FEF08A',
    surfaceBg:'linear-gradient(135deg, rgba(41,26,3,0.94), rgba(12,8,2,0.96))', borderStyle:'2px solid rgba(245,183,0,0.85)',
    badgeClass:'bg-amber-500/20 text-amber-200 border-amber-400/50', patternCss:'radial-gradient(circle at 50% 0%, rgba(250,204,21,0.25), transparent 55%)' },
  iceDragon: { id:'iceDragon', name:'Ice Dragon', nameAr:'تنين الجليد', primary:'#38BDF8', secondary:'#1D4ED8', accent:'#E0F2FE',
    surfaceBg:'linear-gradient(135deg, rgba(8,47,73,0.92), rgba(2,12,32,0.96))', borderStyle:'2px solid rgba(56,189,248,0.85)',
    badgeClass:'bg-sky-500/20 text-sky-200 border-sky-400/50', patternCss:'radial-gradient(circle at 15% 20%, rgba(125,211,252,0.3), transparent 50%)' },
  purpleNeon: { id:'purpleNeon', name:'Purple Neon', nameAr:'نيون بنفسجي', primary:'#C084FC', secondary:'#7C3AED', accent:'#F0ABFC',
    surfaceBg:'linear-gradient(135deg, rgba(46,16,101,0.92), rgba(15,5,35,0.96))', borderStyle:'2px solid rgba(192,132,252,0.85)',
    badgeClass:'bg-purple-500/20 text-purple-200 border-purple-400/50', patternCss:'radial-gradient(circle at 85% 15%, rgba(240,171,252,0.25), transparent 50%)' },
  pinkLove: { id:'pinkLove', name:'Pink Love', nameAr:'حب وردي', primary:'#EC4899', secondary:'#BE185D', accent:'#FBCFE8',
    surfaceBg:'linear-gradient(135deg, rgba(80,7,36,0.92), rgba(30,4,18,0.96))', borderStyle:'2px solid rgba(236,72,153,0.85)',
    badgeClass:'bg-pink-500/20 text-pink-200 border-pink-400/50', patternCss:'radial-gradient(circle at 50% 100%, rgba(236,72,153,0.3), transparent 60%)' },
  phoenixFire: { id:'phoenixFire', name:'Phoenix Fire', nameAr:'نار العنقاء', primary:'#F97316', secondary:'#DC2626', accent:'#FDE047',
    surfaceBg:'linear-gradient(135deg, rgba(67,20,7,0.94), rgba(25,5,5,0.96))', borderStyle:'2px solid rgba(249,115,22,0.85)',
    badgeClass:'bg-orange-500/20 text-orange-200 border-orange-400/50', patternCss:'radial-gradient(circle at 50% 110%, rgba(249,115,22,0.35), transparent 60%)' },
  luxuryBlack: { id:'luxuryBlack', name:'Luxury Black', nameAr:'أسود فاخر', primary:'#E4E4E7', secondary:'#52525B', accent:'#F5B700',
    surfaceBg:'linear-gradient(135deg, rgba(24,24,27,0.96), rgba(0,0,0,0.98))', borderStyle:'1.5px solid rgba(245,183,0,0.6)',
    badgeClass:'bg-zinc-500/20 text-zinc-100 border-zinc-400/40', patternCss:'linear-gradient(120deg, rgba(255,255,255,0.07), transparent 45%)' },
  diamondBlue: { id:'diamondBlue', name:'Diamond Blue', nameAr:'أزرق ماسي', primary:'#60A5FA', secondary:'#2563EB', accent:'#BFDBFE',
    surfaceBg:'linear-gradient(135deg, rgba(23,37,84,0.92), rgba(5,10,35,0.96))', borderStyle:'2px solid rgba(96,165,250,0.85)',
    badgeClass:'bg-blue-500/20 text-blue-200 border-blue-400/50', patternCss:'radial-gradient(circle at 80% 20%, rgba(191,219,254,0.28), transparent 50%)' },
  fantasyKingdom: { id:'fantasyKingdom', name:'Fantasy Kingdom', nameAr:'مملكة الخيال', primary:'#A78BFA', secondary:'#6D28D9', accent:'#FDE68A',
    surfaceBg:'linear-gradient(135deg, rgba(59,30,110,0.92), rgba(20,10,45,0.96))', borderStyle:'2px solid rgba(167,139,250,0.8)',
    badgeClass:'bg-violet-500/20 text-violet-200 border-violet-400/50', patternCss:'radial-gradient(circle at 20% 0%, rgba(253,230,138,0.2), transparent 50%)' },
  minimalGlass: { id:'minimalGlass', name:'Minimal Glass', nameAr:'زجاج بسيط', primary:'#E4E4E7', secondary:'#A1A1AA', accent:'#38BDF8',
    surfaceBg:'linear-gradient(135deg, rgba(255,255,255,0.16), rgba(255,255,255,0.05))', borderStyle:'1px solid rgba(255,255,255,0.35)',
    badgeClass:'bg-white/10 text-zinc-100 border-white/30' },
};

export const WIDGET_CATEGORIES: Array<{
  id: WidgetCategoryId;
  name: string;
  nameAr: string;
  emoji: string;
}> = [
  { id: 'alerts', name: 'Alerts', nameAr: 'التنبيهات', emoji: '🔔' },
  { id: 'leaderboards', name: 'Leaderboards', nameAr: 'المتصدرون', emoji: '🏆' },
  { id: 'gaming', name: 'Gaming', nameAr: 'الألعاب', emoji: '🎮' },
  { id: 'battles', name: 'Battles', nameAr: 'التحديات', emoji: '⚔️' },
  { id: 'goals', name: 'Goals', nameAr: 'الأهداف', emoji: '🎯' },
  { id: 'social', name: 'Social', nameAr: 'حسابات التواصل', emoji: '📱' },
  { id: 'chat', name: 'Chat', nameAr: 'التعليقات', emoji: '💬' },
  { id: 'premium3d', name: '3D', nameAr: 'ثلاثي الأبعاد', emoji: '🧊' },
  { id: 'streamInfo', name: 'Stream Info', nameAr: 'معلومات البث', emoji: '📡' },
  { id: 'interactive', name: 'Interactive', nameAr: 'تفاعلي', emoji: '🎰' },
];
