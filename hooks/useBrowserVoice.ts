'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { VoiceConfig } from '@/types/chat'

/**
 * Giọng đọc có sẵn của trình duyệt (SpeechSynthesis): không phải tải gì, nói ngay.
 *
 * Trình duyệt KHÔNG cho biết giọng nào là nam/nữ, nên đoán theo tên giọng.
 * Thứ tự chọn giọng:
 *   1. Tên trong voice.preferred (nếu máy có giọng đó)
 *   2. Giọng tiếng Anh đúng giới tính (ưu tiên Natural/Online > Google > còn lại)
 *      - nếu có nhiều giọng ngang nhau thì chọn ổn định theo `seed` (id tình huống),
 *        để các tình huống khác nhau có xu hướng ra giọng khác nhau
 *   3. Không có giọng đúng giới: dùng giọng tiếng Anh bất kỳ và chỉnh cao độ cho gần đúng
 */

const FEMALE_NAMES = new Set([
  'zira', 'aria', 'jenny', 'michelle', 'sonia', 'libby', 'maisie', 'sara', 'jane', 'nancy', 'ana',
  'emma', 'amber', 'ashley', 'samantha', 'karen', 'moira', 'tessa', 'victoria', 'allison', 'ava',
  'susan', 'fiona', 'serena', 'kate', 'catherine', 'linda', 'hazel', 'heera', 'siri', 'joanna',
  'kendra', 'kimberly', 'salli', 'ivy', 'amy', 'nicole', 'olivia', 'natasha', 'clara', 'mia',
])
const MALE_NAMES = new Set([
  'david', 'mark', 'guy', 'davis', 'jason', 'tony', 'ryan', 'christopher', 'eric', 'roger',
  'steffan', 'brian', 'andrew', 'alex', 'daniel', 'fred', 'tom', 'oliver', 'aaron', 'arthur',
  'rishi', 'lee', 'george', 'james', 'richard', 'ravi', 'matthew', 'joey', 'justin', 'russell',
  'gordon', 'thomas', 'liam', 'william', 'henry',
])

type Gender = 'female' | 'male'

// Giọng nổi tiếng mà tên không chứa tên người
const KNOWN_VOICES: Record<string, Gender> = {
  'google us english': 'female',
}

function guessGender(name: string): Gender | null {
  const lower = name.toLowerCase()
  for (const key of Object.keys(KNOWN_VOICES)) {
    if (lower.includes(key)) return KNOWN_VOICES[key]
  }
  const tokens = lower.split(/[^a-z]+/).filter(Boolean)
  if (tokens.includes('female')) return 'female' // kiểm tra "female" trước vì nó chứa chữ "male"
  if (tokens.includes('male')) return 'male'
  if (tokens.some((t) => FEMALE_NAMES.has(t))) return 'female'
  if (tokens.some((t) => MALE_NAMES.has(t))) return 'male'
  return null
}

function quality(v: SpeechSynthesisVoice) {
  let q = 0
  if (/natural|online/i.test(v.name)) q += 3 // giọng neural của Edge: hay nhất
  if (/google/i.test(v.name)) q += 1
  if (v.lang === 'en-US') q += 0.5
  return q
}

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

// Bỏ ký tự markdown và emoji để giọng đọc không đọc nhầm
function sanitize(raw: string) {
  return raw
    .replace(/[*_`#>~|]/g, ' ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickVoice(voices: SpeechSynthesisVoice[], cfg: VoiceConfig | undefined, seed: string) {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const pool = english.length ? english : voices

  // 1) Tên ưa thích
  for (const p of cfg?.preferred ?? []) {
    const v = pool.find((x) => x.name.toLowerCase().includes(p.toLowerCase()))
    if (v) return { voice: v, genderMatched: true }
  }

  // 2) Đúng giới tính
  const wanted = cfg?.gender
  const candidates = pool.filter((v) => !wanted || guessGender(v.name) === wanted)
  if (candidates.length) {
    const best = Math.max(...candidates.map(quality))
    const top = candidates.filter((v) => quality(v) === best)
    return { voice: top[hash(seed) % top.length], genderMatched: true }
  }

  // 3) Không có giọng đúng giới
  return { voice: pool[0] ?? null, genderMatched: !wanted }
}

export function useBrowserVoice(voiceCfg: VoiceConfig | undefined, seed: string) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [supported, setSupported] = useState<boolean | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const speakingRef = useRef(false)
  const lastBoundaryRef = useRef(0)
  const unlockedRef = useRef(false)

  // Danh sách giọng nạp bất đồng bộ (Chrome trả mảng rỗng lúc đầu)
  useEffect(() => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (!synth) {
      setSupported(false)
      return
    }
    setSupported(true)
    const load = () => setVoices(synth.getVoices())
    load()
    synth.addEventListener('voiceschanged', load)
    return () => {
      synth.removeEventListener('voiceschanged', load)
      synth.cancel()
    }
  }, [])

  const picked = useMemo(() => pickVoice(voices, voiceCfg, seed), [voices, voiceCfg, seed])

  // Cao độ: dùng giá trị trong config; nếu máy không có giọng đúng giới thì hạ/nâng cho gần đúng
  const pitch = useMemo(() => {
    let p = voiceCfg?.pitch ?? 1
    if (!picked.genderMatched) p *= voiceCfg?.gender === 'male' ? 0.8 : 1.15
    return clamp(p, 0.1, 2)
  }, [voiceCfg, picked.genderMatched])

  const setSpeaking = useCallback((v: boolean) => {
    speakingRef.current = v
    setIsSpeaking(v)
  }, [])

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [setSpeaking])

  const speak = useCallback(
    (raw: string, opts: { speed?: number } = {}): Promise<void> =>
      new Promise((resolve) => {
        const synth = window.speechSynthesis
        const text = sanitize(raw)
        if (!synth || !text) {
          resolve()
          return
        }

        synth.cancel()
        const u = new SpeechSynthesisUtterance(text)
        if (picked.voice) {
          u.voice = picked.voice
          u.lang = picked.voice.lang
        } else {
          u.lang = 'en-US'
        }
        u.rate = clamp((opts.speed ?? 1) * (voiceCfg?.rate ?? 1), 0.5, 2)
        u.pitch = pitch

        let done = false
        let timer: ReturnType<typeof setTimeout>
        const finish = () => {
          if (done) return
          done = true
          clearTimeout(timer)
          setSpeaking(false)
          resolve()
        }
        // Phòng trình duyệt không báo onend
        timer = setTimeout(finish, Math.max(4000, text.length * 120 + 3000))

        u.onstart = () => {
          lastBoundaryRef.current = performance.now()
          setSpeaking(true)
        }
        u.onboundary = () => {
          lastBoundaryRef.current = performance.now() // mỗi từ: nhấn miệng một nhịp
        }
        u.onend = finish
        u.onerror = finish
        synth.speak(u)
      }),
    [picked.voice, pitch, voiceCfg?.rate, setSpeaking]
  )

  // iOS/Safari chặn tiếng nếu lần đầu không phát ngay trong thao tác chạm
  const unlock = useCallback(() => {
    if (unlockedRef.current || !window.speechSynthesis) return
    unlockedRef.current = true
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
  }, [])

  // Giọng trình duyệt không cho lấy âm thanh thật, nên mô phỏng độ mở miệng:
  // nhịp đều khi đang nói, nhấn mạnh hơn ngay sau mỗi từ (nếu trình duyệt báo ranh giới từ)
  const getLevel = useCallback(() => {
    if (!speakingRef.current) return 0
    const now = performance.now()
    const wobble = Math.abs(Math.sin(now / 1000 * 11))
    const sinceWord = (now - lastBoundaryRef.current) / 1000
    const emphasis = clamp(1 - sinceWord * 3, 0.45, 1)
    return (0.03 + 0.1 * wobble) * emphasis * 1.1
  }, [])

  return {
    supported,
    isSpeaking,
    speak,
    stop,
    unlock,
    getLevel,
    voiceName: picked.voice?.name ?? null,
    genderMatched: picked.genderMatched,
    wantedGender: voiceCfg?.gender ?? null,
  }
}
