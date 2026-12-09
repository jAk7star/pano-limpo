/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--pl-bg)',
        surface: 'var(--pl-surface)',
        border: 'var(--pl-border)',
        ink: 'var(--pl-text)',
        muted: 'var(--pl-muted)',
        brand: '#22C55E',
        darkbg: '#111214',
        pl: {
          bg: 'var(--pl-bg)',
          surface: 'var(--pl-surface)',
          surfaceAlt: 'var(--pl-surface-alt)',
          border: 'var(--pl-border)',
          borderStrong: 'var(--pl-border-strong)',
          text: 'var(--pl-text)',
          secondary: 'var(--pl-text-secondary)',
          muted: 'var(--pl-muted)',
          green: 'var(--pl-green)',
          red: 'var(--pl-red)',
          ctaBg: 'var(--pl-cta-bg)',
          ctaFg: 'var(--pl-cta-fg)',
        },
        slate: {
          300: '#CBD5E1',
          400: '#94A3B8',
        },
      },
      fontFamily: {
        sans: ['Geist', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        display: ['Geist', 'sans-serif'],
        heading: ['Geist', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        code: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        authority: ['Geist', 'sans-serif'],
        luxury: ['Geist', 'sans-serif'],
        editorial: ['Geist', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '-0.03em',
        tighter: '-0.02em',
        tight: '-0.015em',
        prestige: '0.14em',
      },
    },
  },
  plugins: [],
}
