import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { VIEW_DISTANCE } from '../../lib/layout'

const W = 4.2
const H = 2.5
const CY = 2.9
const FRAME = 0.12
const NAVY = '#0E1A36'
const PANEL = '#F8FAFC'
const INK = '#0F172A'
const MUTED = '#475569'
const LX = -W / 2 + 0.45 // lề trái của chữ

// Một bảng trạm: panel không đổ bóng (chữ luôn nét), cột đỡ, và vòng sáng trên sàn để bấm đi tới.
export default function StationBoard({ station, slot, index, selected, onSelect, onLayout }) {
  const [hovered, setHovered] = useState(false)
  const ringRef = useRef()

  // báo kích thước bảng cho Controls để căn khung khi bay tới
  useEffect(() => {
    onLayout?.(index, { w: W + FRAME * 2, h: H + FRAME * 2, cy: CY })
  }, [index, onLayout])

  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    []
  )

  useFrame(({ clock }) => {
    if (ringRef.current) ringRef.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.2 + index) * 0.05)
  })

  const active = selected || hovered
  const handlers = {
    onClick: e => {
      e.stopPropagation()
      if (e.delta > 6) return // kéo chuột, không phải bấm
      onSelect(index)
    },
    onPointerOver: e => {
      e.stopPropagation()
      setHovered(true)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      setHovered(false)
      document.body.style.cursor = ''
    },
  }

  return (
    <group position={slot.position} rotation={[0, slot.rotationY, 0]}>
      {/* cột và đế */}
      <mesh position={[0, (CY - H / 2 - FRAME) / 2, -0.05]}>
        <cylinderGeometry args={[0.06, 0.06, CY - H / 2 - FRAME, 12]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.03, -0.05]}>
        <cylinderGeometry args={[0.5, 0.55, 0.06, 24]} />
        <meshStandardMaterial color={NAVY} roughness={0.5} />
      </mesh>

      {/* khung */}
      <mesh position={[0, CY, 0]} {...handlers}>
        <boxGeometry args={[W + FRAME * 2, H + FRAME * 2, 0.1]} />
        <meshStandardMaterial
          color={active ? station.accent : NAVY}
          emissive={active ? station.accent : NAVY}
          emissiveIntensity={0.45}
          roughness={0.5}
        />
      </mesh>

      {/* mặt bảng */}
      <group position={[0, CY, 0.06]}>
        <mesh>
          <planeGeometry args={[W, H]} />
          <meshBasicMaterial color={PANEL} toneMapped={false} />
        </mesh>
        <mesh position={[-W / 2 + 0.07, 0, 0.005]}>
          <planeGeometry args={[0.14, H]} />
          <meshBasicMaterial color={station.accent} toneMapped={false} />
        </mesh>

        <Text position={[LX, H / 2 - 0.25, 0.01]} fontSize={0.17} color={MUTED} anchorX="left" anchorY="top" letterSpacing={0.12}>
          {station.code}
        </Text>
        <Text
          position={[LX, H / 2 - 0.62, 0.01]}
          fontSize={0.34}
          color={INK}
          fontWeight="bold"
          anchorX="left"
          anchorY="top"
          maxWidth={W - 0.8}
        >
          {station.title}
        </Text>
        <Text position={[LX, H / 2 - 1.08, 0.01]} fontSize={0.16} color={NAVY} anchorX="left" anchorY="top" maxWidth={W - 0.8}>
          {station.tagline}
        </Text>
        <Text
          position={[LX, H / 2 - 1.4, 0.01]}
          fontSize={0.135}
          lineHeight={1.35}
          color={MUTED}
          anchorX="left"
          anchorY="top"
          maxWidth={W - 0.9}
        >
          {station.blurb}
        </Text>

        <mesh position={[LX + 0.7, -H / 2 + 0.3, 0.01]}>
          <planeGeometry args={[1.4, 0.32]} />
          <meshBasicMaterial color={NAVY} toneMapped={false} />
        </mesh>
        <Text position={[LX + 0.7, -H / 2 + 0.3, 0.02]} fontSize={0.14} color="#ffffff" anchorX="center" anchorY="middle">
          {station.duration}
        </Text>
        <Text
          position={[W / 2 - 0.3, -H / 2 + 0.3, 0.01]}
          fontSize={0.14}
          color={active ? INK : MUTED}
          anchorX="right"
          anchorY="middle"
        >
          {selected ? 'Click to enter ›' : 'Click to approach ›'}
        </Text>
      </group>

      {/* vòng sáng trên sàn: bấm để đi tới bảng */}
      <group position={[0, 0.03, VIEW_DISTANCE]} rotation={[-Math.PI / 2, 0, 0]} {...handlers}>
        <group ref={ringRef}>
          <mesh>
            <ringGeometry args={[0.38, 0.5, 40]} />
            <meshBasicMaterial color={active ? station.accent : NAVY} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.38, 40]} />
            <meshBasicMaterial color={station.accent} transparent opacity={0.25} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
