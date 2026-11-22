/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0A0C14',
        surface: '#131726',
        border: 'rgba(255, 255, 255, 0.10)',
        brand: '#3B82F6',
        darkbg: '#0A0C14',
        gold: {
          300: '#F7E7CE',
          400: '#FBBF24',
          500: '#D4AF37',
          600: '#AA7C11',
        },
        copper: {
          300: '#FFB59C', // Tom claro de alta luminância para fundos escuros (WCAG AAA)
          400: '#E46F45', // Terracota acessível para texto e tags em fundo escuro (WCAG AA/AAA)
          500: '#C85A32', // Terracota base oficial (botões e bordas ativas)
          600: '#B8522B', // Hover/ativo
        },
        slate: {
          300: '#CBD5E1',
          400: '#94A3B8', // Metadados secundários com contraste acessível (WCAG AAA)
          500: '#64748B',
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
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        code: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        authority: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        luxury: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        editorial: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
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
