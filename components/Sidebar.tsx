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
  const [searchQuery, setSearchQuery] = useState('')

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

  const filteredContexts = contexts.filter(context =>
    context.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    context.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    context.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="w-64 bg-gray-950 text-white flex flex-col border-r border-gray-800">
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-cyan-500/20">
            CL
          </div>
          <div>
            <h1 className="text-lg font-bold">CradLearn</h1>
            <p className="text-xs text-gray-400">Communicate with AI</p>
          </div>
        </div>
      </div>
      
      <div className="p-4 border-b border-gray-800">
        <input
          type="text"
          placeholder="Search contexts..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-gray-900 text-white placeholder-gray-500 text-sm rounded-lg px-3 py-2 border border-gray-700 focus:outline-none focus:border-cyan-500"
        />
      </div>
      
      <div className="flex-1 overflow-y-auto p-4">
        <h2 className="text-xs uppercase text-gray-500 font-semibold mb-3">Chat Contexts</h2>
        
        {loading ? (
          <div className="text-gray-400 text-sm">Loading...</div>
        ) : filteredContexts.length === 0 ? (
          <div className="text-gray-400 text-sm">
            {searchQuery ? 'No matching contexts found' : 'No contexts available'}
          </div>
        ) : (
          <ul className="space-y-2">
            {filteredContexts.map((context) => (
              <li key={context.id}>
                <button
                  onClick={() => onSelectContext(context)}
                  className={`w-full text-left p-3 rounded-lg transition-colors border ${
                    selectedContext?.id === context.id
                      ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                      : 'bg-gray-900/40 border-gray-800 hover:bg-gray-800 text-gray-400'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{context.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{context.title}</div>
                      <div className="text-xs text-gray-500 truncate">{context.description}</div>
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
      
      <div className="p-4 border-t border-gray-800 bg-gray-950">
        <div className="text-xs text-gray-500">
          <p>Chat history is ephemeral</p>
          <p>Reload to clear all data</p>
        </div>
      </div>
    </div>
  )
}
