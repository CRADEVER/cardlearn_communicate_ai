'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { ChatContext } from '@/types/chat'

interface VideoCallProps {
  context: ChatContext
  onClose: () => void
}

type CallMsg = { id: string; role: 'user' | 'assistant'; content: string }

/* ---------------- Nhân vật 3D (placeholder, sau này thay bằng VRM) ---------------- */
function VTuberAvatar({ isSpeaking }: { isSpeaking: boolean }) {
  const groupRef = useRef<THREE.Group>(null)
  const leftEyeRef = useRef<THREE.Mesh>(null)
  const rightEyeRef = useRef<THREE.Mesh>(null)
  const mouthRef = useRef<THREE.Mesh>(null)

  // Mọi trạng thái hoạt ảnh nằm trong ref: không gây re-render React
  const speakingRef = useRef(isSpeaking)
  const blink = useRef({ nextAt: 2, closedUntil: 0 })
  const mouthOpen = useRef(0.6)

  useEffect(() => {
    speakingRef.current = isSpeaking
  }, [isSpeaking])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime

    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * 2) * 0.05
      groupRef.current.rotation.y = Math.sin(t * 1.2) * 0.05
    }

    // Chớp mắt ngẫu nhiên mỗi 2-6 giây
    const b = blink.current
    if (t >= b.nextAt) {
      b.closedUntil = t + 0.12
      b.nextAt = t + 2 + Math.random() * 4
    }
    const eyeY = t < b.closedUntil ? 0.1 : 1
    if (leftEyeRef.current) leftEyeRef.current.scale.y = eyeY
    if (rightEyeRef.current) rightEyeRef.current.scale.y = eyeY

    // Mở miệng theo nhịp khi nói (lip-sync giả lập, chưa theo âm thanh thật)
    const target = speakingRef.current ? 1.5 + Math.abs(Math.sin(t * 11)) * 2.5 : 0.6
    mouthOpen.current = THREE.MathUtils.damp(mouthOpen.current, target, 20, delta)
    if (mouthRef.current) mouthRef.current.scale.y = mouthOpen.current
  })

  return (
    <group ref={groupRef}>
      {/* Đầu */}
      <mesh>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color="#ffedd5" />
      </mesh>

      {/* Tóc: chỏm trên + mái, chừa mặt */}
      <mesh position={[0, 0.02, 0]} rotation={[-0.15, 0, 0]}>
        <sphereGeometry args={[1.06, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
        <meshStandardMaterial color="#6d28d9" />
      </mesh>
      {/* Tóc phía sau */}
      <mesh position={[0, 0, -0.25]}>
        <sphereGeometry args={[1.05, 32, 32]} />
        <meshStandardMaterial color="#5b21b6" />
      </mesh>

      {/* Mắt (điểm sáng là con nên chớp theo mắt) */}
      <mesh ref={leftEyeRef} position={[-0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
        <mesh position={[-0.03, 0.03, 0.1]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </mesh>
      <mesh ref={rightEyeRef} position={[0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
        <mesh position={[-0.03, 0.03, 0.1]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </mesh>

      {/* Má hồng */}
      <mesh position={[-0.4, -0.1, 0.8]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#f472b6" transparent opacity={0.3} />
      </mesh>
      <mesh position={[0.4, -0.1, 0.8]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#f472b6" transparent opacity={0.3} />
      </mesh>

      {/* Miệng */}
      <mesh ref={mouthRef} position={[0, -0.35, 0.9]}>
        <boxGeometry args={[0.25, 0.05, 0.1]} />
        <meshBasicMaterial color="#e11d48" />
      </mesh>
    </group>
  )
}

/* ---------------- Màn hình cuộc gọi ---------------- */
export default function VideoCall({ context, onClose }: VideoCallProps) {
  const [messages, setMessages] = useState<CallMsg[]>(() =>
    context.first_message
      ? [{ id: 'greeting', role: 'assistant', content: context.first_message }]
      : []
  )
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [speechRate, setSpeechRate] = useState(1.0)
  const [supported, setSupported] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [textInput, setTextInput] = useState('')

  // Ref để các callback gắn một lần (micro) luôn thấy giá trị mới nhất
  const recognitionRef = useRef<any>(null)
  const messagesRef = useRef<CallMsg[]>(messages)
  const rateRef = useRef(speechRate)
  const loadingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const sendRef = useRef<(text: string) => void>(() => {})
  const unlockedRef = useRef(false)
  const endRef = useRef<HTMLDivElement>(null)

  messagesRef.current = messages
  rateRef.current = speechRate

  // Cuộn transcript xuống cuối
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  /* ---------- Giọng nói ra ---------- */
  const speak = useCallback((text: string) => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (!synth) return

    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = rateRef.current

    const voices = synth.getVoices()
    const voice =
      voices.find((v) => v.lang === 'en-US' && /google|natural|online/i.test(v.name)) ??
      voices.find((v) => v.lang === 'en-US') ??
      voices.find((v) => v.lang.startsWith('en'))
    if (voice) utterance.voice = voice

    utterance.onstart = () => setIsSpeaking(true)
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)
    synth.speak(utterance)
  }, [])

  // iOS Safari chặn tiếng nếu lần đầu không phát ngay trong thao tác chạm.
  // Phát một câu rỗng ở lần chạm đầu để "mở khóa" loa.
  const unlockSpeech = () => {
    if (unlockedRef.current || !window.speechSynthesis) return
    unlockedRef.current = true
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
  }

  /* ---------- Gửi tin lên AI ---------- */
  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || loadingRef.current) return

      loadingRef.current = true
      setIsLoading(true)
      setError(null)
      window.speechSynthesis?.cancel()
      setIsSpeaking(false)

      const history = messagesRef.current.map((m) => ({ role: m.role, content: m.content }))
      const userMsg: CallMsg = { id: crypto.randomUUID(), role: 'user', content: text }
      setMessages((prev) => [...prev, userMsg])

      const controller = new AbortController()
      abortRef.current = controller

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            contextId: context.id,
            conversationHistory: history,
          }),
          signal: controller.signal,
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.response) {
          throw new Error(data.message ?? 'Có lỗi xảy ra, bạn thử nói lại nhé.')
        }

        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: 'assistant', content: data.response },
        ])
        speak(data.response)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        console.error('Call error:', err)
        // Gỡ tin lỗi để lịch sử gửi lên AI không có hai lượt "user" liên tiếp
        setMessages((prev) => prev.filter((m) => m.id !== userMsg.id))
        setError(err instanceof Error ? err.message : 'Có lỗi xảy ra, bạn thử nói lại nhé.')
      } finally {
        loadingRef.current = false
        if (!controller.signal.aborted) setIsLoading(false)
      }
    },
    [context.id, speak]
  )
  sendRef.current = sendMessage

  /* ---------- Giọng nói vào (khởi tạo một lần) ---------- */
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setSupported(false)
      return
    }
    setSupported(true)

    const rec = new SR()
    rec.continuous = false
    rec.interimResults = false
    rec.lang = 'en-US'

    rec.onresult = (event: any) => {
      const text = event.results?.[0]?.[0]?.transcript
      if (text) sendRef.current(text)
    }
    rec.onerror = (event: any) => {
      setIsListening(false)
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Bạn cần cho phép truy cập micro trong trình duyệt để nói chuyện.')
      } else if (event.error === 'no-speech') {
        setError('Mình không nghe thấy gì, bạn thử nói lại nhé.')
      } else if (event.error !== 'aborted') {
        setError('Micro gặp lỗi, bạn thử lại nhé.')
      }
    }
    rec.onend = () => setIsListening(false)

    recognitionRef.current = rec

    return () => {
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      rec.abort()
    }
  }, [])

  // Đọc lời chào khi bắt đầu gọi (trình duyệt có thể chặn nếu chưa có thao tác chạm)
  useEffect(() => {
    if (context.first_message) speak(context.first_message)
    return () => {
      window.speechSynthesis?.cancel()
      abortRef.current?.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleListening = () => {
    const rec = recognitionRef.current
    if (!rec || isLoading) return
    unlockSpeech()

    if (isListening) {
      rec.stop()
      return
    }
    // Ngắt giọng AI trước khi nghe để micro không thu lại tiếng loa
    window.speechSynthesis?.cancel()
    setIsSpeaking(false)
    setError(null)
    try {
      rec.start()
      setIsListening(true)
    } catch {
      // start() ném lỗi nếu micro đang chạy, bỏ qua
    }
  }

  const handleEndCall = useCallback(() => {
    recognitionRef.current?.abort()
    window.speechSynthesis?.cancel()
    abortRef.current?.abort()
    onClose()
  }, [onClose])

  // Nhấn Esc để cúp máy
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleEndCall()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleEndCall])

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')
  const status = isListening
    ? { text: 'Listening to you...', color: 'bg-yellow-400' }
    : isLoading
      ? { text: 'Thinking...', color: 'bg-purple-400' }
      : isSpeaking
        ? { text: 'Speaking...', color: 'bg-brand-400' }
        : { text: 'Your turn', color: 'bg-emerald-400' }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Video call: ${context.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-xl"
    >
      {/* Header */}
      <div className="pt-safe flex h-16 shrink-0 items-center justify-between border-b border-gray-800 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-3 w-3 shrink-0 animate-ping rounded-full bg-red-500" />
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-white">{context.title}</h3>
            <p className="text-xs text-emerald-400">Connected</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleEndCall}
          aria-label="End call"
          className="rounded-xl bg-red-500/20 p-2 text-red-400 transition-colors hover:bg-red-500/30"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {/* Khu vực nhân vật */}
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center bg-gradient-to-b from-gray-950 via-cyber-dark to-gray-950 p-4">
          <div className="relative h-56 w-56 sm:h-72 sm:w-72 md:h-96 md:w-96">
            <Canvas camera={{ position: [0, 0.1, 4.2], fov: 40 }} dpr={[1, 2]}>
              <ambientLight intensity={0.7} />
              <directionalLight position={[3, 4, 5]} intensity={1.2} />
              <VTuberAvatar isSpeaking={isSpeaking} />
              <OrbitControls
                enableZoom={false}
                enablePan={false}
                minPolarAngle={Math.PI / 2.6}
                maxPolarAngle={Math.PI / 1.8}
                minAzimuthAngle={-0.8}
                maxAzimuthAngle={0.8}
              />
            </Canvas>

            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-gray-800 bg-black/60 px-4 py-1 text-xs text-gray-300 backdrop-blur-md">
              <span className={`h-2 w-2 rounded-full ${status.color}`} />
              <span>{status.text}</span>
            </div>
          </div>

          {/* Thanh âm thanh: chỉ nhảy khi AI đang nói */}
          <div className="my-3 flex h-8 items-end gap-1.5" aria-hidden>
            {['bg-brand-500', 'bg-cyber-neon', 'bg-emerald-400', 'bg-brand-400', 'bg-purple-400'].map(
              (color, i) => (
                <div
                  key={color}
                  className={`h-2 w-1.5 rounded-full ${color} ${isSpeaking ? 'animate-sound-wave' : ''}`}
                  style={{ animationDelay: `${i * 0.1}s` }}
                />
              )
            )}
          </div>

          {/* Phụ đề */}
          <div className="w-full max-w-xl rounded-2xl border border-gray-800 bg-gray-900/80 px-4 py-3 text-center backdrop-blur-md">
            <p className="mb-1 text-xs font-semibold uppercase text-gray-400">AI says</p>
            <p className="text-sm font-medium italic text-white">
              {lastAssistant?.content ?? 'Press the mic and say hello!'}
            </p>
          </div>
        </div>

        {/* Bảng điều khiển */}
        <div className="pb-safe flex max-h-[45%] w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-gray-800 bg-gray-950 p-4 md:max-h-none md:w-80 md:border-l md:border-t-0">
          {supported === false ? (
            <div className="space-y-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-xs text-yellow-300">
              <p>Trình duyệt này không hỗ trợ nhận giọng nói. Hãy dùng Chrome hoặc Edge, hoặc gõ tin nhắn bên dưới (AI vẫn sẽ nói lại bằng giọng).</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  unlockSpeech()
                  sendMessage(textInput)
                  setTextInput('')
                }}
                className="flex gap-2"
              >
                <input
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  maxLength={1000}
                  disabled={isLoading}
                  placeholder="Type in English..."
                  className="min-w-0 flex-1 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-base text-gray-100 focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoading || !textInput.trim()}
                  className="rounded-lg bg-brand-600 px-3 py-2 text-sm text-white disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleListening}
              disabled={isLoading || supported === null}
              className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl py-5 font-semibold text-white shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                isListening
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-gradient-to-r from-brand-600 to-cyber-neon hover:opacity-90'
              }`}
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-full bg-white/20 ${isListening ? 'animate-pulse' : ''}`}>
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
              <span className="text-sm">{isListening ? 'Tap to stop' : 'Tap to speak'}</span>
            </button>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-900/60 p-3 text-xs">
            <div className="flex justify-between text-gray-300">
              <label htmlFor="speech-rate">Speech rate</label>
              <span>{speechRate.toFixed(1)}x</span>
            </div>
            <input
              id="speech-rate"
              type="range"
              min="0.7"
              max="1.3"
              step="0.1"
              value={speechRate}
              onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
              className="w-full accent-brand-500"
            />
          </div>

          {/* Toàn bộ hội thoại trong cuộc gọi */}
          <div className="scrollbar-thin min-h-[8rem] flex-1 overflow-y-auto rounded-xl border border-gray-800 bg-gray-900 p-3">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Conversation</h4>
            <div className="space-y-2 text-sm">
              {messages.map((m) => (
                <div key={m.id} className={m.role === 'user' ? 'text-brand-400' : 'text-emerald-400'}>
                  <span className="text-xs text-gray-500">{m.role === 'user' ? 'You: ' : 'AI: '}</span>
                  {m.content}
                </div>
              ))}
              {isLoading && <div className="animate-pulse text-yellow-400">AI is thinking...</div>}
              <div ref={endRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}