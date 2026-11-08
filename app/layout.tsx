import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

// Font có đủ dấu tiếng Việt, biến --font-sans khớp với globals.css
const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-sans',
  display: 'swap',
})

// Cần để dvh, safe-area (tai thỏ iPhone) hoạt động đúng
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b1020', // đổi theo màu nền cyber-dark của bạn
}

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'CradLearn Communicate With AI',
    template: '%s | CradLearn',
  },
  description:
    'Luyện giao tiếp tiếng Anh với AI qua các tình huống thực tế: nhắn tin hoặc gọi thoại với nhân vật VTuber.',
  openGraph: {
    title: 'CradLearn Communicate With AI',
    description: 'Luyện giao tiếp tiếng Anh với AI qua các tình huống thực tế.',
    type: 'website',
    locale: 'vi_VN',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi" className={inter.variable}>
      <body className="h-app bg-cyber-dark text-slate-100">{children}</body>
    </html>
  )
}