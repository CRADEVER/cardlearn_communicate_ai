'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import Sidebar from '@/components/Sidebar'
import ChatWindow from '@/components/ChatWindow'
import { ChatContext } from '@/types/chat'

// Chỉ tải màn hình call (và sau này là three.js) khi người dùng bấm gọi
const VideoCall = dynamic(() => import('@/components/VideoCall'), { ssr: false })

export default function Home() {
  const [selectedContext, setSelectedContext] = useState<ChatContext | null>(null)
  const [isVideoCallOpen, setIsVideoCallOpen] = useState(false)
  const [chatWindowKey, setChatWindowKey] = useState(0)
  // Chỉ dùng cho mobile: đang xem danh sách hay đang xem chat
  const [showList, setShowList] = useState(true)

  // Xóa bản chat đã lưu rồi tạo lại ChatWindow.
  // Khóa phải khớp với storageKey trong ChatWindow.tsx: `chat:${id}`
  const handleClearChat = () => {
    if (selectedContext) {
      try {
        sessionStorage.removeItem(`chat:${selectedContext.id}`)
      } catch {
        // bị chặn thì bỏ qua
      }
    }
    setChatWindowKey((k) => k + 1)
  }

  const handleSelectContext = (context: ChatContext) => {
    setIsVideoCallOpen(false)
    setShowList(false)
    // Chỉ reset khi đổi sang ngữ cảnh KHÁC, bấm lại cùng ngữ cảnh thì giữ nguyên chat
    if (context.id !== selectedContext?.id) {
      setSelectedContext(context)
      setChatWindowKey((k) => k + 1)
    }
  }

  return (
    <div className="flex h-full flex-col bg-nb-bg">
      {/* Header */}
      <header className="pt-safe z-20 flex h-16 shrink-0 items-center justify-between border-b-2 border-nb-ink bg-white px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-nb-ink bg-nb-pink shadow-nb">
            <span className="text-lg font-extrabold text-nb-ink">CL</span>
          </div>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 truncate text-lg font-extrabold tracking-tight text-nb-ink">
              CradLearn
              <span className="nb-badge hidden sm:inline-block">AI Communication</span>
            </h1>
            <p className="hidden text-xs font-medium text-zinc-700 sm:block">
              Interactive English Roleplay Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border-2 border-nb-ink bg-nb-yellow px-3 py-1.5 text-xs font-bold text-nb-ink shadow-nb-sm">
          <div className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-nb-ink" />
          <span className="hidden sm:inline">Ephemeral Session (Auto-Wipe on Exit)</span>
          <span className="sm:hidden">Temp</span>
        </div>
      </header>

      {/* Nội dung chính */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Sidebar: mobile thì full màn hình và ẩn khi đang chat; desktop luôn hiện */}
        <div className={`${showList ? 'flex' : 'hidden'} w-full shrink-0 md:flex md:w-auto`}>
          <Sidebar
            selectedContext={selectedContext}
            onSelectContext={handleSelectContext}
            onClearChat={handleClearChat}
          />
        </div>

        {/* Khu vực chat */}
        <main className={`${showList ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col md:flex`}>
          {selectedContext ? (
            <ChatWindow
              key={chatWindowKey}
              context={selectedContext}
              onVideoCallClick={() => setIsVideoCallOpen(true)}
              onBack={() => setShowList(true)}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="text-center">
                <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-nb-ink bg-nb-pink shadow-nb-lg">
                  <span className="text-5xl">🎓</span>
                </div>
                <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-nb-ink">
                  Welcome to CradLearn
                </h2>
                <p className="mb-4 font-medium text-zinc-800">AI-Powered English Learning Platform</p>
                <p className="text-sm text-zinc-700">
                  Select a chat context from the sidebar to start practicing English with our AI tutor
                </p>
                <div className="mt-8 inline-flex items-center justify-center gap-2 rounded-full border-2 border-nb-ink bg-white px-3 py-1 text-xs font-semibold text-nb-ink shadow-nb-sm">
                  <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  <span>Ephemeral Session - Data resets on exit</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {isVideoCallOpen && selectedContext && (
        <VideoCall context={selectedContext} onClose={() => setIsVideoCallOpen(false)} />
      )}
    </div>
  )
}
