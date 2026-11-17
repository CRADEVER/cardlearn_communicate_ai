import { NextResponse } from 'next/server'
import { loadContexts, toPublic } from '@/lib/contexts'

export const runtime = 'nodejs' // loadContexts đọc file bằng fs
export const dynamic = 'force-static'

export async function GET() {
  try {
    const contexts = await loadContexts()

    // toPublic đã bỏ system_prompt và order; mọi trường còn lại là công khai.
    return NextResponse.json(contexts.map(toPublic), {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch (error) {
    console.error('Error fetching contexts:', error)
    return NextResponse.json({ error: 'Failed to fetch contexts' }, { status: 500 })
  }
}
