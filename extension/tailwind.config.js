/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0e0f12',
        surface: '#14151a',
        border: '#22242b',
        copper: {
          500: '#C85A32',
          600: '#B8522B',
        },
        amber: {
          500: '#D97706',
        },
        sand: {
          base: '#F7F5F0',
          surface: '#FFFFFF',
          border: '#DCD5CA',
          text: '#1B1B18',
          accent: '#B84A28',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        authority: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'sans-serif'],
        luxury: ['Syne', '"Space Grotesk"', 'sans-serif'],
        editorial: ['Manrope', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '-0.035em',
        tighter: '-0.025em',
        tight: '-0.015em',
        prestige: '0.2em',
      },
      boxShadow: {
        'anti-vibe': '0 8px 30px rgba(0, 0, 0, 0.04)',
        'anti-vibe-hover': '0 12px 35px rgba(0, 0, 0, 0.08)',
        'copper-glow': '0 8px 24px rgba(200, 90, 50, 0.22)',
      },
    },
  },
  plugins: [],
}
