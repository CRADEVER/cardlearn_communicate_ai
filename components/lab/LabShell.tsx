'use client'

import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import SpeakingSession from '@/components/SpeakingSession'
import { sessionKey } from '@/lib/ielts'
import type { Station } from '@/lib/stations'
import type { ChatContext } from '@/types/chat'

// Thân của trang cũ (page.tsx của IELTS Lab), thêm nút "Back to Campus" và lọc module theo trạm.
// Đường ghi âm và gọi AI nằm trong SpeakingSession nên không bị đụng tới.
export default function LabShell({ station, onBackToHub }: { station: Station; onBackToHub: () => void }) {
  const [selectedContext, setSelectedContext] = useState<ChatContext | null>(null)
  const [sessionKeyCounter, setSessionKeyCounter] = useState(0)
  // Chỉ dùng cho mobile: đang xem danh sách hay đang xem phiên thi
  const [showList, setShowList] = useState(true)

  // Xóa phiên đã lưu rồi tạo lại SpeakingSession. Khóa khớp sessionKey() trong lib/ielts.ts
  const handleRestart = () => {
    if (selectedContext) {
      try {
        sessionStorage.removeItem(sessionKey(selectedContext.id))
      } catch {
        // bị chặn thì bỏ qua
      }
    }
    setSessionKeyCounter((k) => k + 1)
  }

  const handleSelectContext = (context: ChatContext) => {
    setShowList(false)
    // Chỉ reset khi đổi sang module KHÁC, bấm lại cùng module thì giữ nguyên phiên
    if (context.id !== selectedContext?.id) {
      setSelectedContext(context)
      setSessionKeyCounter((k) => k + 1)
    }
  }

  return (
    <div className="flex h-full flex-col bg-slate-100">
      <header className="pt-safe z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-navy-950 bg-navy-900 px-3 text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="btn shrink-0 border-navy-600 bg-transparent px-2.5 py-1.5 text-xs text-white hover:bg-navy-800"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
            <span className="hidden sm:inline">Back to Campus</span>
            <span className="sm:hidden">Campus</span>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-tight">{station.title}</h1>
            <p className="hidden truncate text-xs leading-tight text-navy-200 sm:block">
              {station.code} · {station.tagline}
            </p>
          </div>
        </div>
        <p className="shrink-0 rounded border border-navy-600 px-2.5 py-1 text-xs text-navy-100">
          <span className="hidden sm:inline">Session data is kept in this tab only</span>
          <span className="sm:hidden">Temporary session</span>
        </p>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className={`${showList ? 'flex' : 'hidden'} w-full shrink-0 md:flex md:w-auto`}>
          <Sidebar
            category={station.category}
            selectedContext={selectedContext}
            onSelectContext={handleSelectContext}
            onClearChat={handleRestart}
          />
        </div>

        <main className={`${showList ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col md:flex`}>
          {selectedContext ? (
            <SpeakingSession
              key={sessionKeyCounter}
              context={selectedContext}
              onBack={() => setShowList(true)}
              onRestart={handleRestart}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md">
                <h2 className="font-serif text-2xl font-bold text-navy-900">{station.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {station.blurb} Choose a topic from the list to begin.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
