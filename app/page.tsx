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
    <div className="flex h-screen bg-gray-100">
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
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <h2 className="text-2xl font-semibold mb-2">Welcome to CradLearn</h2>
              <p>Select a chat context from the sidebar to start learning</p>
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
