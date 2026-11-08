'use client'

import { useState, useRef, useEffect } from 'react'
import { ChatContext, Message } from '@/types/chat'
import { analyzeGrammar, GrammarSuggestion } from '@/lib/grammarChecker'

interface ChatWindowProps {
  context: ChatContext
  onVideoCallClick: () => void
}

export default function ChatWindow({ context, onVideoCallClick }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [grammarFeedback, setGrammarFeedback] = useState<GrammarSuggestion | null>(null)
  const [showGrammar, setShowGrammar] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Send initial greeting when component mounts
  useEffect(() => {
    const sendGreeting = async () => {
      setIsLoading(true)
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: 'Hello, please introduce yourself and the scenario.',
            systemPrompt: context.system_prompt,
            conversationHistory: []
          })
        })

        const data = await response.json()

        if (data.error) {
          throw new Error(data.error)
        }

        const greetingMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: data.response,
          timestamp: new Date()
        }

        setMessages([greetingMessage])
      } catch (error) {
        console.error('Error sending greeting:', error)
      } finally {
        setIsLoading(false)
      }
    }

    sendGreeting()
  }, [context.id, context.system_prompt])

  // Check grammar as user types
  useEffect(() => {
    if (input.trim() && showGrammar) {
      const feedback = analyzeGrammar(input)
      setGrammarFeedback(feedback)
    } else {
      setGrammarFeedback(null)
    }
  }, [input, showGrammar])

  const handleSend = async () => {
    if (!input.trim()) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setGrammarFeedback(null)
    setIsLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input,
          systemPrompt: context.system_prompt,
          conversationHistory: messages
        })
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error)
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date()
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      console.error('Error sending message:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const applyCorrection = () => {
    if (grammarFeedback?.corrected) {
      setInput(grammarFeedback.corrected)
      setGrammarFeedback(null)
    }
  }

  return (
    <div className="flex flex-col h-full bg-cyber-dark">
      {/* Scenario Active Banner */}
      <div className="p-4 bg-gray-900/60 border-b border-gray-800 flex items-center justify-between backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center text-2xl">
            {context.icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-white text-base">{context.title}</h2>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/30">{context.difficulty}</span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">{context.description}</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2">
          <button
            onClick={() => setShowGrammar(!showGrammar)}
            className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 flex items-center gap-1.5 transition-colors"
          >
            <svg className="w-3.5 h-3.5 text-cyber-neon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <span>Grammar Tutor: <strong className={showGrammar ? 'text-emerald-400' : 'text-gray-500'}>{showGrammar ? 'ON' : 'OFF'}</strong></span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="flex justify-center my-2">
          <span className="text-xs text-gray-500 bg-gray-900/80 px-3 py-1 rounded-full border border-gray-800">
            Session started. Data will auto-wipe upon browser closure.
          </span>
        </div>

        {messages.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p className="text-lg">Start a conversation with {context.title}</p>
            <p className="text-sm mt-2">Type your message below to begin practicing English</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-brand-600/30 border border-brand-500/40 flex items-center justify-center text-sm shrink-0">
                  {context.icon}
                </div>
              )}
              <div className="max-w-[80%] space-y-1">
                <div
                  className={`p-3.5 rounded-2xl text-sm ${
                    message.role === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-none'
                      : 'bg-gray-900 border border-gray-800 text-gray-200 rounded-tl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
                <p className={`text-xs ${
                  message.role === 'user' ? 'text-brand-300 text-right' : 'text-gray-500'
                }`}>
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
              {message.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-xs font-bold text-gray-300 shrink-0">
                  YOU
                </div>
              )}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex justify-start gap-3">
            <div className="w-8 h-8 rounded-full bg-brand-600/30 border border-brand-500/40 flex items-center justify-center text-sm shrink-0">
              {context.icon}
            </div>
            <div className="bg-gray-900 rounded-2xl rounded-tl-none p-3.5 border border-gray-800">
              <div className="flex space-x-2">
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-gray-800 bg-gray-900/40 backdrop-blur-md">
        {/* Grammar Feedback */}
        {grammarFeedback && (
          <div className="mb-3 p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-purple-300 font-semibold">
              <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>AI Grammar Assistant Feedback</span>
            </div>
            <p className="text-gray-300">{grammarFeedback.message}</p>
            {grammarFeedback.corrected && (
              <button
                onClick={applyCorrection}
                className="text-purple-400 hover:text-purple-300 underline"
              >
                Apply correction: "{grammarFeedback.corrected}"
              </button>
            )}
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your response in English..."
              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-brand-500 transition-colors"
              disabled={isLoading}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm transition-colors flex items-center gap-2 shadow-lg shadow-brand-600/30 shrink-0"
          >
            <span>Send</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  )
}
