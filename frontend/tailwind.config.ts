import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        canvas: '#ffffff',
        'canvas-soft': '#f5f5f7',
        'canvas-muted': '#f0f0f2',
        ink: '#1d1d1f',
        'ink-muted': '#6e6e73',
        hairline: '#e0e0e0',
        accent: '#0066cc',
        'accent-hover': '#0071e3',
        human: '#d70015',
        'human-bg': 'rgba(215,0,21,0.08)',
        screening: '#0066cc',
        success: '#1d8348',
        warning: '#d68910',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)',
        modal: '0 8px 40px rgba(0,0,0,0.16), 0 2px 8px rgba(0,0,0,0.08)',
        alert: '0 0 0 1px rgba(215,0,21,0.2), 0 16px 48px rgba(215,0,21,0.18)',
      },
      animation: {
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
        'ping-ring': 'pingRing 1.5s cubic-bezier(0,0,0.2,1) infinite',
        'slide-up': 'slideUp 300ms cubic-bezier(0.34,1.56,0.64,1)',
        'fade-in': 'fadeIn 150ms ease-out',
        shimmer: 'shimmer 1.5s infinite linear',
        countup: 'countUp 300ms ease-out',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.6', transform: 'scale(0.85)' },
        },
        pingRing: {
          '0%': { transform: 'scale(1)', opacity: '0.6' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px) scale(0.96)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        countUp: {
          '0%': { transform: 'translateY(4px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}

export default config
