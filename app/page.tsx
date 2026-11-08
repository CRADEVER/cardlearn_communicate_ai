'use client'

import { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import ChatWindow from '@/components/ChatWindow'
import VideoCall from '@/components/VideoCall'
import { ChatContext } from '@/types/chat'

export default function Home() {
  const [selectedContext, setSelectedContext] = useState<ChatContext | null>(null)
  const [isVideoCallOpen, setIsVideoCallOpen] = useState(false)
  const [chatWindowKey, setChatWindowKey] = useState(0)

  const handleClearChat = () => {
    setChatWindowKey(prev => prev + 1)
  }

  const handleSelectContext = (context: ChatContext) => {
    setSelectedContext(context)
    setChatWindowKey(prev => prev + 1) // Reset chat when switching contexts
  }

  return (
    <div className="flex h-screen bg-cyber-dark flex flex-col">
      {/* Top Navigation Header */}
      <header className="h-16 border-b border-gray-800 bg-cyber-card/80 backdrop-blur-md px-4 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-cyber-neon flex items-center justify-center shadow-lg shadow-brand-500/20">
            <span className="text-white font-bold text-lg">CL</span>
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-wide text-white flex items-center gap-2">
              CradLearn <span className="text-xs px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-400 border border-brand-500/30">AI Communication</span>
            </h1>
            <p className="text-xs text-gray-400">Interactive English Roleplay Platform</p>
          </div>
        </div>

        {/* System status & Video Call Trigger */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
            <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse"></div>
            <span>Ephemeral Session (Auto-Wipe on Exit)</span>
          </div>

          {selectedContext && (
            <button
              onClick={() => setIsVideoCallOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-600/30 active:scale-95"
            >
              <span>VTuber Video Call</span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar 
          selectedContext={selectedContext}
          onSelectContext={handleSelectContext}
          onClearChat={handleClearChat}
        />
        <div className="flex-1 flex flex-col">
          {selectedContext ? (
            <ChatWindow 
              key={chatWindowKey}
              context={selectedContext}
              onVideoCallClick={() => setIsVideoCallOpen(true)}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-24 h-24 mx-auto mb-6 rounded-2xl bg-gradient-to-tr from-brand-600 to-cyber-neon flex items-center justify-center shadow-lg shadow-brand-500/30">
                  <span className="text-5xl">🎓</span>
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
