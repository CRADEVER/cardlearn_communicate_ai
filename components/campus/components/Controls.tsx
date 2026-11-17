import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { VIEW_DISTANCE } from '../lib/layout'

const SPEED = 5
const ACCEL = 7
const DECEL = 9
const EYE_HEIGHT = 2
const STEP_LEN = 2.1
const BOB = 0.075
const LOOK_SPEED = 0.004
const FILL = 0.94

const TP_DIST = 4.6
const TP_HEAD = 1.35
const TP_MIN_Y = 0.4
const TP_PITCH = -0.2
const TURN_SPEED = 12

const KEY_MAP: Record<string, string> = {
  KeyW: 'f',
  ArrowUp: 'f',
  KeyS: 'b',
  ArrowDown: 'b',
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyD: 'r',
  ArrowRight: 'r',
}

const dest = new THREE.Vector3()
const clamp = THREE.MathUtils.clamp
const lerp = THREE.MathUtils.lerp
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

interface Target {
  position: [number, number, number]
  rotationY: number
  distance?: number
  getFrame?: () => { w: number; h: number; cy: number } | undefined
}

function computeFraming(t: Target, camera: THREE.Camera, reservedBottom: number) {
  const frame = t.getFrame?.()
  if (!frame) return { dist: t.distance ?? VIEW_DISTANCE, yaw: t.rotationY, pitch: 0 }

  const W = window.innerWidth
  const H = window.innerHeight
  const f = H / 2 / Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2)
  const x0 = 16
  const x1 = W - 16
  const y0 = 16
  const y1 = Math.max(H - reservedBottom - 12, 160)

  const fw = frame.w + 0.4
  const fh = frame.h + 0.4
  const slant = Math.max((f * fw) / ((x1 - x0) * FILL), (f * fh) / ((y1 - y0) * FILL))
  const dz = frame.cy - EYE_HEIGHT
  const dist = clamp(Math.sqrt(Math.max(slant * slant - dz * dz, 2.25)), 2.2, VIEW_DISTANCE * 1.8)

  const dx = (x0 + x1) / 2 - W / 2
  const dy = H / 2 - (y0 + y1) / 2
  const alpha = Math.atan2(dz, dist)
  return {
    dist,
    yaw: t.rotationY + Math.atan(dx / f),
    pitch: clamp(alpha - Math.atan(dy / f), -1.2, 1.2),
  }
}

interface PlayerState {
  x: number
  z: number
  facing: number
  speed: number
  phase: number
  visible: boolean
  tp: number
}

interface ControlsProps {
  target: Target | null
  focusKey: any
  view: 'first' | 'third'
  playerRef: React.MutableRefObject<PlayerState>
  onStep?: (ratio: number, foot: number) => void
  getReservedBottom?: () => number
}

const Controls = ({ target, focusKey, view, playerRef, onStep, getReservedBottom }: ControlsProps) => {
  const { camera, gl } = useThree()
  const yaw = useRef(0)
  const pitch = useRef(0)
  const keys = useRef<Record<string, boolean>>({})
  const flying = useRef(false)
  const inspecting = useRef(false)
  const targetRef = useRef<Target | null>(null)
  const framing = useRef<ReturnType<typeof computeFraming> | null>(null)
  const vel = useRef(new THREE.Vector2())
  const phase = useRef(0)
  const bobAmp = useRef(0)
  const stepIdx = useRef(0)
  const tp = useRef(0)
  const nudge = useRef(false)
  const viewRef = useRef(view)
  const onStepRef = useRef(onStep)

  useEffect(() => {
    onStepRef.current = onStep
  }, [onStep])

  useEffect(() => {
    viewRef.current = view
    if (view === 'third') {
      if (!flying.current) inspecting.current = false
      nudge.current = true
    } else {
      nudge.current = false
    }
  }, [view])

  useEffect(() => {
    camera.rotation.order = 'YXZ'
    camera.position.set(0, EYE_HEIGHT, 0)
  }, [camera])

  useEffect(() => {
    targetRef.current = target
    flying.current = Boolean(target)
    inspecting.current = Boolean(target)
    framing.current = null
    vel.current.set(0, 0)
  }, [target, focusKey])

  useEffect(() => {
    const el = gl.domElement
    el.style.touchAction = 'none'

    let last: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY }
    }
    const onMove = (e: PointerEvent) => {
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last = { x: e.clientX, y: e.clientY }
      if (dx || dy) {
        flying.current = false
        nudge.current = false
      }
      yaw.current += dx * LOOK_SPEED
      pitch.current = clamp(pitch.current + dy * LOOK_SPEED, -1.2, 1.2)
    }
    const onUp = () => {
      last = null
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const k = KEY_MAP[e.code]
      if (!k || e.target instanceof HTMLInputElement) return
      keys.current[k] = true
      flying.current = false
      inspecting.current = false
      e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const k = KEY_MAP[e.code]
      if (k) keys.current[k] = false
    }
    const onBlur = () => {
      keys.current = {}
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [gl])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = targetRef.current
    const P = playerRef.current
    let roll = 0

    if (flying.current && t) {
      if (!framing.current) framing.current = computeFraming(t, camera, getReservedBottom?.() ?? 0)
      const fr = framing.current

      const [x, , z] = t.position
      dest.set(x + Math.sin(t.rotationY) * fr.dist, EYE_HEIGHT, z + Math.cos(t.rotationY) * fr.dist)
      const k = 1 - Math.exp(-4 * dt)
      camera.position.lerp(dest, k)

      let d = fr.yaw - yaw.current
      d = wrap(d)
      yaw.current += d * k
      const dp = fr.pitch - pitch.current
      pitch.current += dp * k

      bobAmp.current = 0
      tp.current = 0
      P.x = camera.position.x
      P.z = camera.position.z
      P.speed = 0
      P.visible = false
      P.tp = 0

      if (camera.position.distanceTo(dest) < 0.02 && Math.abs(d) < 0.01 && Math.abs(dp) < 0.01) {
        flying.current = false
      }
      camera.rotation.set(pitch.current, yaw.current, 0)
      return
    }

    const f = (keys.current.f ? 1 : 0) - (keys.current.b ? 1 : 0)
    const r = (keys.current.r ? 1 : 0) - (keys.current.l ? 1 : 0)
    const hasInput = Boolean(f || r)

    let wx = 0
    let wz = 0
    if (hasInput) {
      const s = Math.sin(yaw.current)
      const c = Math.cos(yaw.current)
      wx = -s * f + c * r
      wz = -c * f - s * r
      const len = Math.hypot(wx, wz)
      wx /= len
      wz /= len
    }
    const k = 1 - Math.exp(-(hasInput ? ACCEL : DECEL) * dt)
    vel.current.x += (wx * SPEED - vel.current.x) * k
    vel.current.y += (wz * SPEED - vel.current.y) * k
    P.x += vel.current.x * dt
    P.z += vel.current.y * dt

    const speed = vel.current.length()
    const ratio = Math.min(speed / SPEED, 1)
    bobAmp.current += (ratio - bobAmp.current) * (1 - Math.exp(-8 * dt))
    phase.current += (speed * dt * Math.PI) / STEP_LEN
    const bob = (Math.abs(Math.sin(phase.current)) - 0.64) * BOB * bobAmp.current

    if (speed > 0.5) {
      const want = Math.atan2(vel.current.x, vel.current.y)
      P.facing = wrap(P.facing + wrap(want - P.facing) * (1 - Math.exp(-TURN_SPEED * dt)))
    }
    P.speed = speed
    P.phase = phase.current

    const wantTp = viewRef.current === 'third' && !inspecting.current
    tp.current += ((wantTp ? 1 : 0) - tp.current) * (1 - Math.exp(-6 * dt))
    const e = tp.current
    const s = e * e * (3 - 2 * e)

    if (nudge.current) {
      const dpn = TP_PITCH - pitch.current
      if (dpn < -0.01) pitch.current += dpn * (1 - Math.exp(-5 * dt))
      else nudge.current = false
    }

    const fpY = EYE_HEIGHT + bob
    if (s > 0.001) {
      const cp = Math.cos(pitch.current)
      const fx = -Math.sin(yaw.current) * cp
      const fy = Math.sin(pitch.current)
      const fz = -Math.cos(yaw.current) * cp
      const ty = Math.max(TP_HEAD - fy * TP_DIST, TP_MIN_Y)
      camera.position.set(
        lerp(P.x, P.x - fx * TP_DIST, s),
        lerp(fpY, ty, s),
        lerp(P.z, P.z - fz * TP_DIST, s)
      )
    } else {
      camera.position.set(P.x, fpY, P.z)
    }

    P.tp = s
    P.visible = wantTp && s > 0.35

    roll = Math.sin(phase.current) * 0.006 * bobAmp.current * (1 - s)

    const idx = Math.floor(phase.current / Math.PI)
    if (idx !== stepIdx.current) {
      stepIdx.current = idx
      if (speed > 0.8) onStepRef.current?.(ratio, idx % 2)
    }

    camera.rotation.set(pitch.current, yaw.current, roll)
  })

  return null
}

export default Controls
