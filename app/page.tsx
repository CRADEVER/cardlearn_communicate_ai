'use client'

import { useState } from 'react'
import { ClipboardList, Mic, BarChart3, ArrowLeft } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import SpeakingSession from '@/components/SpeakingSession'
import CampusView from '@/components/campus/CampusView'
import { sessionKey } from '@/lib/ielts'
import type { ChatContext } from '@/types/chat'

type ViewMode = 'campus' | 'lab'

export default function Home() {
  const [viewMode, setViewMode] = useState<ViewMode>('campus')
  const [selectedContext, setSelectedContext] = useState<ChatContext | null>(null)
  const [sessionKeyCounter, setSessionKeyCounter] = useState(0)
  // Chỉ dùng cho mobile: đang xem danh sách hay đang xem phiên thi
  const [showList, setShowList] = useState(true)

  // Xóa phiên đã lưu rồi tạo lại SpeakingSession.
  // Khóa phải khớp với sessionKey() trong lib/ielts.ts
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
    setViewMode('lab')
    // Chỉ reset khi đổi sang module KHÁC, bấm lại cùng module thì giữ nguyên phiên
    if (context.id !== selectedContext?.id) {
      setSelectedContext(context)
      setSessionKeyCounter((k) => k + 1)
    }
  }

  const handleSelectModuleFromCampus = (moduleId: string) => {
    // Map campus module IDs to actual IELTS contexts
    // For now, we'll transition to lab view and let user select from sidebar
    setViewMode('lab')
    setShowList(true)
  }

  const handleBackToCampus = () => {
    setViewMode('campus')
    setShowList(true)
  }

  return (
    <div className="flex h-full flex-col bg-slate-100">
      <header className="pt-safe z-20 flex h-14 shrink-0 items-center justify-between border-b border-navy-950 bg-navy-900 px-3 text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          {viewMode === 'lab' && (
            <button
              type="button"
              onClick={handleBackToCampus}
              className="flex shrink-0 items-center gap-1.5 rounded px-2 py-1 text-sm text-navy-100 hover:bg-navy-800 transition-colors"
              aria-label="Back to 3D Campus"
            >
              <ArrowLeft aria-hidden className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Campus</span>
              <span className="sm:hidden">Campus</span>
            </button>
          )}
          <div
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-navy-400 font-serif text-sm font-bold"
          >
            CL
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-tight">CradLearn IELTS Speaking Lab</h1>
            <p className="hidden truncate text-xs leading-tight text-navy-200 sm:block">
              {viewMode === 'campus' 
                ? 'Explore the virtual campus and select an IELTS module' 
                : 'Automated speaking evaluation and Vietnamese pronunciation diagnostics'}
            </p>
          </div>
        </div>
        <p className="shrink-0 rounded border border-navy-600 px-2.5 py-1 text-xs text-navy-100">
          <span className="hidden sm:inline">Session data is kept in this tab only</span>
          <span className="sm:hidden">Temporary session</span>
        </p>
      </header>

      {viewMode === 'campus' ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <CampusView onSelectModule={handleSelectModuleFromCampus} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Sidebar: mobile thì full màn hình và ẩn khi đang thi; desktop luôn hiện */}
          <div className={`${showList ? 'flex' : 'hidden'} w-full shrink-0 md:flex md:w-auto`}>
            <Sidebar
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
              <div className="scrollbar-thin flex flex-1 items-start justify-center overflow-y-auto p-6 sm:items-center">
                <div className="w-full max-w-2xl">
                  <h2 className="font-serif text-3xl font-bold leading-tight text-navy-900">
                    Select a test module to begin
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                    Practise IELTS Speaking Parts 1, 2 and 3 with an AI examiner. Each answer is scored on the four official criteria,
                    and pronunciation errors common among Vietnamese speakers are flagged.
                  </p>
                  <ul className="mt-6 grid gap-3 sm:grid-cols-3">
                    {[
                      { icon: ClipboardList, title: 'Choose a module', text: 'Pick a part and topic from the list.' },
                      { icon: Mic, title: 'Answer aloud', text: 'Record each answer in English, as in the real test.' },
                      { icon: BarChart3, title: 'Review results', text: 'See band estimates, error alerts and a final report.' },
                    ].map(({ icon: Icon, title, text }) => (
                      <li key={title} className="panel p-4">
                        <Icon aria-hidden className="h-5 w-5 text-navy-700" />
                        <p className="mt-2 text-sm font-semibold text-slate-900">{title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{text}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}
