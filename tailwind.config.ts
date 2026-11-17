import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Xanh navy là màu thương hiệu duy nhất. Xám slate dùng cho mọi thứ còn lại
        // (palette slate có sẵn của Tailwind). Vàng hổ phách chỉ dành cho cảnh báo phát âm.
        navy: {
          50: '#F0F3FA',
          100: '#DCE3F2',
          200: '#B9C6E4',
          300: '#8FA3CF',
          400: '#5F7AB5',
          500: '#3D5A9A',
          600: '#2B4580',
          700: '#1E3366',
          800: '#162850',
          900: '#0E1A36',
          950: '#080F22',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', '"Segoe UI"', 'system-ui', 'sans-serif'],
        // Chữ số band và tiêu đề báo cáo
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
      },
      borderRadius: {
        DEFAULT: '4px',
      },
    },
  },
  plugins: [],
}
export default config
