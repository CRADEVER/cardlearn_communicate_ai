import type { Metadata, Viewport } from 'next'
import { Space_Grotesk } from 'next/font/google'
import './globals.css'

// Font đậm, vuông vức hợp Neo-Brutalism, có đủ dấu tiếng Việt.
// Biến --font-sans khớp với globals.css
const font = Space_Grotesk({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  variable: '--font-sans',
  display: 'swap',
})

// Cần để dvh, safe-area (tai thỏ iPhone) hoạt động đúng
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FDF5C9',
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
    <html lang="vi" className={font.variable}>
      <body className="h-app bg-nb-bg text-nb-ink">{children}</body>
    </html>
  )
}
