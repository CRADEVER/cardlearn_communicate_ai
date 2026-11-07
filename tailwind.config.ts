import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef2ff',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          900: '#312e81',
        },
        cyber: {
          dark: '#0b0f19',
          card: '#111827',
          border: '#1f2937',
          accent: '#10b981',
          neon: '#8b5cf6'
        }
      },
      animation: {
        'sound-wave': 'soundWave 1.2s infinite ease-in-out',
      },
      keyframes: {
        soundWave: {
          '0%, 100%': { height: '6px' },
          '50%': { height: '28px' },
        },
      },
    },
  },
  plugins: [],
}
export default config
