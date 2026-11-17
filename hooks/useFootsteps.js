import { useCallback, useEffect, useRef, useState } from 'react'

// Procedural footsteps on a "tech plaza" floor, synthesized with the Web Audio API
// (no audio files). Each step layers a low thump, a filtered noise tap and a faint
// high tick, with random pitch/volume variation and left/right panning.
//
// Safety for the IELTS Speaking Lab: when `enabled` is false (Lab open) the master gain
// goes to 0 and the AudioContext is suspended, so nothing from the hub can leak into the
// microphone or compete with speech synthesis. The context is closed on unmount.
//
// Returns { onStep, muted, toggleMute, playChime }. Pass onStep to <Controls>.

const MUTE_KEY = 'cradlearn.sfx.muted.v1'
const MASTER = 0.9

export function useFootsteps({ enabled = true } = {}) {
  const ctxRef = useRef(null)
  const masterRef = useRef(null)
  const noiseRef = useRef(null)
  const enabledRef = useRef(enabled)
  const mutedRef = useRef(false)
  const [muted, setMuted] = useState(false)

  enabledRef.current = enabled
  mutedRef.current = muted

  // read the saved mute choice after mount (avoids a hydration mismatch)
  useEffect(() => {
    try {
      if (localStorage.getItem(MUTE_KEY) === '1') setMuted(true)
    } catch {
      /* storage unavailable: default to sound on */
    }
  }, [])

  const ensure = useCallback(() => {
    if (ctxRef.current) return ctxRef.current
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!AC) return null
    const ctx = new AC()
    const master = ctx.createGain()
    master.gain.value = enabledRef.current && !mutedRef.current ? MASTER : 0
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp)
    comp.connect(ctx.destination)

    const len = Math.floor(ctx.sampleRate * 0.12)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

    ctxRef.current = ctx
    masterRef.current = master
    noiseRef.current = buf
    return ctx
  }, [])

  // mute / Lab open => silence; Lab open also suspends the context entirely
  useEffect(() => {
    const ctx = ctxRef.current
    const g = masterRef.current
    if (!ctx || !g) return
    g.gain.setTargetAtTime(enabled && !muted ? MASTER : 0, ctx.currentTime, 0.03)
    if (!enabled && ctx.state === 'running') ctx.suspend().catch(() => {})
  }, [enabled, muted])

  useEffect(
    () => () => {
      ctxRef.current?.close?.()
      ctxRef.current = null
      masterRef.current = null
      noiseRef.current = null
    },
    []
  )

  // one-shot envelope helper: fast attack, exponential decay
  const env = (gainNode, t, peak, dur) => {
    gainNode.gain.setValueAtTime(0.0001, t)
    gainNode.gain.exponentialRampToValueAtTime(peak, t + 0.004)
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  }

  const onStep = useCallback(
    (ratio = 1, foot = 0) => {
      if (!enabledRef.current || mutedRef.current) return
      try {
        const ctx = ensure()
        if (!ctx) return
        if (ctx.state === 'suspended') ctx.resume().catch(() => {})
        const master = masterRef.current
        const t = ctx.currentTime
        const vol = (0.55 + 0.45 * Math.min(1, ratio)) * (0.85 + Math.random() * 0.3)
        const jit = 0.92 + Math.random() * 0.16

        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
        let out = master
        if (pan) {
          pan.pan.value = foot ? 0.18 : -0.18
          pan.connect(master)
          out = pan
        }

        // 1) body: sine thump dropping in pitch
        const osc = ctx.createOscillator()
        const og = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(150 * jit, t)
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.11)
        env(og, t, 0.22 * vol, 0.13)
        osc.connect(og)
        og.connect(out)
        osc.start(t)
        osc.stop(t + 0.16)

        // 2) contact: band-passed noise tap
        const src = ctx.createBufferSource()
        src.buffer = noiseRef.current
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = (1700 + foot * 300) * jit
        bp.Q.value = 0.9
        const ng = ctx.createGain()
        env(ng, t, 0.16 * vol, 0.06)
        src.connect(bp)
        bp.connect(ng)
        ng.connect(out)
        src.start(t)
        src.stop(t + 0.08)

        // 3) faint holo-floor tick
        const tick = ctx.createOscillator()
        const tg = ctx.createGain()
        tick.type = 'triangle'
        tick.frequency.setValueAtTime(1500 * jit, t)
        tick.frequency.exponentialRampToValueAtTime(900, t + 0.03)
        env(tg, t, 0.025 * vol, 0.035)
        tick.connect(tg)
        tg.connect(out)
        tick.start(t)
        tick.stop(t + 0.05)

        osc.onended = () => pan?.disconnect()
      } catch {
        /* audio unavailable: ignore, nothing else depends on it */
      }
    },
    [ensure]
  )

  // soft two-note chime when the avatar arrives at a station
  const playChime = useCallback(() => {
    if (!enabledRef.current || mutedRef.current) return
    try {
      const ctx = ensure()
      if (!ctx) return
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const t = ctx.currentTime
      ;[
        [880, 0],
        [1320, 0.07],
      ].forEach(([f, dt]) => {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = f
        env(g, t + dt, 0.05, 0.35)
        o.connect(g)
        g.connect(masterRef.current)
        o.start(t + dt)
        o.stop(t + dt + 0.4)
      })
    } catch {
      /* ignore */
    }
  }, [ensure])

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    try {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0')
    } catch {
      /* ignore */
    }
    if (!next) {
      // the click is a user gesture: create/resume the context now so later steps are audible
      const ctx = ensure()
      if (ctx?.state === 'suspended' && enabledRef.current) ctx.resume().catch(() => {})
      const g = masterRef.current
      if (ctx && g && enabledRef.current) g.gain.setTargetAtTime(MASTER, ctx.currentTime, 0.03)
      playChime()
    }
  }, [ensure, playChime])

  return { onStep, muted, toggleMute, playChime }
}
