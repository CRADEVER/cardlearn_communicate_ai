import { NextResponse } from 'next/server'
import { loadContexts } from '@/lib/contexts'

export const runtime = 'nodejs' // loadContexts đọc file bằng fs
export const dynamic = 'force-static'

export async function GET() {
  try {
    const contexts = await loadContexts()

    // Chỉ liệt kê những trường được phép gửi cho trình duyệt
    const publicContexts = contexts.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      difficulty: c.difficulty,
      icon: c.icon,
      first_message: c.first_message,
    }))

    return NextResponse.json(publicContexts, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch (error) {
    console.error('Error fetching contexts:', error)
    return NextResponse.json({ error: 'Failed to fetch contexts' }, { status: 500 })
  }
}