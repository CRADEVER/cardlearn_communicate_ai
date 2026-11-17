'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, Trash2 } from 'lucide-react'
import type { ChatContext } from '@/types/chat'

interface SidebarProps {
  category?: string // chỉ hiện module thuộc trạm này (Part 1, Part 2...)
  selectedContext: ChatContext | null
  onSelectContext: (context: ChatContext) => void
  onClearChat?: () => void
}

const CATEGORY_ORDER = ['Part 1', 'Part 2', 'Part 3', 'Pronunciation']

const CATEGORY_HINT: Record<string, string> = {
  'Part 1': 'Introduction and interview',
  'Part 2': 'Individual long turn',
  'Part 3': 'Two-way discussion',
  Pronunciation: 'Targeted drills',
  Academic: 'Advanced academic topics',
}

// "Part 1" -> "P1", "Academic" -> "AC"
const categoryCode = (category: string) => {
  const m = category.match(/^Part\s*(\d)/i)
  return m ? `P${m[1]}` : category.slice(0, 2).toUpperCase()
}

// Bỏ dấu để tìm "goi mon" ra "Gọi món"; vẫn dùng được cho tiêu đề tiếng Anh
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
}

export default function Sidebar({ category, selectedContext, onSelectContext, onClearChat }: SidebarProps) {
  const [allContexts, setAllContexts] = useState<ChatContext[]>([])
  const contexts = useMemo(
    () => (category ? allContexts.filter((c) => c.category === category) : allContexts),
    [allContexts, category]
  )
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
        setAllContexts(data)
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
  // Từ 3 chữ trở lên: tìm sâu hơn vào tiêu đề, danh mục, mô tả. Khớp tiêu đề xếp trước.
  const searchResults = useMemo(() => {
    const q = normalize(searchQuery.trim())
    if (!q) return null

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

  // Không tìm kiếm: nhóm theo Part 1 / Part 2 / Part 3 / còn lại
  const groups = useMemo(() => {
    const map = new Map<string, ChatContext[]>()
    for (const c of contexts) {
      const list = map.get(c.category) ?? []
      list.push(c)
      map.set(c.category, list)
    }
    const known = CATEGORY_ORDER.filter((k) => map.has(k))
    const rest = [...map.keys()].filter((k) => !CATEGORY_ORDER.includes(k)).sort()
    return [...known, ...rest].map((name) => ({ name, items: map.get(name)! }))
  }, [contexts])

  const handleClear = () => {
    if (!selectedContext || !onClearChat) return
    if (window.confirm('Discard the current session and start again? Scores and the transcript will be deleted.')) {
      onClearChat()
    }
  }

  const renderItem = (context: ChatContext) => {
    const isSelected = selectedContext?.id === context.id
    return (
      <button
        key={context.id}
        type="button"
        onClick={() => onSelectContext(context)}
        aria-current={isSelected ? 'true' : undefined}
        className={`block w-full border-l-2 px-4 py-3 text-left transition-colors ${
          isSelected
            ? 'border-navy-700 bg-navy-50'
            : 'border-transparent hover:bg-slate-50'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-7 w-8 shrink-0 items-center justify-center rounded text-xs font-semibold ${
              isSelected ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {categoryCode(context.category)}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold leading-snug text-slate-900">{context.title}</h3>
            <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">{context.description}</p>
            {context.difficulty && (
              <span className="chip mt-1.5">{context.difficulty}</span>
            )}
          </div>
        </div>
      </button>
    )
  }

  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col border-r border-slate-200 bg-white text-slate-900 md:w-80">
      <div className="border-b border-slate-200 p-3">
        <div className="relative">
          <input
            type="search"
            placeholder="Search modules or topics"
            aria-label="Search test modules"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input py-2 pl-9 text-base"
          />
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
        </div>
      </div>

      <nav aria-label="Test modules" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <p className="px-4 py-4 text-sm text-slate-500">Loading modules…</p>
        ) : loadError ? (
          <div className="space-y-2 px-4 py-4 text-sm">
            <p className="font-medium text-slate-800">The module list could not be loaded.</p>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn px-3 py-1.5 text-xs">
              Reload list
            </button>
          </div>
        ) : searchResults ? (
          searchResults.length === 0 ? (
            <p className="px-4 py-4 text-sm text-slate-500">No module matches “{searchQuery}”.</p>
          ) : (
            <div className="divide-y divide-slate-100">{searchResults.map(renderItem)}</div>
          )
        ) : groups.length === 0 ? (
          <p className="px-4 py-4 text-sm text-slate-500">No modules found in the chats folder.</p>
        ) : (
          groups.map((g) => (
            <section key={g.name} aria-label={g.name}>
              <div className="sticky top-0 z-10 flex items-baseline justify-between border-y border-slate-200 bg-slate-50 px-4 py-2">
                <h2 className="text-sm font-semibold text-slate-800">{g.name}</h2>
                <span className="text-xs text-slate-500">{CATEGORY_HINT[g.name] ?? ''}</span>
              </div>
              <div className="divide-y divide-slate-100">{g.items.map(renderItem)}</div>
            </section>
          ))
        )}
      </nav>

      <div className="pb-safe flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <span>{contexts.length} modules</span>
        {onClearChat && (
          <button
            type="button"
            onClick={handleClear}
            disabled={!selectedContext}
            aria-label="Discard current session"
            title="Discard current session"
            className="inline-flex items-center gap-1.5 rounded px-2 py-1 font-medium text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <Trash2 aria-hidden className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>
    </aside>
  )
}
