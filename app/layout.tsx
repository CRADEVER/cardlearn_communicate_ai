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
  themeColor: '#09090D',
}

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'CradLearn English AI Tutor',
    template: '%s | CradLearn',
  },
  description:
    'Interactive multi-agent English speaking studio with 3D roleplay, strict Vietnamese-L1 error analysis, and bilingual coaching.',
  openGraph: {
    title: 'CradLearn English AI Tutor',
    description:
      'Interactive multi-agent English speaking studio with 3D roleplay and bilingual coaching.',
    type: 'website',
    locale: 'en_US',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body className="h-app bg-charcoal-950 text-charcoal-50">{children}</body>
    </html>
  )
}
