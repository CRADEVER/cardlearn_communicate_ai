'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { ChatContext, SceneChange } from '@/types/chat'

interface VideoCallProps {
  context: ChatContext
  onClose: () => void
}

type CallMsg = { id: string; role: 'user' | 'assistant'; content: string }
type SceneState = { time: string; background: string }
type AvatarStatus = 'none' | 'loading' | 'ready' | 'error'

const IS_DEV = process.env.NODE_ENV !== 'production'
// Độ hạ tay khỏi tư thế chữ T (radian). Nếu tay giơ LÊN thay vì hạ xuống, đảo dấu hai dòng dùng hằng số này.
const ARM_DOWN = 1.25

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/* ---------------- Thời gian trong ngày → màu nền và độ sáng ---------------- */
type RGBA = [number, number, number, number]
const KEYS: { h: number; tint: RGBA; light: number }[] = [
  { h: 0, tint: [8, 12, 50, 0.55], light: 0.35 },
  { h: 5, tint: [8, 12, 50, 0.55], light: 0.35 },
  { h: 7, tint: [255, 170, 100, 0.14], light: 0.85 },
  { h: 9, tint: [255, 255, 255, 0], light: 1 },
  { h: 16, tint: [255, 255, 255, 0], light: 1 },
  { h: 18, tint: [255, 110, 50, 0.22], light: 0.9 },
  { h: 20, tint: [30, 30, 100, 0.42], light: 0.6 },
  { h: 22, tint: [8, 12, 50, 0.55], light: 0.35 },
  { h: 24, tint: [8, 12, 50, 0.55], light: 0.35 },
]

function getAtmosphere(time: string) {
  const [hh, mm] = time.split(':').map(Number)
  const h = hh + mm / 60
  let a = KEYS[0]
  let b = KEYS[KEYS.length - 1]
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (h >= KEYS[i].h && h <= KEYS[i + 1].h) {
      a = KEYS[i]
      b = KEYS[i + 1]
      break
    }
  }
  const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h)
  const mix = (x: number, y: number) => x + (y - x) * t
  const [r, g, bl, al] = a.tint.map((v, i) => mix(v, b.tint[i]))
  return {
    tint: `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(bl)}, ${al.toFixed(2)})`,
    light: mix(a.light, b.light),
  }
}

function formatTime(time: string) {
  const [hh, mm] = time.split(':').map(Number)
  const suffix = hh >= 12 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`
}

function addMinutes(time: string, minutes: number) {
  const [hh, mm] = time.split(':').map(Number)
  const total = (((hh * 60 + mm + minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/* ---------------- Nhân vật VRM ---------------- */
function VRMAvatar({
  url,
  speakingRef,
  onProgress,
  onLoaded,
  onError,
}: {
  url: string
  speakingRef: MutableRefObject<boolean>
  onProgress: (p: number) => void
  onLoaded: () => void
  onError: (e: unknown) => void
}) {
  const [vrm, setVrm] = useState<VRM | null>(null)
  const blink = useRef({ nextAt: 2, closedUntil: 0 })
  const mouth = useRef(0)

  useEffect(() => {
    let cancelled = false
    let loaded: VRM | null = null

    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))

    loader.load(
      url,
      (gltf) => {
        const v = gltf.userData.vrm as VRM | undefined
        if (!v) {
          onError(new Error('File này không phải VRM hợp lệ'))
          return
        }
        if (cancelled) {
          VRMUtils.deepDispose(v.scene)
          return
        }

        VRMUtils.removeUnnecessaryVertices(gltf.scene)
        VRMUtils.rotateVRM0(v) // model VRM đời 0.x quay mặt ngược, hàm này xoay lại (VRM 1.0 không bị ảnh hưởng)
        v.scene.traverse((obj) => {
          obj.frustumCulled = false
        })

        // Mặc định VRoid xuất ra tư thế chữ T: hạ hai tay xuống
        const leftArm = v.humanoid.getNormalizedBoneNode('leftUpperArm')
        const rightArm = v.humanoid.getNormalizedBoneNode('rightUpperArm')
        if (leftArm) leftArm.rotation.z = -ARM_DOWN
        if (rightArm) rightArm.rotation.z = ARM_DOWN

        loaded = v
        setVrm(v)
        onLoaded()
      },
      (e) => {
        if (e.total) onProgress(e.loaded / e.total)
      },
      (err) => {
        if (!cancelled) onError(err)
      }
    )

    return () => {
      cancelled = true
      if (loaded) VRMUtils.deepDispose(loaded.scene)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  useFrame((state, delta) => {
    if (!vrm) return
    const t = state.clock.elapsedTime
    const em = vrm.expressionManager

    // Chớp mắt ngẫu nhiên mỗi 2-6 giây
    const b = blink.current
    if (t >= b.nextAt) {
      b.closedUntil = t + 0.14
      b.nextAt = t + 2 + Math.random() * 4
    }
    em?.setValue('blink', t < b.closedUntil ? 1 : 0)

    // Mở miệng theo nhịp khi nói (giả lập, sẽ thay bằng âm thanh thật khi có TTS riêng)
    const target = speakingRef.current ? 0.25 + Math.abs(Math.sin(t * 11)) * 0.55 : 0
    mouth.current = THREE.MathUtils.damp(mouth.current, target, 18, delta)
    em?.setValue('aa', mouth.current)
    em?.setValue('happy', 0.2) // mỉm cười nhẹ

    // Thở và nghiêng đầu nhẹ cho đỡ đơ
    const spine = vrm.humanoid.getNormalizedBoneNode('spine')
    if (spine) spine.rotation.x = Math.sin(t * 1.6) * 0.015
    const head = vrm.humanoid.getNormalizedBoneNode('head')
    if (head) {
      head.rotation.y = Math.sin(t * 0.7) * 0.06
      head.rotation.x = Math.sin(t * 0.9) * 0.02
    }

    vrm.update(delta)
  })

  return vrm ? <primitive object={vrm.scene} /> : null
}

/* ---------------- Nhân vật tạm (tình huống chưa có file VRM) ---------------- */
function PlaceholderAvatar({ speakingRef }: { speakingRef: MutableRefObject<boolean> }) {
  const mouthRef = useRef<THREE.Mesh>(null)

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const target = speakingRef.current ? 1.5 + Math.abs(Math.sin(t * 11)) * 2.5 : 0.6
    if (mouthRef.current) {
      mouthRef.current.scale.y = THREE.MathUtils.damp(mouthRef.current.scale.y, target, 20, delta)
    }
  })

  return (
    <group>
      <mesh>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color="#ffedd5" />
      </mesh>
      <mesh position={[-0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
      </mesh>
      <mesh position={[0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
      </mesh>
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

  // Cảnh: giờ + nền hiện tại, và trạng thái chuyển cảnh
  const [scene, setScene] = useState<SceneState>(() => ({
    time: context.scene?.defaultTime ?? '12:00',
    background: context.scene?.defaultBackground ?? '',
  }))
  const [fade, setFade] = useState(false)
  const [caption, setCaption] = useState<string | null>(null)
  const [transitioning, setTransitioning] = useState(false)

  // Trạng thái tải nhân vật
  const [avatarStatus, setAvatarStatus] = useState<AvatarStatus>(context.avatar ? 'loading' : 'none')
  const [avatarProgress, setAvatarProgress] = useState(0)

  // Ref để các callback gắn một lần (micro) luôn thấy giá trị mới nhất
  const recognitionRef = useRef<any>(null)
  const messagesRef = useRef<CallMsg[]>(messages)
  const rateRef = useRef(speechRate)
  const sceneRef = useRef<SceneState>(scene)
  const loadingRef = useRef(false)
  const transitioningRef = useRef(false)
  const speakingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const sendRef = useRef<(text: string) => void>(() => {})
  const unlockedRef = useRef(false)
  const endRef = useRef<HTMLDivElement>(null)

  messagesRef.current = messages
  rateRef.current = speechRate

  const atmosphere = useMemo(() => getAtmosphere(scene.time), [scene.time])
  const bgImage = context.scene?.backgrounds[scene.background]?.image
  const useVrm = !!context.avatar && avatarStatus !== 'error'
  const camY = context.avatar?.cameraY ?? 1.3
  const camDist = context.avatar?.cameraDistance ?? 2.4

  // Tải trước các ảnh nền để lúc chuyển cảnh không bị nháy
  useEffect(() => {
    if (!context.scene) return
    Object.values(context.scene.backgrounds).forEach((b) => {
      const img = new Image()
      img.src = b.image
    })
  }, [context.scene])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const setSpeaking = (v: boolean) => {
    speakingRef.current = v
    setIsSpeaking(v)
  }

  /* ---------- Giọng nói ra (trả về Promise, xong khi nói hết) ---------- */
  const speak = useCallback((text: string): Promise<void> => {
    return new Promise((resolve) => {
      const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
      if (!synth) {
        resolve()
        return
      }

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

      let timer: ReturnType<typeof setTimeout>
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        speakingRef.current = false
        setIsSpeaking(false)
        resolve()
      }
      // Phòng trình duyệt không báo onend
      timer = setTimeout(finish, Math.max(4000, text.length * 120 + 3000))

      utterance.onstart = () => {
        speakingRef.current = true
        setIsSpeaking(true)
      }
      utterance.onend = finish
      utterance.onerror = finish
      synth.speak(utterance)
    })
  }, [])

  // iOS Safari chặn tiếng nếu lần đầu không phát ngay trong thao tác chạm
  const unlockSpeech = () => {
    if (unlockedRef.current || !window.speechSynthesis) return
    unlockedRef.current = true
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
  }

  /* ---------- Chuyển cảnh: tối dần → đổi nền/giờ → hiện chữ → sáng lại ---------- */
  const applyScene = useCallback(
    async (change: SceneChange) => {
      transitioningRef.current = true
      setTransitioning(true)
      setFade(true)
      await sleep(800)

      const next = { ...sceneRef.current }
      if (change.time) next.time = change.time
      if (change.background && context.scene?.backgrounds[change.background]) {
        next.background = change.background
      }
      sceneRef.current = next
      setScene(next)

      if (change.caption) {
        setCaption(change.caption)
        await sleep(2200)
      } else {
        await sleep(500)
      }

      setCaption(null)
      setFade(false)
      await sleep(800)
      transitioningRef.current = false
      setTransitioning(false)
    },
    [context.scene]
  )

  /* ---------- Gửi tin lên AI ---------- */
  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || loadingRef.current || transitioningRef.current) return

      loadingRef.current = true
      setIsLoading(true)
      setError(null)
      window.speechSynthesis?.cancel()
      setSpeaking(false)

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
            withScene: !!context.scene,
            sceneState: sceneRef.current,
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

        // Nói xong câu rồi mới chuyển cảnh (không chờ ở đây để người dùng vẫn ngắt lời được)
        const sceneChange = data.scene as SceneChange | undefined
        void (async () => {
          await speak(data.response)
          if (sceneChange) await applyScene(sceneChange)
        })()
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
    [context.id, context.scene, speak, applyScene]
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

  // Đọc lời chào khi bắt đầu gọi
  useEffect(() => {
    if (context.first_message) void speak(context.first_message)
    return () => {
      window.speechSynthesis?.cancel()
      abortRef.current?.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleListening = () => {
    const rec = recognitionRef.current
    if (!rec || isLoading || transitioning) return
    unlockSpeech()

    if (isListening) {
      rec.stop()
      return
    }
    // Ngắt giọng AI trước khi nghe để micro không thu lại tiếng loa
    window.speechSynthesis?.cancel()
    setSpeaking(false)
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
  const status = transitioning
    ? { text: 'Changing scene...', color: 'bg-sky-400' }
    : isListening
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
        {/* Khu vực cảnh: nền → lớp màu giờ → nhân vật → giao diện */}
        <div className="relative min-h-0 flex-1 overflow-hidden bg-gradient-to-b from-gray-950 via-cyber-dark to-gray-950">
          {bgImage && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url("${bgImage}")` }}
            />
          )}
          <div
            className="pointer-events-none absolute inset-0 transition-colors duration-1000"
            style={{ backgroundColor: atmosphere.tint }}
          />

          <div className="absolute inset-0">
            <Canvas
              key={useVrm ? 'vrm' : 'placeholder'}
              dpr={[1, 2]}
              gl={{ alpha: true, antialias: true }}
              style={{ background: 'transparent' }}
              camera={
                useVrm
                  ? { position: [0, camY, camDist], fov: 30 }
                  : { position: [0, 0, 4.2], fov: 40 }
              }
              onCreated={({ camera }) => camera.lookAt(0, useVrm ? camY - 0.05 : 0, 0)}
            >
              {/* Độ sáng thay đổi theo giờ. Nếu nhân vật quá tối/sáng, chỉnh hai con số 0.8 và 2.0 */}
              <ambientLight intensity={0.8 * atmosphere.light} />
              <directionalLight
                position={[1, 2, 3]}
                intensity={2.0 * atmosphere.light}
                color={atmosphere.light < 0.7 ? '#a9b8ff' : '#ffffff'}
              />
              {useVrm && context.avatar ? (
                <VRMAvatar
                  url={context.avatar.model}
                  speakingRef={speakingRef}
                  onProgress={setAvatarProgress}
                  onLoaded={() => setAvatarStatus('ready')}
                  onError={(e) => {
                    console.error('Không nạp được VRM:', e)
                    setAvatarStatus('error')
                  }}
                />
              ) : (
                <PlaceholderAvatar speakingRef={speakingRef} />
              )}
            </Canvas>
          </div>

          {/* Giờ hiện tại trong cảnh */}
          {context.scene && (
            <div className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/50 px-3 py-1 text-xs text-white backdrop-blur-md">
              {atmosphere.light < 0.7 ? '🌙' : '☀️'} {formatTime(scene.time)}
            </div>
          )}

          {avatarStatus === 'loading' && (
            <div className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-xl bg-black/60 px-4 py-2 text-sm text-gray-200 backdrop-blur-md">
              Đang tải nhân vật... {avatarProgress > 0 ? `${Math.round(avatarProgress * 100)}%` : ''}
            </div>
          )}
          {avatarStatus === 'error' && (
            <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-xl bg-red-950/80 px-3 py-1.5 text-xs text-red-300">
              Không tải được file VRM, đang dùng nhân vật tạm.
            </div>
          )}

          {/* Trạng thái + phụ đề */}
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-3 sm:p-4">
            <div className="flex items-center gap-2 whitespace-nowrap rounded-full border border-gray-800 bg-black/60 px-4 py-1 text-xs text-gray-300 backdrop-blur-md">
              <span className={`h-2 w-2 rounded-full ${status.color}`} />
              <span>{status.text}</span>
            </div>
            <div className="w-full max-w-xl rounded-2xl border border-gray-800 bg-gray-900/80 px-4 py-3 text-center backdrop-blur-md">
              <p className="mb-1 text-xs font-semibold uppercase text-gray-400">AI says</p>
              <p className="text-sm font-medium italic text-white">
                {lastAssistant?.content ?? 'Press the mic and say hello!'}
              </p>
            </div>
          </div>

          {/* Lớp tối dần khi chuyển cảnh + chữ chuyển cảnh */}
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-black transition-opacity duration-700 ${
              fade ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {caption && (
              <p className="px-6 text-center text-2xl font-semibold tracking-wide text-white sm:text-3xl">
                {caption}
              </p>
            )}
          </div>
        </div>

        {/* Bảng điều khiển */}
        <div className="pb-safe flex max-h-[45%] w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-gray-800 bg-gray-950 p-4 md:max-h-none md:w-80 md:border-l md:border-t-0">
          {supported === false ? (
            <div className="space-y-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-xs text-yellow-300">
              <p>
                Trình duyệt này không hỗ trợ nhận giọng nói. Hãy dùng Chrome hoặc Edge, hoặc gõ tin nhắn bên dưới
                (AI vẫn sẽ nói lại bằng giọng).
              </p>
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
                  disabled={isLoading || transitioning}
                  placeholder="Type in English..."
                  className="min-w-0 flex-1 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-base text-gray-100 focus:border-brand-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoading || transitioning || !textInput.trim()}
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
              disabled={isLoading || transitioning || supported === null}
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

          {/* Chỉ hiện khi chạy npm run dev: thử hiệu ứng ngày/đêm không cần chờ AI */}
          {IS_DEV && context.scene && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() =>
                applyScene({
                  time: addMinutes(sceneRef.current.time, 180),
                  caption: `${formatTime(addMinutes(sceneRef.current.time, 180))} - Later that day`,
                })
              }
              className="rounded-xl border border-dashed border-sky-500/40 px-3 py-2 text-xs text-sky-300 hover:bg-sky-500/10 disabled:opacity-50"
            >
              ⏩ Test: tua +3 giờ (chỉ hiện ở dev)
            </button>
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