import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import { mulberry } from '../../lib/layout'
import { HUB_RADIUS } from '../../lib/hubLayout'

const SKY = '#EAF0FA'

// Khuôn viên học viện số: nền sáng, lưới mảnh, vài toà nhà xa. Không cỏ, không bóng đổ,
// chỉ vài chục draw call nên máy yếu và điện thoại vẫn mượt.
export default function CampusWorld() {
  const towers = useMemo(() => {
    const r = mulberry(11)
    return Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + r() * 0.2
      const d = 70 + r() * 25
      return { x: Math.sin(a) * d, z: Math.cos(a) * d, w: 4 + r() * 5, h: 12 + r() * 30 }
    })
  }, [])

  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 35, 130]} />
      <hemisphereLight args={['#ffffff', '#9fb2d6', 1.1]} />
      <directionalLight position={[10, 20, 8]} intensity={1.0} />

      {/* nền ngoài và quảng trường tròn */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#CBD5E1" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[HUB_RADIUS + 8, 96]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.9} />
      </mesh>
      <gridHelper args={[(HUB_RADIUS + 8) * 2, 40, '#94A3B8', '#CBD5E1']} position-y={0.012} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[HUB_RADIUS - 0.08, HUB_RADIUS + 0.08, 128]} />
        <meshBasicMaterial color="#1E3366" transparent opacity={0.35} />
      </mesh>

      <Text rotation-x={-Math.PI / 2} position={[0, 0.03, -4]} fontSize={0.55} color="#1E3366" letterSpacing={0.15}>
        CRADLEARN CAMPUS
      </Text>

      {towers.map((t, i) => (
        <mesh key={i} position={[t.x, t.h / 2, t.z]}>
          <boxGeometry args={[t.w, t.h, t.w]} />
          <meshStandardMaterial color="#C7D2E8" roughness={0.6} />
        </mesh>
      ))}
    </>
  )
}
