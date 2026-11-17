import { useCallback, useEffect, useRef } from 'react'

// Tiếng bước chân nhẹ, tổng hợp bằng WebAudio (không cần file âm thanh).
// Trả về onStep(ratio, foot) để truyền cho <Controls>. AudioContext chỉ tạo ở bước chân
// đầu tiên, tức là sau một thao tác phím, nên trình duyệt không chặn.
export function useFootsteps(enabled = true) {
  const ctxRef = useRef(null)
  const bufRef = useRef(null)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  useEffect(
    () => () => {
      ctxRef.current?.close?.()
      ctxRef.current = null
      bufRef.current = null
    },
    []
  )

  return useCallback((ratio = 1, foot = 0) => {
    if (!enabledRef.current) return
    try {
      let ctx = ctxRef.current
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        ctx = ctxRef.current = new AC()
      }
      if (ctx.state === 'suspended') void ctx.resume()

      if (!bufRef.current) {
        const len = Math.floor(ctx.sampleRate * 0.07)
        const buf = ctx.createBuffer(1, len, ctx.sampleRate)
        const d = buf.getChannelData(0)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
        bufRef.current = buf
      }

      const src = ctx.createBufferSource()
      src.buffer = bufRef.current
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 450 + foot * 120
      const gain = ctx.createGain()
      gain.gain.value = 0.04 + 0.05 * Math.min(1, ratio)
      src.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      src.start()
    } catch {
      /* âm thanh không khả dụng: bỏ qua, không ảnh hưởng gì */
    }
  }, [])
}
