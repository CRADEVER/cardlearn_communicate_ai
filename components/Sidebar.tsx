'use client'

import { useEffect, useState } from 'react'
import { ChatContext, Difficulty } from '@/types/chat'

interface SidebarProps {
  selectedContext: ChatContext | null
  onSelectContext: (context: ChatContext) => void
  onClearChat?: () => void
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

export default function Sidebar({ selectedContext, onSelectContext, onClearChat }: SidebarProps) {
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
    <div className="w-full md:w-80 lg:w-96 bg-cyber-card text-white flex flex-col border-r border-gray-800 shrink-0">
      <div className="p-4 border-b border-gray-800">
        <div className="relative">
          <input
            type="text"
            placeholder="Search scenarios (e.g. Airport, Coffee...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-9 pr-4 py-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-brand-500 transition-colors"
          />
          <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <h2 className="text-xs uppercase text-gray-500 font-semibold mb-3 px-2">Chat Contexts</h2>
        
        {loading ? (
          <div className="text-gray-400 text-sm px-2">Loading...</div>
        ) : filteredContexts.length === 0 ? (
          <div className="text-gray-400 text-sm px-2">
            {searchQuery ? 'No matching contexts found' : 'No contexts available'}
          </div>
        ) : (
          filteredContexts.map((context) => (
            <button
              key={context.id}
              onClick={() => onSelectContext(context)}
              className={`w-full text-left p-3 rounded-xl cursor-pointer transition-all border ${
                selectedContext?.id === context.id
                  ? 'bg-brand-600/15 border-brand-500/50 shadow-md'
                  : 'bg-gray-900/40 border-gray-800/80 hover:bg-gray-800/50'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-gray-800 flex items-center justify-center text-xl shrink-0">
                  {context.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm text-gray-200 truncate">{context.title}</h4>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">{context.difficulty}</span>
                  </div>
                  <p className="text-xs text-gray-400 truncate mt-0.5">{context.description}</p>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
      
      <div className="p-3 border-t border-gray-800 bg-gray-950/50 flex items-center justify-between text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <span>Local Chat Contexts (Active)</span>
        </div>
        {onClearChat && (
          <button
            onClick={onClearChat}
            className="hover:text-red-400 transition-colors p-1"
            title="Clear current transcript"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
