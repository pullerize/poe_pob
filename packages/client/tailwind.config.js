/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // PoE-inspired dark theme
        'poe-bg': '#0c0c0e',
        'poe-bg-light': '#1a1a1f',
        'poe-bg-lighter': '#252530',
        'poe-border': '#3d3d4a',
        'poe-text': '#c8c8c8',
        'poe-text-dim': '#7f7f7f',
        'poe-gold': '#b4a05a',
        'poe-gold-light': '#d4c07a',
        'poe-unique': '#af6025',
        'poe-rare': '#ffff77',
        'poe-magic': '#8888ff',
        'poe-normal': '#c8c8c8',
        'poe-gem': '#1ba29b',
        'poe-currency': '#aa9e82',
        'poe-fire': '#b97123',
        'poe-cold': '#3f6db3',
        'poe-lightning': '#ffd700',
        'poe-chaos': '#d02090',
        'poe-physical': '#d0d0d0',
        'poe-life': '#c51e1e',
        'poe-mana': '#5080b0',
        'poe-es': '#9898ff',
      },
      fontFamily: {
        'poe': ['Fontin', 'serif'],
        'mono': ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      fontSize: {
        'xxs': '0.625rem',
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
