'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BarChart3, FileText, Mic, Play, Square, Volume2, VolumeX } from 'lucide-react'
import type { ChatContext, Evaluation, Message } from '@/types/chat'
import { useBrowserVoice } from '@/hooks/useBrowserVoice'
import { useSpeechRecognition, type SpeechResult } from '@/hooks/useSpeechRecognition'
import { formatBand, sessionKey } from '@/lib/ielts'
import { uid } from '@/lib/uid'
import AnalyticsPanel from './AnalyticsPanel'
import SummaryReport from './SummaryReport'

interface SpeakingSessionProps {
  context: ChatContext
  onBack?: () => void
  onRestart: () => void
}

const MAX_INPUT_CHARS = 3000

/* ---------------- Lưu phiên trong sessionStorage (tự xóa khi đóng tab) ---------------- */
type Saved = { messages: Message[]; startedAt: number | null }

function loadSaved(contextId: string): Saved | null {
  try {
    const raw = sessionStorage.getItem(sessionKey(contextId))
    if (!raw) return null
    const p = JSON.parse(raw) as {
      messages: Array<Omit<Message, 'timestamp'> & { timestamp: string }>
      startedAt: number | null
    }
    return {
      startedAt: p.startedAt ?? null,
      messages: p.messages.map((m) => ({ ...m, timestamp: new Date(m.timestamp) })),
    }
  } catch {
    return null
  }
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

type ApiResult = { response: string; evaluation?: Evaluation }

export default function SpeakingSession({ context, onBack, onRestart }: SpeakingSessionProps) {
  const initial = useRef<Saved | null>(null)
  if (initial.current === null) initial.current = loadSaved(context.id) ?? { messages: [], startedAt: null }

  const [messages, setMessages] = useState<Message[]>(initial.current.messages)
  const [startedAt, setStartedAt] = useState<number | null>(initial.current.startedAt)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'session' | 'analysis'>('session')
  const [showReport, setShowReport] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [speechRate, setSpeechRate] = useState(1.0)
  const [textInput, setTextInput] = useState('')
  const [now, setNow] = useState(() => Date.now())

  const messagesRef = useRef<Message[]>(messages)
  const loadingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const rateRef = useRef(speechRate)
  const voiceOnRef = useRef(voiceOn)
  const endRef = useRef<HTMLDivElement>(null)

  messagesRef.current = messages
  rateRef.current = speechRate
  voiceOnRef.current = voiceOn

  // Giọng đọc của giám khảo: giọng có sẵn của trình duyệt, chọn theo config.json
  const { isSpeaking, speak: ttsSpeak, stop: ttsStop, unlock } = useBrowserVoice(context.voice, context.id)

  const evaluatedCount = useMemo(() => messages.filter((m) => m.evaluation).length, [messages])
  const lastUserId = useMemo(() => [...messages].reverse().find((m) => m.role === 'user')?.id, [messages])

  // Lưu phiên
  useEffect(() => {
    try {
      sessionStorage.setItem(sessionKey(context.id), JSON.stringify({ messages, startedAt }))
    } catch {
      // bộ nhớ đầy hoặc bị chặn: bỏ qua
    }
  }, [messages, startedAt, context.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, isLoading])

  // Đồng hồ cả buổi thi
  useEffect(() => {
    if (!startedAt || showReport) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [startedAt, showReport])
  const sessionSec = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0

  const examinerSpeak = useCallback(
    (text: string) => {
      if (voiceOnRef.current) void ttsSpeak(text, { speed: rateRef.current })
    },
    [ttsSpeak]
  )

  const callApi = useCallback(
    async (body: Record<string, unknown>): Promise<ApiResult> => {
      const controller = new AbortController()
      abortRef.current = controller
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contextId: context.id, ...body }),
        signal: controller.signal,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.response) {
        throw new Error(data.message ?? 'Something went wrong. Please try again.')
      }
      return data as ApiResult
    },
    [context.id]
  )

  /* ---------- Giám khảo mở đầu bài thi ---------- */
  const startTest = async () => {
    if (loadingRef.current) return
    unlock() // iOS/Safari chỉ cho phát tiếng nếu đã "mở khóa" trong thao tác chạm
    loadingRef.current = true
    setIsLoading(true)
    setError(null)
    try {
      const data = await callApi({ begin: true, message: '[BEGIN TEST]', conversationHistory: [] })
      setStartedAt(Date.now())
      setNow(Date.now())
      setMessages([{ id: uid(), role: 'assistant', content: data.response, timestamp: new Date() }])
      examinerSpeak(data.response)
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      console.error('Error starting test:', err)
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      loadingRef.current = false
      setIsLoading(false)
    }
  }

  /* ---------- Gửi câu trả lời của thí sinh ---------- */
  const submitAnswer = useCallback(
    async (
      raw: string,
      meta: { inputMode: 'speech' | 'text'; confidence?: number | null; durationSec?: number }
    ) => {
      const text = raw.trim()
      if (!text || loadingRef.current) return

      loadingRef.current = true
      setIsLoading(true)
      setError(null)
      ttsStop()

      const history = messagesRef.current.map((m) => ({ role: m.role, content: m.content }))
      const words = text.split(/\s+/).filter(Boolean).length
      const duration = meta.durationSec ?? 0

      const userMsg: Message = {
        id: uid(),
        role: 'user',
        content: text,
        timestamp: new Date(),
        speech:
          meta.inputMode === 'speech'
            ? {
                durationSec: duration,
                wpm: duration >= 3 ? Math.round(words / (duration / 60)) : null,
                asrConfidence: meta.confidence ?? null,
              }
            : undefined,
      }
      setMessages((prev) => [...prev, userMsg])

      try {
        const data = await callApi({
          message: text,
          conversationHistory: history,
          inputMode: meta.inputMode,
          asrConfidence: meta.confidence ?? null,
          durationSec: meta.inputMode === 'speech' ? duration : null,
        })

        setMessages((prev) => [
          ...prev.map((m) => (m.id === userMsg.id ? { ...m, evaluation: data.evaluation } : m)),
          { id: uid(), role: 'assistant', content: data.response, timestamp: new Date() },
        ])
        examinerSpeak(data.response)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        console.error('Error sending answer:', err)
        // Gỡ lượt lỗi để lịch sử gửi lên AI không có hai lượt "user" liên tiếp
        setMessages((prev) => prev.filter((m) => m.id !== userMsg.id))
        setTextInput(meta.inputMode === 'text' ? text : '')
        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      } finally {
        loadingRef.current = false
        setIsLoading(false)
      }
    },
    [callApi, examinerSpeak, ttsStop]
  )

  /* ---------- Giọng nói vào ---------- */
  const {
    supported: micSupported,
    isListening,
    interim,
    elapsed,
    error: micError,
    clearError: clearMicError,
    start: startListening,
    stop: stopListening,
    cancel: cancelListening,
  } = useSpeechRecognition({
    onResult: (r: SpeechResult) =>
      void submitAnswer(r.text, { inputMode: 'speech', confidence: r.confidence, durationSec: r.durationSec }),
  })

  const toggleMic = () => {
    if (isLoading) return
    unlock()
    if (isListening) {
      stopListening()
      return
    }
    // Ngắt giọng giám khảo trước khi nghe để micro không thu lại tiếng loa
    ttsStop()
    setError(null)
    startListening()
  }

  // Thoát khỏi màn hình: hủy yêu cầu đang chạy (hook tự hủy micro và giọng đọc)
  useEffect(() => () => abortRef.current?.abort(), [])

  const endSession = () => {
    cancelListening()
    ttsStop()
    setShowReport(true)
  }

  const started = messages.length > 0
  const status = isListening
    ? { text: 'Recording', dot: 'bg-red-600 animate-pulse' }
    : isLoading
      ? { text: started ? 'Scoring answer' : 'Starting', dot: 'bg-amber-500' }
      : isSpeaking
        ? { text: 'Examiner speaking', dot: 'bg-navy-600' }
        : started
          ? { text: 'Your turn', dot: 'bg-emerald-600' }
          : { text: 'Not started', dot: 'bg-slate-400' }

  const shownError = error ?? micError

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-100">
      {/* Đầu trang */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Back to module list" className="btn px-2 py-1.5 md:hidden">
              <ArrowLeft aria-hidden className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">{context.title}</h2>
              <span className="chip shrink-0">{context.category}</span>
            </div>
            <p className="mt-0.5 hidden truncate text-xs text-slate-500 sm:block">{context.description}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-sm font-medium text-slate-700 sm:inline" aria-label="Session time">
            {clock(sessionSec)}
          </span>
          <button
            type="button"
            onClick={() => {
              if (voiceOn) ttsStop()
              setVoiceOn(!voiceOn)
            }}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Mute examiner voice' : 'Unmute examiner voice'}
            title={voiceOn ? 'Examiner voice on' : 'Examiner voice off'}
            className="btn px-2.5 py-2"
          >
            {voiceOn ? <Volume2 aria-hidden className="h-4 w-4" /> : <VolumeX aria-hidden className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={endSession}
            disabled={evaluatedCount === 0}
            className="btn btn-primary px-3 py-2"
            title={evaluatedCount === 0 ? 'Answer at least one question to generate a report' : undefined}
          >
            <FileText aria-hidden className="h-4 w-4" />
            <span className="hidden sm:inline">End and view report</span>
            <span className="sm:hidden">Report</span>
          </button>
        </div>
      </div>

      {/* Tab chuyển giữa phỏng vấn và phân tích (màn hình hẹp) */}
      <div role="tablist" className="grid shrink-0 grid-cols-2 border-b border-slate-200 bg-white text-sm font-medium xl:hidden">
        {(
          [
            ['session', 'Interview', null],
            ['analysis', 'Evaluation', evaluatedCount],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 ${
              tab === key ? 'border-navy-700 text-navy-900' : 'border-transparent text-slate-500'
            }`}
          >
            {key === 'analysis' && <BarChart3 aria-hidden className="h-4 w-4" />}
            {label}
            {count ? <span className="chip">{count}</span> : null}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Cột phỏng vấn */}
        <section
          aria-label="Interview"
          className={`${tab === 'session' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col xl:flex`}
        >
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5">
            {!started ? (
              <div className="mx-auto mt-6 max-w-xl panel p-6">
                <h3 className="font-serif text-2xl font-semibold text-navy-900">{context.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{context.description}</p>
                <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                  <li>The examiner speaks first and will not comment on your answers during the test.</li>
                  <li>Press the microphone, answer in English, then press it again to send.</li>
                  <li>Bands for four criteria and pronunciation alerts appear in the Evaluation panel after each answer.</li>
                  <li>Select End and view report when you finish.</li>
                </ul>
                <button type="button" onClick={startTest} disabled={isLoading} className="btn btn-primary mt-5 px-4 py-2.5">
                  <Play aria-hidden className="h-4 w-4" />
                  {isLoading ? 'Starting…' : 'Begin test'}
                </button>
              </div>
            ) : (
              <ol className="mx-auto max-w-3xl space-y-4">
                {messages.map((m) => {
                  const isUser = m.role === 'user'
                  return (
                    <li key={m.id}>
                      <div className="mb-1 flex items-center gap-2 text-xs">
                        <span className={`font-semibold ${isUser ? 'text-navy-800' : 'text-slate-600'}`}>
                          {isUser ? 'Candidate' : 'Examiner'}
                        </span>
                        <span className="text-slate-400">
                          {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div
                        className={`rounded border px-3.5 py-2.5 text-[15px] leading-relaxed ${
                          isUser
                            ? 'border-navy-200 bg-navy-50 text-navy-950'
                            : 'border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      </div>
                      {isUser && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {m.speech?.wpm != null && <span className="chip">{m.speech.wpm} words/min</span>}
                          {m.speech?.asrConfidence != null && (
                            <span className="chip">Recognition {Math.round(m.speech.asrConfidence * 100)}%</span>
                          )}
                          {m.evaluation ? (
                            <span className="chip border-navy-200 bg-navy-50 text-navy-800">
                              Est. band {formatBand(m.evaluation.overall)}
                            </span>
                          ) : isLoading && m.id === lastUserId ? (
                            <span className="chip">Scoring…</span>
                          ) : (
                            <span className="chip">Not scored</span>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
                {isLoading && messages[messages.length - 1]?.role === 'user' && (
                  <li className="text-xs text-slate-500">Examiner is preparing the next question…</li>
                )}
                <div ref={endRef} />
              </ol>
            )}
          </div>

          {/* Khu thu âm */}
          <div className="pb-safe shrink-0 border-t border-slate-200 bg-white p-3 sm:p-4">
            {shownError && (
              <div
                role="alert"
                className="mb-3 flex items-start justify-between gap-2 rounded border border-red-200 bg-red-50 p-2.5 text-sm text-red-900"
              >
                <span>{shownError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    clearMicError()
                  }}
                  aria-label="Dismiss error"
                  className="font-medium hover:opacity-70"
                >
                  ✕
                </button>
              </div>
            )}

            {micSupported === false ? (
              // Trình duyệt không có nhận giọng nói (Firefox...): cho gõ câu trả lời
              <div className="space-y-2">
                <p className="text-xs leading-relaxed text-slate-600">
                  This browser has no speech recognition. Use Chrome or Edge to record your voice. You can type an answer here, but
                  Fluency and Pronunciation are not rated for typed answers.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    unlock()
                    const t = textInput
                    setTextInput('')
                    void submitAnswer(t, { inputMode: 'text' })
                  }}
                  className="flex items-end gap-2"
                >
                  <textarea
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        e.currentTarget.form?.requestSubmit()
                      }
                    }}
                    maxLength={MAX_INPUT_CHARS}
                    rows={2}
                    disabled={isLoading || !started}
                    placeholder={started ? 'Type your answer in English' : 'Begin the test first'}
                    className="input resize-none"
                  />
                  <button type="submit" disabled={isLoading || !started || !textInput.trim()} className="btn btn-primary px-4 py-2.5">
                    Send
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={!started || isLoading || micSupported === null}
                  aria-label={isListening ? 'Stop recording and send answer' : 'Start recording answer'}
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    isListening ? 'bg-red-600 ring-4 ring-red-200 hover:bg-red-700' : 'bg-navy-800 hover:bg-navy-700'
                  }`}
                >
                  {isListening ? <Square aria-hidden className="h-5 w-5 fill-current" /> : <Mic aria-hidden className="h-6 w-6" />}
                </button>

                <div className="min-w-0 flex-1" aria-live="polite">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${status.dot}`} />
                    {status.text}
                    {isListening && <span className="font-normal text-slate-500">{clock(elapsed)}</span>}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
                    {isListening
                      ? interim || 'Listening. Speak now, then press the button to send.'
                      : started
                        ? 'Press the microphone to answer.'
                        : 'Begin the test to enable recording.'}
                  </p>
                </div>

                <label className="hidden shrink-0 text-xs text-slate-500 sm:block">
                  <span className="mb-0.5 block">Examiner speed</span>
                  <select
                    value={speechRate}
                    onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                    className="rounded border border-slate-300 bg-white px-1.5 py-1 text-sm text-slate-800"
                  >
                    {[0.8, 0.9, 1.0, 1.1, 1.2].map((r) => (
                      <option key={r} value={r}>
                        {r.toFixed(1)}x
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </section>

        {/* Cột phân tích */}
        <aside
          aria-label="Evaluation"
          className={`${tab === 'analysis' ? 'flex' : 'hidden'} min-h-0 w-full shrink-0 flex-col border-l border-slate-200 xl:flex xl:w-[24rem] 2xl:w-[26rem]`}
        >
          <AnalyticsPanel messages={messages} isScoring={isLoading && messages[messages.length - 1]?.role === 'user'} />
        </aside>
      </div>

      {showReport && (
        <SummaryReport
          context={context}
          messages={messages}
          startedAt={startedAt}
          onClose={() => setShowReport(false)}
          onRestart={onRestart}
        />
      )}
    </div>
  )
}
