'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Giọng nói vào: Web Speech API (SpeechRecognition), giữ nguyên cách nhận giọng
 * của bản VideoCall cũ. Khác biệt có chủ ý:
 *  - continuous = true: không tự ngắt khi thí sinh ngừng suy nghĩ giữa câu. Ngắt giữa câu
 *    sẽ cắt cụt câu trả lời và làm sai điểm Fluency. Thí sinh bấm nút để dừng và gửi.
 *  - kèm confidence trung bình của ASR và thời gian nói, để giám khảo AI có thêm bằng chứng
 *    về phát âm và tốc độ nói.
 */

export interface SpeechResult {
  text: string
  confidence: number | null // 0..1, null nếu trình duyệt không cung cấp
  durationSec: number
}

interface Options {
  lang?: string
  onResult: (result: SpeechResult) => void
}

export function useSpeechRecognition({ lang = 'en-US', onResult }: Options) {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [isListening, setIsListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const recRef = useRef<any>(null)
  const onResultRef = useRef(onResult)
  onResultRef.current = onResult // luôn trỏ tới callback mới nhất

  const finalRef = useRef('')
  const confRef = useRef<number[]>([])
  const startedAtRef = useRef(0)
  const speechStartRef = useRef<number | null>(null)
  const stopAtRef = useRef<number | null>(null)
  const discardRef = useRef(false)

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setSupported(false)
      return
    }
    setSupported(true)

    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = lang

    rec.onstart = () => {
      startedAtRef.current = performance.now()
    }
    rec.onspeechstart = () => {
      if (speechStartRef.current === null) speechStartRef.current = performance.now()
    }
    rec.onresult = (event: any) => {
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i]
        if (r.isFinal) {
          const t = String(r[0].transcript ?? '').trim()
          if (t) finalRef.current += (finalRef.current ? ' ' : '') + t
          if (typeof r[0].confidence === 'number' && r[0].confidence > 0) {
            confRef.current.push(r[0].confidence)
          }
        } else {
          interimText += r[0].transcript
        }
      }
      setInterim(interimText)
    }
    rec.onerror = (event: any) => {
      setIsListening(false)
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone access is blocked. Allow the microphone in your browser settings.')
      } else if (event.error === 'no-speech') {
        setError('No speech detected. Check your microphone and try again.')
      } else if (event.error !== 'aborted') {
        setError('The microphone reported an error. Please try again.')
      }
    }
    rec.onend = () => {
      setIsListening(false)
      setInterim('')

      const text = finalRef.current.trim()
      if (!discardRef.current && text) {
        const end = stopAtRef.current ?? performance.now()
        const start = speechStartRef.current ?? startedAtRef.current
        const confs = confRef.current
        onResultRef.current({
          text,
          confidence: confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : null,
          durationSec: Math.max(0, (end - start) / 1000),
        })
      }
      finalRef.current = ''
      confRef.current = []
    }

    recRef.current = rec

    return () => {
      rec.onstart = null
      rec.onspeechstart = null
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      rec.abort()
    }
  }, [lang])

  // Đồng hồ bấm giờ khi đang ghi
  useEffect(() => {
    if (!isListening) return
    setElapsed(0)
    const t0 = Date.now()
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 250)
    return () => clearInterval(id)
  }, [isListening])

  const start = useCallback(() => {
    const rec = recRef.current
    if (!rec || isListening) return
    finalRef.current = ''
    confRef.current = []
    speechStartRef.current = null
    stopAtRef.current = null
    discardRef.current = false
    setError(null)
    try {
      rec.start()
      setIsListening(true)
    } catch {
      // start() ném lỗi nếu micro đang chạy, bỏ qua
    }
  }, [isListening])

  // Dừng và gửi những gì đã nghe được
  const stop = useCallback(() => {
    stopAtRef.current = performance.now()
    recRef.current?.stop()
  }, [])

  // Dừng và bỏ, không gửi
  const cancel = useCallback(() => {
    discardRef.current = true
    recRef.current?.abort()
  }, [])

  return {
    supported,
    isListening,
    interim,
    elapsed,
    error,
    clearError: () => setError(null),
    start,
    stop,
    cancel,
  }
}
