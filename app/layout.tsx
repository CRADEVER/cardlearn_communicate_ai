import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans, Source_Serif_4 } from 'next/font/google'
import './globals.css'

// Sans cho giao diện, serif chỉ dùng cho chữ số band và tiêu đề báo cáo.
// Cả hai đều có đủ dấu tiếng Việt (mẹo phát âm bằng tiếng Việt hiển thị đúng).
const sans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})
const serif = Source_Serif_4({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['400', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
})

// Cần để dvh và safe-area (tai thỏ iPhone) hoạt động đúng
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
}

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'ATEA — All Things English with AI',
    template: '%s | ATEA',
  },
  description:
    'All Things English with AI (ATEA) — Nền tảng học tiếng Anh giao tiếp 3D, ngữ pháp, từ vựng và phát âm thông minh.',
  openGraph: {
    title: 'ATEA — All Things English with AI',
    description:
      'All Things English with AI (ATEA) — Học tiếng Anh giao tiếp 3D, ngữ pháp và phát âm chuẩn.',
    type: 'website',
    locale: 'vi_VN',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${sans.variable} ${serif.variable}`}>
      <body className="h-app bg-slate-50 text-slate-900">{children}</body>
    </html>
  )
}
