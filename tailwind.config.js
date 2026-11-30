/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        dz: {
          bg: '#070709',
          sidebar: '#0C0C0F',
          border: '#1F1F26',
          card: '#121216',
          input: '#18181E',
          secondary: '#23232A',
          crimson: '#E50914',
          crimsonBright: '#FF1E2D',
          gold: '#D99B16',
          goldBright: '#F5B700',
          success: '#22C55E',
          danger: '#EF4444',
        },
      },
      fontFamily: {
        arabic: ['Cairo', 'IBM Plex Sans Arabic', 'sans-serif'],
        latin: ['Outfit', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        crimson: '0 0 20px rgba(229, 9, 20, 0.55)',
        'crimson-sm': '0 0 12px rgba(229, 9, 20, 0.35)',
        gold: '0 0 16px rgba(245, 183, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
