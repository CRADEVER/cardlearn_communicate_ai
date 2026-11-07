import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'CradLearn Communicate With AI',
  description: 'Interactive English learning with AI-powered conversations',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
