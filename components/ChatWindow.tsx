'use client'

import { useState, useRef, useEffect } from 'react'
import { ChatContext, Message } from '@/types/chat'
import { analyzeGrammar, GrammarSuggestion } from '@/lib/grammarChecker'

interface ChatWindowProps {
  context: ChatContext
  onVideoCallClick: () => void
  onBack?: () => void
}

const MAX_INPUT_CHARS = 1000
const storageKey = (contextId: string) => `chat:${contextId}`

// Đọc chat đã lưu của ngữ cảnh này (sessionStorage tự xóa khi đóng tab)
function loadSaved(contextId: string): Message[] | null {
  try {
    const raw = sessionStorage.getItem(storageKey(contextId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Array<Omit<Message, 'timestamp'> & { timestamp: string }>
    return parsed.map((m) => ({ ...m, timestamp: new Date(m.timestamp) }))
  } catch {
    return null
  }
}

function makeGreeting(context: ChatContext): Message[] {
  if (!context.first_message) return []
  return [
    {
      id: 'greeting',
      role: 'assistant',
      content: context.first_message,
      timestamp: new Date(),
    },
  ]
}

export default function ChatWindow({ context, onVideoCallClick, onBack }: ChatWindowProps) {
  // Lời chào lấy từ dữ liệu có sẵn, không gọi AI
  const [messages, setMessages] = useState<Message[]>(
    () => loadSaved(context.id) ?? makeGreeting(context)
  )
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [grammarFeedback, setGrammarFeedback] = useState<GrammarSuggestion | null>(null)
  const [showGrammar, setShowGrammar] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Cuộn xuống tin mới nhất
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  // Lưu chat theo từng ngữ cảnh
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(context.id), JSON.stringify(messages))
    } catch {
      // bộ nhớ đầy hoặc bị chặn: bỏ qua, chat vẫn chạy bình thường
    }
  }, [messages, context.id])

  // Kiểm tra ngữ pháp khi gõ
  useEffect(() => {
    if (input.trim() && showGrammar) {
      setGrammarFeedback(analyzeGrammar(input))
    } else {
      setGrammarFeedback(null)
    }
  }, [input, showGrammar])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isLoading) return

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    }

    const historyToSend = messages // lịch sử TRƯỚC tin vừa gõ
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setGrammarFeedback(null)
    setError(null)
    setIsLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          contextId: context.id,
          conversationHistory: historyToSend.map((m) => ({ role: m.role, content: m.content })),
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok || !data.response) {
        throw new Error(data.message ?? 'Something went wrong. Please try again.')
      }

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, assistantMessage])
    } catch (err) {
      console.error('Error sending message:', err)
      // Gỡ tin vừa gửi và trả lại nội dung vào ô nhập để người dùng gửi lại,
      // và không lưu tin lỗi vào lịch sử gửi cho AI
      setMessages((prev) => prev.filter((m) => m.id !== userMessage.id))
      setInput(text)
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const applyCorrection = () => {
    if (grammarFeedback?.corrected) {
      setInput(grammarFeedback.corrected)
      setGrammarFeedback(null)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-cyber-dark">
      {/* Header của đoạn chat */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-800 bg-gray-900/60 p-3 backdrop-blur-sm sm:p-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chat list"
              className="rounded-lg p-2 text-gray-300 hover:bg-white/10 md:hidden"
            >
              ←
            </button>
          )}
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-600/20 text-2xl">
            {context.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-bold text-white">{context.title}</h2>
              {context.difficulty && (
                <span className="shrink-0 rounded border border-brand-500/30 bg-brand-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-400">
                  {context.difficulty}
                </span>
              )}
            </div>
            <p className="mt-0.5 hidden truncate text-xs text-gray-400 sm:block">
              {context.description}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGrammar(!showGrammar)}
            className="hidden items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-1.5 text-xs text-gray-300 transition-colors hover:bg-gray-700 md:flex"
          >
            <span>
              Grammar Tutor:{' '}
              <strong className={showGrammar ? 'text-emerald-400' : 'text-gray-500'}>
                {showGrammar ? 'ON' : 'OFF'}
              </strong>
            </span>
          </button>

          {/* Nút gọi video ở góc trên của đoạn chat */}
          <button
            type="button"
            onClick={onVideoCallClick}
            aria-label="Start video call"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-2 text-sm font-medium text-white shadow-lg shadow-emerald-600/30 transition-all hover:from-emerald-400 hover:to-teal-500 active:scale-95 sm:px-4"
          >
            <span aria-hidden>📹</span>
            <span className="hidden sm:inline">Call</span>
          </button>
        </div>
      </div>

      {/* Danh sách tin nhắn */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="my-2 flex justify-center">
          <span className="rounded-full border border-gray-800 bg-gray-900/80 px-3 py-1 text-xs text-gray-500">
            Session started. Data will auto-wipe upon browser closure.
          </span>
        </div>

        {messages.length === 0 && !isLoading && (
          <div className="py-8 text-center text-gray-500">
            <p className="text-lg">Start a conversation: {context.title}</p>
            <p className="mt-2 text-sm">Type your message below to begin practicing English</p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-500/40 bg-brand-600/30 text-sm">
                {context.icon}
              </div>
            )}
            <div className="max-w-[80%] space-y-1">
              <div
                className={`rounded-2xl p-3.5 text-sm ${
                  message.role === 'user'
                    ? 'rounded-tr-none bg-brand-600 text-white'
                    : 'rounded-tl-none border border-gray-800 bg-gray-900 text-gray-200'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>
              <p
                className={`text-xs ${
                  message.role === 'user' ? 'text-right text-brand-300' : 'text-gray-500'
                }`}
              >
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            {message.role === 'user' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-700 bg-gray-800 text-xs font-bold text-gray-300">
                YOU
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-500/40 bg-brand-600/30 text-sm">
              {context.icon}
            </div>
            <div className="rounded-2xl rounded-tl-none border border-gray-800 bg-gray-900 p-3.5">
              <div className="flex items-center gap-1.5">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Ô nhập */}
      <div className="pb-safe shrink-0 border-t border-gray-800 bg-gray-900/40 p-3 backdrop-blur-md sm:p-4">
        {error && (
          <div
            role="alert"
            className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-red-400 hover:text-red-200"
            >
              ✕
            </button>
          </div>
        )}

        {grammarFeedback && (
          <div className="mb-3 space-y-1 rounded-xl border border-purple-500/30 bg-purple-950/40 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-purple-300">
              <span>AI Grammar Assistant Feedback</span>
            </div>
            <p className="text-gray-300">{grammarFeedback.message}</p>
            {grammarFeedback.corrected && (
              <button
                type="button"
                onClick={applyCorrection}
                className="text-purple-400 underline hover:text-purple-300"
              >
                Apply correction: &quot;{grammarFeedback.corrected}&quot;
              </button>
            )}
          </div>
        )}

        {/* Nhấn Enter tự submit form, không cần bắt phím riêng */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSend()
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_INPUT_CHARS}
            placeholder="Type your response in English..."
            autoComplete="off"
            enterKeyHint="send"
            className="w-full flex-1 rounded-xl border border-gray-800 bg-gray-900 px-4 py-3 text-base text-gray-100 transition-colors placeholder-gray-500 focus:border-brand-500 focus:outline-none"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-brand-600/30 transition-colors hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  )
}