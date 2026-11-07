'use client'

import { useEffect, useState } from 'react'
import { ChatContext, Difficulty } from '@/types/chat'

interface SidebarProps {
  selectedContext: ChatContext | null
  onSelectContext: (context: ChatContext) => void
}

const getDifficultyColor = (difficulty: Difficulty) => {
  switch (difficulty) {
    case 'Beginner':
      return 'bg-green-500'
    case 'Intermediate':
      return 'bg-yellow-500'
    case 'Advanced':
      return 'bg-red-500'
    default:
      return 'bg-gray-500'
  }
}

export default function Sidebar({ selectedContext, onSelectContext }: SidebarProps) {
  const [contexts, setContexts] = useState<ChatContext[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchContexts() {
      try {
        const response = await fetch('/api/contexts')
        const data = await response.json()
        setContexts(data)
      } catch (error) {
        console.error('Error fetching contexts:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchContexts()
  }, [])

  return (
    <div className="w-64 bg-gray-900 text-white flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h1 className="text-xl font-bold">CradLearn</h1>
        <p className="text-sm text-gray-400">Communicate with AI</p>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4">
        <h2 className="text-xs uppercase text-gray-500 font-semibold mb-3">Chat Contexts</h2>
        
        {loading ? (
          <div className="text-gray-400 text-sm">Loading...</div>
        ) : contexts.length === 0 ? (
          <div className="text-gray-400 text-sm">No contexts available</div>
        ) : (
          <ul className="space-y-2">
            {contexts.map((context) => (
              <li key={context.id}>
                <button
                  onClick={() => onSelectContext(context)}
                  className={`w-full text-left p-3 rounded-lg transition-colors ${
                    selectedContext?.id === context.id
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-gray-800 hover:bg-gray-700'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{context.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{context.title}</div>
                      <div className="text-xs text-gray-400 truncate">{context.description}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-500">{context.category}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full text-white ${getDifficultyColor(context.difficulty)}`}>
                          {context.difficulty}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      
      <div className="p-4 border-t border-gray-700">
        <div className="text-xs text-gray-500">
          <p>Chat history is ephemeral</p>
          <p>Reload to clear all data</p>
        </div>
      </div>
    </div>
  )
}
