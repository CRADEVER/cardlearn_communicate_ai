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
        // Neo-Brutalism
        nb: {
          bg: '#FEF9C3',      // nền chính (vàng nhạt)
          sidebar: '#FCE7F3', // nền sidebar (hồng nhạt)
          pink: '#FF6B9E',    // màu chủ đạo: logo, nút active
          yellow: '#FFD60A',  // màu điểm nhấn: badge, nút
          ink: '#18181B',     // chữ + viền
          // Màu phụ pastel (badge, trạng thái, cảnh báo)
          sage: '#BEF264',     // dễ / thành công
          coral: '#FCA5A5',    // lỗi / khó / xóa
          lavender: '#DDD6FE', // gợi ý ngữ pháp
          sky: '#BAE6FD',      // hover phụ
          mint: '#34D399',     // chấm online
        },
        // Giữ lại cho VideoCall (màn hình gọi vẫn tối)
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
          neon: '#8b5cf6',
        },
      },
      boxShadow: {
        'nb-sm': '2px 2px 0px #3F3F46',
        nb: '3px 3px 0px #3F3F46',
        'nb-lg': '5px 5px 0px #3F3F46',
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
