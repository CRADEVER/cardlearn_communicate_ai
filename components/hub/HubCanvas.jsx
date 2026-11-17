import { Suspense, memo, useCallback, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import CampusWorld from './CampusWorld'
import StationBoard from './StationBoard'
import Avatar from './Avatar'
import Controls from './Controls'
import { stationSlot } from '../../lib/hubLayout'

// "Overview": về tâm quảng trường, nhìn về phía -z
const OVERVIEW = { position: [0, 0, 0], rotationY: 0, distance: 0 }

function Scene({ stations, focus, onBoardClick, view, avatar, playerRef, onStep, getReservedBottom, enabled }) {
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
      <CampusWorld />
      {stations.map((s, i) => (
        <StationBoard
          key={s.id}
          station={s}
          slot={slots[i]}
          index={i}
          selected={i === selected}
          onSelect={onBoardClick}
          onLayout={reportLayout}
        />
      ))}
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
