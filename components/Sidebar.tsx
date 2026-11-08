'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChatContext } from '@/types/chat'

interface SidebarProps {
  selectedContext: ChatContext | null
  onSelectContext: (context: ChatContext) => void
  onClearChat?: () => void
}

// Hỗ trợ cả A1-C2 lẫn Beginner/Intermediate/Advanced
function getDifficultyColor(difficulty: string) {
  const d = difficulty.trim().toUpperCase()
  if (d.startsWith('A') || d === 'BEGINNER') return 'bg-green-500'
  if (d.startsWith('B') || d === 'INTERMEDIATE') return 'bg-yellow-500'
  if (d.startsWith('C') || d === 'ADVANCED') return 'bg-red-500'
  return 'bg-gray-500'
}

// Bỏ dấu tiếng Việt để tìm "goi mon" ra "Gọi món"
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
}

export default function Sidebar({ selectedContext, onSelectContext, onClearChat }: SidebarProps) {
  const [contexts, setContexts] = useState<ChatContext[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function fetchContexts() {
      setLoading(true)
      setLoadError(false)
      try {
        const res = await fetch('/api/contexts', { signal: controller.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (!Array.isArray(data)) throw new Error('Invalid response')
        setContexts(data)
      } catch (error) {
        if ((error as Error).name === 'AbortError') return
        console.error('Error fetching contexts:', error)
        setLoadError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchContexts()
    return () => controller.abort()
  }, [reloadKey])

  // Gõ 1-2 chữ: chỉ so với ĐẦU TỪ trong tiêu đề.
  // Từ 3 chữ trở lên: tìm sâu hơn vào tiêu đề, mô tả, danh mục. Kết quả khớp tiêu đề xếp trước.
  const filteredContexts = useMemo(() => {
    const q = normalize(searchQuery.trim())
    if (!q) return contexts

    return contexts
      .map((c) => {
        const title = normalize(c.title)
        const meta = normalize(`${c.category} ${c.description}`)

        let score = 0
        if (title.startsWith(q)) score = 4
        else if (title.split(/\s+/).some((w) => w.startsWith(q))) score = 3
        else if (q.length >= 3 && title.includes(q)) score = 2
        else if (q.length >= 3 && meta.includes(q)) score = 1

        return { c, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.c)
  }, [contexts, searchQuery])

  const handleClear = () => {
    if (!selectedContext || !onClearChat) return
    if (window.confirm('Xóa toàn bộ cuộc trò chuyện hiện tại và bắt đầu lại?')) {
      onClearChat()
    }
  }

  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col border-r border-gray-800 bg-cyber-card text-white md:w-80 lg:w-96">
      {/* Tìm kiếm */}
      <div className="border-b border-gray-800 p-4">
        <div className="relative">
          <input
            type="search"
            placeholder="Tìm tình huống (Hotel, Shopping...)"
            aria-label="Search scenarios"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900 py-2 pl-9 pr-4 text-base text-gray-200 transition-colors placeholder-gray-500 focus:border-brand-500 focus:outline-none"
          />
          <svg
            aria-hidden
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Danh sách ngữ cảnh */}
      <nav aria-label="Chat contexts" className="scrollbar-thin min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        <h2 className="mb-3 px-2 text-xs font-semibold uppercase text-gray-500">Chat Contexts</h2>

        {loading ? (
          <div className="px-2 text-sm text-gray-400">Loading...</div>
        ) : loadError ? (
          <div className="space-y-2 px-2 text-sm">
            <p className="text-red-400">Không tải được danh sách tình huống.</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs text-gray-200 hover:bg-gray-700"
            >
              Thử lại
            </button>
          </div>
        ) : filteredContexts.length === 0 ? (
          <div className="px-2 text-sm text-gray-400">
            {searchQuery ? 'Không tìm thấy tình huống phù hợp' : 'Chưa có tình huống nào'}
          </div>
        ) : (
          filteredContexts.map((context) => {
            const isSelected = selectedContext?.id === context.id
            return (
              <button
                key={context.id}
                type="button"
                onClick={() => onSelectContext(context)}
                aria-current={isSelected ? 'true' : undefined}
                className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-brand-500/50 bg-brand-600/15 shadow-md'
                    : 'border-gray-800/80 bg-gray-900/40 hover:bg-gray-800/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-800 text-xl">
                    {context.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-gray-200">{context.title}</h3>
                      {context.difficulty && (
                        <span className="flex shrink-0 items-center gap-1 rounded bg-gray-800 px-1.5 py-0.5 font-mono text-[10px] text-gray-400">
                          <span className={`h-1.5 w-1.5 rounded-full ${getDifficultyColor(context.difficulty)}`} />
                          {context.difficulty}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-gray-400">{context.description}</p>
                  </div>
                </div>
              </button>
            )
          })
        )}
      </nav>

      {/* Chân sidebar */}
      <div className="pb-safe flex items-center justify-between border-t border-gray-800 bg-gray-950/50 p-3 text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          <span>{contexts.length} tình huống</span>
        </div>
        {onClearChat && (
          <button
            type="button"
            onClick={handleClear}
            disabled={!selectedContext}
            aria-label="Clear current chat"
            title="Xóa cuộc trò chuyện hiện tại"
            className="p-1 transition-colors hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-gray-400"
          >
            <svg aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </aside>
  )
}