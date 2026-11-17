import { Suspense, memo, useCallback, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import CampusWorld from './CampusWorld'
import StationBoard from './StationBoard'
import Avatar from './Avatar'
import Controls from './Controls'
import { stationSlot } from '../../lib/hubLayout'
import { VIEW_DISTANCE } from '../../lib/layout'

// "Overview": về tâm quảng trường, nhìn về phía -z
const OVERVIEW = { position: [0, 0, 0], rotationY: 0, distance: 0 }

const NEAR_ENTER = 3.2 // within this distance of a station's standing ring => "near"
const NEAR_EXIT = 4.4 // hysteresis so the prompt does not flicker at the edge

// Finds the station whose standing ring the player is closest to, at 10 Hz, and reports to
// React only when that changes (a few times per session, never per frame).
function ProximityTracker({ slots, playerRef, onNearChange }) {
  const cur = useRef(null)
  const acc = useRef(0)
  const rings = useMemo(
    () =>
      slots.map(s => ({
        x: s.position[0] + Math.sin(s.rotationY) * VIEW_DISTANCE,
        z: s.position[2] + Math.cos(s.rotationY) * VIEW_DISTANCE,
      })),
    [slots]
  )

  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.1) return
    acc.current = 0
    const P = playerRef.current
    if (!P) return

    const dist = i => Math.hypot(P.x - rings[i].x, P.z - rings[i].z)
    let best = null
    let bd = Infinity
    for (let i = 0; i < rings.length; i++) {
      const d = dist(i)
      if (d < bd) {
        bd = d
        best = i
      }
    }

    let next = cur.current
    if (next !== null && dist(next) > NEAR_EXIT) next = null
    if (next === null && best !== null && bd < NEAR_ENTER) next = best
    if (next !== cur.current) {
      cur.current = next
      onNearChange?.(next)
    }
  })
  return null
}

function Scene({ stations, focus, onBoardClick, view, avatar, playerRef, onStep, getReservedBottom, enabled, nearIndex, onNearChange }) {
  const slots = useMemo(() => stations.map((_, i) => stationSlot(i, stations.length)), [stations])

  // kích thước đo được của từng bảng (dùng ref: đổi giá trị không gây render lại)
  const layoutRef = useRef({})
  const reportLayout = useCallback((i, l) => {
    layoutRef.current[i] = l
  }, [])

  const selected = focus?.kind === 'station' ? focus.index : null

  // ổn định giữa các lần render, để render lại không làm camera bay lại từ đầu
  const target = useMemo(() => {
    if (focus?.kind === 'overview') return OVERVIEW
    if (selected !== null && slots[selected]) {
      return { ...slots[selected], getFrame: () => layoutRef.current[selected] }
    }
    return null
  }, [focus, selected, slots])

  return (
    <>
      <CampusWorld playerRef={playerRef} />
      {stations.map((s, i) => (
        <StationBoard
          key={s.id}
          station={s}
          slot={slots[i]}
          index={i}
          selected={i === selected}
          near={i === nearIndex}
          playerRef={playerRef}
          onSelect={onBoardClick}
          onLayout={reportLayout}
        />
      ))}
      <ProximityTracker slots={slots} playerRef={playerRef} onNearChange={onNearChange} />
      <Avatar avatar={avatar} playerRef={playerRef} />
      <Controls
        target={target}
        focusKey={focus}
        view={view}
        playerRef={playerRef}
        onStep={onStep}
        getReservedBottom={getReservedBottom}
        enabled={enabled}
      />
    </>
  )
}

// `active` = false => vòng lặp render dừng hẳn (đang ở Lab), GPU nghỉ nhưng cảnh vẫn giữ nguyên.
function HubCanvas({ active, ...sceneProps }) {
  return (
    <Canvas
      shadows
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.5]}
      camera={{ fov: 62, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <Scene {...sceneProps} />
      </Suspense>
    </Canvas>
  )
}

export default memo(HubCanvas)
