'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type TtsStatus = 'loading' | 'ready' | 'error'

type Pending = { resolve: () => void; workerDone: boolean; active: number }

const makeBuf = (n: number) => new Uint8Array(n)

// Bỏ ký tự markdown và emoji để giọng đọc không đọc nhầm
function sanitize(raw: string) {
  return raw
    .replace(/[*_`#>~|]/g, ' ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Giọng nói Kokoro chạy hoàn toàn trên trình duyệt (Web Worker).
 * - speak(): trả về Promise, xong khi đọc hết câu (hoặc khi bị stop()).
 * - getLevel(): âm lượng thật (0..1) để nhép miệng cho VRM.
 * - unlock(): gọi trong thao tác chạm/bấm đầu tiên để iOS/Safari cho phát tiếng.
 */
export function useKokoro() {
  const [status, setStatus] = useState<TtsStatus>('loading')
  const [progress, setProgress] = useState(0)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false) // đã gửi chữ cho Kokoro, chưa có âm thanh đầu tiên
  const [lastError, setLastError] = useState<string | null>(null)
  const [backend, setBackend] = useState<'webgpu' | 'wasm' | null>(null)

  const workerRef = useRef<Worker | null>(null)
  const statusRef = useRef<TtsStatus>('loading')
  const waitersRef = useRef<((ok: boolean) => void)[]>([])
  const pendingRef = useRef(new Map<number, Pending>())
  const idRef = useRef(0)
  const epochRef = useRef(0)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const levelBufRef = useRef<ReturnType<typeof makeBuf> | null>(null)
  const nextTimeRef = useRef(0)
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>())

  const setReady = useCallback((s: TtsStatus) => {
    statusRef.current = s
    setStatus(s)
    if (s !== 'loading') {
      waitersRef.current.forEach((w) => w(s === 'ready'))
      waitersRef.current = []
    }
  }, [])

  const whenReady = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        if (statusRef.current === 'ready') resolve(true)
        else if (statusRef.current === 'error') resolve(false)
        else waitersRef.current.push(resolve)
      }),
    []
  )

  const ensureAudio = useCallback(() => {
    if (!audioCtxRef.current) {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      const c: AudioContext = new AC()
      const analyser = c.createAnalyser()
      analyser.fftSize = 1024
      analyser.connect(c.destination)
      audioCtxRef.current = c
      analyserRef.current = analyser
      levelBufRef.current = makeBuf(analyser.fftSize)
      nextTimeRef.current = 0
    }
    return audioCtxRef.current
  }, [])

  const unlock = useCallback(() => {
    const c = ensureAudio()
    if (c.state === 'suspended') void c.resume()
  }, [ensureAudio])

  const finishIfDone = useCallback((id: number) => {
    const p = pendingRef.current.get(id)
    if (p && p.workerDone && p.active === 0) {
      pendingRef.current.delete(id)
      p.resolve()
    }
    if (pendingRef.current.size === 0) setIsSpeaking(false)
  }, [])

  const stop = useCallback(() => {
    epochRef.current++
    workerRef.current?.postMessage({ type: 'cancel', upTo: idRef.current })
    sourcesRef.current.forEach((s) => {
      s.onended = null
      try {
        s.stop()
      } catch {
        // đã dừng rồi thì bỏ qua
      }
    })
    sourcesRef.current.clear()
    nextTimeRef.current = 0
    pendingRef.current.forEach((p) => p.resolve())
    pendingRef.current.clear()
    setIsSpeaking(false)
    setIsGenerating(false)
  }, [])

  const speak = useCallback(
    async (raw: string, opts: { voice?: string; speed?: number } = {}): Promise<void> => {
      const text = sanitize(raw)
      if (!text) return

      const epoch = epochRef.current
      const ok = await whenReady()
      if (!ok || epoch !== epochRef.current) return // lỗi, hoặc đã bị stop() trong lúc chờ

      ensureAudio()
      setLastError(null)
      setIsGenerating(true)
      const id = ++idRef.current
      return new Promise<void>((resolve) => {
        pendingRef.current.set(id, { resolve, workerDone: false, active: 0 })
        workerRef.current?.postMessage({
          type: 'generate',
          id,
          text,
          voice: opts.voice ?? 'af_heart',
          speed: opts.speed ?? 1,
        })
      })
    },
    [whenReady, ensureAudio]
  )

  const getLevel = useCallback(() => {
    const analyser = analyserRef.current
    const buf = levelBufRef.current
    if (!analyser || !buf || sourcesRef.current.size === 0) return 0
    analyser.getByteTimeDomainData(buf)
    let sum = 0
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128
      sum += v * v
    }
    return Math.sqrt(sum / buf.length)
  }, [])

  useEffect(() => {
    setProgress(0)
    setReady('loading')

    let worker: Worker
    try {
      worker = new Worker(new URL('../workers/kokoro.worker.ts', import.meta.url), { type: 'module' })
    } catch (e) {
      console.error('Không tạo được worker Kokoro:', e)
      setReady('error')
      return
    }
    workerRef.current = worker

    worker.onmessage = (e: MessageEvent<any>) => {
      const m = e.data
      switch (m.type) {
        case 'progress':
          setProgress(m.value)
          break
        case 'ready':
          console.info('Kokoro chạy bằng:', m.backend) // "webgpu" = nhanh, "wasm" = CPU chậm hơn
          setBackend(m.backend)
          setReady('ready')
          break
        case 'chunk': {
          const p = pendingRef.current.get(m.id)
          const c = audioCtxRef.current
          const analyser = analyserRef.current
          if (!p || !c || !analyser) break
          setIsGenerating(false)
          if (c.state === 'suspended') void c.resume()

          const audio = m.audio as Float32Array
          const buffer = c.createBuffer(1, audio.length, m.sampleRate)
          buffer.getChannelData(0).set(audio)

          const src = c.createBufferSource()
          src.buffer = buffer
          src.connect(analyser)
          const startAt = Math.max(c.currentTime + 0.02, nextTimeRef.current)
          src.start(startAt)
          nextTimeRef.current = startAt + buffer.duration

          p.active++
          sourcesRef.current.add(src)
          setIsSpeaking(true)
          src.onended = () => {
            sourcesRef.current.delete(src)
            p.active--
            finishIfDone(m.id)
          }
          break
        }
        case 'done': {
          const p = pendingRef.current.get(m.id)
          setIsGenerating(false)
          if (p) {
            p.workerDone = true
            finishIfDone(m.id)
          }
          break
        }
        case 'error': {
          console.error('Kokoro lỗi:', m.message)
          setLastError(String(m.message))
          setIsGenerating(false)
          if (m.id === 0 || statusRef.current === 'loading') {
            setReady('error') // lỗi khi tải model
          } else {
            const p = pendingRef.current.get(m.id)
            if (p) {
              p.workerDone = true
              finishIfDone(m.id)
            }
          }
          break
        }
      }
    }
    worker.onerror = (e) => {
      console.error('Worker Kokoro gặp lỗi:', e)
      setReady('error')
    }
    worker.postMessage({ type: 'init' })

    return () => {
      worker.terminate()
      workerRef.current = null
      sourcesRef.current.forEach((s) => {
        s.onended = null
        try {
          s.stop()
        } catch {
          // bỏ qua
        }
      })
      sourcesRef.current.clear()
      pendingRef.current.forEach((p) => p.resolve())
      pendingRef.current.clear()
      waitersRef.current.forEach((w) => w(false))
      waitersRef.current = []
      void audioCtxRef.current?.close()
      audioCtxRef.current = null
      analyserRef.current = null
      levelBufRef.current = null
    }
  }, [setReady, finishIfDone])

  return { status, progress, backend, isSpeaking, isGenerating, lastError, speak, stop, unlock, getLevel }
}
