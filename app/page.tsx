'use client'

import { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import ChatWindow from '@/components/ChatWindow'
import VideoCall from '@/components/VideoCall'
import { ChatContext } from '@/types/chat'

export default function Home() {
  const [selectedContext, setSelectedContext] = useState<ChatContext | null>(null)
  const [isVideoCallOpen, setIsVideoCallOpen] = useState(false)

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-900 via-gray-900 to-slate-950">
      <Sidebar 
        selectedContext={selectedContext}
        onSelectContext={setSelectedContext}
      />
      <div className="flex-1 flex flex-col">
        {selectedContext ? (
          <ChatWindow 
            context={selectedContext}
            onVideoCallClick={() => setIsVideoCallOpen(true)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
                <span className="text-4xl">🎓</span>
              </div>
              <h2 className="text-3xl font-bold text-white mb-2">Welcome to CradLearn</h2>
              <p className="text-gray-400 mb-4">AI-Powered English Learning Platform</p>
              <p className="text-sm text-gray-500">Select a chat context from the sidebar to start practicing English with our AI tutor</p>
              <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span>Ephemeral Session - Data resets on exit</span>
              </div>
            </div>
          </div>
        )}
      </div>
      {isVideoCallOpen && selectedContext && (
        <VideoCall 
          context={selectedContext}
          onClose={() => setIsVideoCallOpen(false)}
        />
      )}
    </div>
  )
}
