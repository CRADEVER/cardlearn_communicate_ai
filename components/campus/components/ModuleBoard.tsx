import { useState, useRef, useCallback } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { VIEW_DISTANCE } from '../lib/layout'
import { sharedEnv } from '../lib/env'

const FRAME_W = 3.5
const FRAME_H = 2.5
const BORDER = 0.15
const PLAQUE_W = 3.8
const PAD = 0.2

const INK = '#18181B'
const HOT = '#FF477E'
const LEMON = '#FFD60A'
const SOFT = '#FEF9C3'

interface ModuleBoardProps {
  id: string
  title: string
  subtitle: string
  description: string
  slot: { position: [number, number, number]; rotationY: number }
  selected: boolean
  onSelect: () => void
  index: number
  onLayout?: (index: number, layout: { w: number; h: number; cy: number }) => void
}

const ModuleBoard = ({ id, title, subtitle, description, slot, selected, onSelect, index, onLayout }: ModuleBoardProps) => {
  const [hovered, setHovered] = useState(false)
  const rimRef = useRef<THREE.Mesh>(null)

  const cy = 2.5 + FRAME_H / 2

  // Report layout for camera framing
  useCallback(() => {
    onLayout?.(index, { w: FRAME_W + BORDER, h: FRAME_H + BORDER, cy })
  }, [index, onLayout])

  // Night rim glow
  useFrame(() => {
    const m = rimRef.current
    if (!m) return
    const o = sharedEnv.night * 0.55
    m.visible = o > 0.01
    if (m.visible) {
      const material = m.material as THREE.MeshBasicMaterial
      material.opacity = o
    }
  })

  const frameColor = selected ? HOT : hovered ? LEMON : INK
  const accent = (parseInt(id) % 2 === 0) ? LEMON : HOT

  const handlers = {
    onClick: (e: any) => {
      e.stopPropagation()
      if (e.delta > 6) return
      onSelect()
    },
    onPointerOver: (e: any) => {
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
      {/* Night rim glow */}
      <mesh ref={rimRef} position={[0, cy, -0.06]} visible={false}>
        <planeGeometry args={[(FRAME_W + BORDER + 0.3) / 0.625, (FRAME_H + BORDER + 0.3) / 0.625]} />
        <meshBasicMaterial
          color="#ffb060"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          fog={false}
        />
      </mesh>

      {/* Accent outline */}
      <mesh position={[0, cy, -0.03]}>
        <boxGeometry args={[FRAME_W + BORDER + 0.2, FRAME_H + BORDER + 0.2, 0.06]} />
        <meshBasicMaterial color={selected ? '#ffffff' : accent} toneMapped={false} />
      </mesh>

      {/* Main frame */}
      <mesh position={[0, cy, 0]} castShadow receiveShadow {...handlers}>
        <boxGeometry args={[FRAME_W + BORDER, FRAME_H + BORDER, 0.12]} />
        <meshStandardMaterial
          color={frameColor}
          emissive={frameColor}
          emissiveIntensity={selected || hovered ? 0.8 : 0.6}
          metalness={0.1}
          roughness={0.8}
        />
      </mesh>

      {/* Content panel */}
      <mesh position={[0, cy, 0.07]}>
        <planeGeometry args={[FRAME_W, FRAME_H]} />
        <meshBasicMaterial color={SOFT} toneMapped={false} />
      </mesh>

      {/* Title text */}
      <Text
        position={[0, cy + 0.7, 0.1]}
        fontSize={0.28}
        fontWeight="bold"
        color={INK}
        anchorX="center"
        anchorY="middle"
        maxWidth={FRAME_W - 0.4}
        textAlign="center"
      >
        {title}
      </Text>

      {/* Subtitle */}
      <Text
        position={[0, cy + 0.2, 0.1]}
        fontSize={0.16}
        color={HOT}
        anchorX="center"
        anchorY="middle"
        maxWidth={FRAME_W - 0.4}
        textAlign="center"
      >
        {subtitle}
      </Text>

      {/* Description */}
      <Text
        position={[0, cy - 0.5, 0.1]}
        fontSize={0.12}
        color={INK}
        anchorX="center"
        anchorY="middle"
        maxWidth={FRAME_W - 0.6}
        textAlign="center"
        lineHeight={1.4}
      >
        {description}
      </Text>

      {/* Floor hotspot */}
      <group position={[0, 0.7, VIEW_DISTANCE]} rotation={[-Math.PI / 2, 0, 0]} {...handlers}>
        <mesh>
          <ringGeometry args={[0.42, 0.52, 32]} />
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh>
          <ringGeometry args={[0.3, 0.42, 32]} />
          <meshBasicMaterial color={hovered || selected ? LEMON : HOT} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.3, 32]} />
          <meshBasicMaterial color={LEMON} transparent opacity={0.3} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

export default ModuleBoard
