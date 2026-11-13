'use client'

import { useState, useRef, useEffect } from 'react'
import { ChatContext, Message } from '@/types/chat'
import { analyzeGrammar, GrammarSuggestion } from '@/lib/grammarChecker'
import { uid } from '@/lib/uid'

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

export default function ChatWindow({ context, onVideoCallClick, onBack }: ChatWindowProps) {
  // Người dùng là người mở đầu: chat mới bắt đầu trống, không có lời chào của AI
  const [messages, setMessages] = useState<Message[]>(() => loadSaved(context.id) ?? [])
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

  // Kiểm tra ngữ pháp sau khi người dùng ngừng gõ 0,5 giây (đỡ nhấp nháy khi đang gõ dở)
  useEffect(() => {
    if (!showGrammar || !input.trim()) {
      setGrammarFeedback(null)
      return
    }
    const timer = setTimeout(() => setGrammarFeedback(analyzeGrammar(input)), 500)
    return () => clearTimeout(timer)
  }, [input, showGrammar])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isLoading) return

    const userMessage: Message = {
      id: uid(),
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
        id: uid(),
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
    <div className="flex h-full min-h-0 flex-col bg-nb-bg">
      {/* Header của đoạn chat */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-nb-ink bg-white p-3 sm:p-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chat list"
              className="nb-btn px-2.5 py-1.5 text-sm md:hidden"
            >
              ←
            </button>
          )}
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-nb-ink bg-nb-yellow text-2xl shadow-nb-sm">
            {context.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-extrabold text-nb-ink">{context.title}</h2>
              {context.difficulty && (
                <span className="nb-badge shrink-0 !text-[10px]">{context.difficulty}</span>
              )}
            </div>
            <p className="mt-0.5 hidden truncate text-xs font-medium text-zinc-700 sm:block">
              {context.description}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGrammar(!showGrammar)}
            className="nb-btn hidden items-center gap-1.5 !bg-white px-3 py-1.5 text-xs md:flex"
          >
            <span>
              Grammar Tutor:{' '}
              <strong className={showGrammar ? 'text-emerald-700' : 'text-zinc-500'}>
                {showGrammar ? 'ON' : 'OFF'}
              </strong>
            </span>
          </button>

          {/* Nút gọi video ở góc trên của đoạn chat */}
          <button
            type="button"
            onClick={onVideoCallClick}
            aria-label="Start video call"
            className="nb-btn nb-btn-primary flex items-center gap-2 px-3 py-2 text-sm sm:px-4"
          >
            <span aria-hidden>📹</span>
            <span className="hidden sm:inline">Call</span>
          </button>
        </div>
      </div>

      {/* Danh sách tin nhắn */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="my-2 flex justify-center">
          <span className="rounded-full border-2 border-nb-ink bg-white px-3 py-1 text-xs font-semibold text-nb-ink shadow-nb-sm">
            Session started. Data will auto-wipe upon browser closure.
          </span>
        </div>

        {messages.length === 0 && !isLoading && (
          <div className="py-8 text-center text-zinc-800">
            <p className="text-lg font-bold">Start a conversation: {context.title}</p>
            <p className="mt-2 text-sm font-medium">
              Say hello first, the AI will answer you in character
            </p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-nb-ink bg-nb-yellow text-sm">
                {context.icon}
              </div>
            )}
            <div className="max-w-[80%] space-y-1.5">
              <div
                className={`border-2 border-nb-ink p-3.5 text-sm font-medium text-nb-ink shadow-nb ${
                  message.role === 'user'
                    ? 'rounded-2xl rounded-tr-none bg-nb-pink'
                    : 'rounded-2xl rounded-tl-none bg-white'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>
              <p
                className={`text-xs font-medium text-zinc-600 ${
                  message.role === 'user' ? 'text-right' : ''
                }`}
              >
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            {message.role === 'user' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-nb-ink bg-nb-pink text-[10px] font-extrabold text-nb-ink">
                YOU
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-nb-ink bg-nb-yellow text-sm">
              {context.icon}
            </div>
            <div className="rounded-2xl rounded-tl-none border-2 border-nb-ink bg-white p-3.5 shadow-nb">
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
      <div className="pb-safe shrink-0 border-t-2 border-nb-ink bg-nb-sidebar p-3 sm:p-4">
        {error && (
          <div
            role="alert"
            className="mb-3 flex items-start justify-between gap-2 rounded-xl border-2 border-nb-ink bg-nb-coral p-3 text-xs font-semibold text-nb-ink shadow-nb-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="font-extrabold hover:opacity-70"
            >
              ✕
            </button>
          </div>
        )}

        {grammarFeedback && (
          <div className="mb-3 space-y-1 rounded-xl border-2 border-nb-ink bg-nb-lavender p-3 text-xs shadow-nb-sm">
            <div className="flex items-center gap-1.5 font-extrabold text-nb-ink">
              <span>AI Grammar Assistant Feedback</span>
            </div>
            <p className="font-medium text-nb-ink">{grammarFeedback.message}</p>
            {grammarFeedback.corrected && (
              <button
                type="button"
                onClick={applyCorrection}
                className="font-bold text-nb-ink underline decoration-2 hover:bg-nb-yellow"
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
          className="flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_INPUT_CHARS}
            placeholder="Type your response in English..."
            autoComplete="off"
            enterKeyHint="send"
            className="nb-input w-full flex-1 px-4 py-3 text-base font-medium"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="nb-btn nb-btn-primary flex shrink-0 items-center gap-2 px-5 py-3 text-sm"
          >
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  )
}
