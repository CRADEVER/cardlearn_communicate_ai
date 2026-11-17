import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { VIEW_DISTANCE } from '../../lib/layout'
import { getGlowTexture, prefersReducedMotion, smoothstep } from './fx'

const W = 4.2
const H = 2.5
const CY = 2.9
const FRAME = 0.12
const BW = W + FRAME * 2 // outer size, reported to Controls for camera framing
const BH = H + FRAME * 2
const T = 0.035 // neon line thickness
const NAVY = '#0E1A36'
const INK = '#EAF4FF'
const MUTED = '#A8B7D4'
const TAG = '#9FD2FF'
const LX = -W / 2 + 0.45
const WHITE = new THREE.Color('#ffffff')
const MOTION = prefersReducedMotion() ? 0 : 1
const PROX_FAR = 8 // glow starts within this distance of the standing ring
const PROX_NEAR = 2.5 // fully lit within this distance

// [x, y, w, h] rectangles for the border, its halo and the corner brackets
const EDGES = [
  [0, BH / 2, BW, T],
  [0, -BH / 2, BW, T],
  [-BW / 2, 0, T, BH],
  [BW / 2, 0, T, BH],
]
const HALO = [
  [0, BH / 2, BW + 0.1, T * 6],
  [0, -BH / 2, BW + 0.1, T * 6],
  [-BW / 2, 0, T * 6, BH + 0.1],
  [BW / 2, 0, T * 6, BH + 0.1],
]
const CORNERS = []
for (const sx of [-1, 1]) {
  for (const sy of [-1, 1]) {
    CORNERS.push([sx * (BW / 2 - 0.25), sy * BH / 2, 0.5, T * 2.4])
    CORNERS.push([sx * BW / 2, sy * (BH / 2 - 0.25), T * 2.4, 0.5])
  }
}

const PANEL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
// Dark glass gradient, faint scanlines, a slow sweeping light bar and an edge glow
// that grows with proximity (uGlow).
const PANEL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGlow;
  uniform vec3 uAccent;
  varying vec2 vUv;
  void main() {
    vec3 col = mix(vec3(0.015, 0.035, 0.095), vec3(0.03, 0.08, 0.19), vUv.y);
    float scan = 0.5 + 0.5 * sin(vUv.y * 220.0 - uTime * 1.5);
    col += uAccent * scan * 0.025;
    float s = fract(uTime * 0.18);
    float d = (vUv.y - (1.0 - s)) * 14.0;
    col += uAccent * exp(-d * d) * 0.16;
    vec2 e = min(vUv, 1.0 - vUv);
    float edge = exp(-min(e.x * 2.2, e.y * 4.0) * 9.0);
    col += uAccent * edge * (0.12 + uGlow * 0.45);
    gl_FragColor = vec4(col, 0.8 + edge * 0.15);
    #include <colorspace_fragment>
  }
`

const Bar = ({ r: [x, y, w, h], z = 0, material }) => (
  <mesh position={[x, y, z]} material={material}>
    <planeGeometry args={[w, h]} />
  </mesh>
)

// Holographic station panel: neon frame, bloom-like halo, a projector beam from the floor,
// gentle floating, and a proximity highlight (scale-up + pulsing glow) as the avatar nears.
// `near` = this is the station the player can enter right now (press E).
export default function StationBoard({ station, slot, index, selected, near, playerRef, onSelect, onLayout }) {
  const floatRef = useRef()
  const ringRef = useRef()
  const hov = useRef(0)
  const prox = useRef(0)
  const sel = useRef(0)

  // standing ring position in world space (the same spot Controls flies the camera to)
  const ring = useMemo(
    () => ({
      x: slot.position[0] + Math.sin(slot.rotationY) * VIEW_DISTANCE,
      z: slot.position[2] + Math.cos(slot.rotationY) * VIEW_DISTANCE,
    }),
    [slot]
  )

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uGlow: { value: 0 }, uAccent: { value: new THREE.Color(station.accent) } }),
    [station.accent]
  )

  const mats = useMemo(() => {
    const c = new THREE.Color(station.accent)
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }
    return {
      c,
      border: new THREE.MeshBasicMaterial({ color: c.clone(), toneMapped: false }),
      corner: new THREE.MeshBasicMaterial({ color: c.clone().lerp(WHITE, 0.65), toneMapped: false }),
      halo: new THREE.MeshBasicMaterial({ color: c, opacity: 0.15, ...additive }),
      glow: new THREE.MeshBasicMaterial({ color: c, map: getGlowTexture(), opacity: 0.2, ...additive }),
      pad: new THREE.MeshBasicMaterial({ color: c, map: getGlowTexture(), opacity: 0.2, ...additive }),
      beam: new THREE.MeshBasicMaterial({ color: c, opacity: 0.07, side: THREE.DoubleSide, ...additive }),
      ring: new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.7, toneMapped: false }),
      chip: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.2, toneMapped: false }),
    }
  }, [station.accent])

  useEffect(
    () => () => {
      Object.values(mats).forEach(m => m.dispose?.())
    },
    [mats]
  )

  useEffect(() => {
    onLayout?.(index, { w: BW, h: BH, cy: CY })
  }, [index, onLayout])

  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    []
  )

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const P = playerRef.current
    const d = P ? Math.hypot(P.x - ring.x, P.z - ring.z) : 99

    prox.current += (smoothstep(PROX_FAR, PROX_NEAR, d) - prox.current) * (1 - Math.exp(-6 * dt))
    sel.current += ((selected ? 1 : 0) - sel.current) * (1 - Math.exp(-6 * dt))
    const e = Math.max(prox.current, sel.current * 0.8, hov.current * 0.7)
    const pulse = 0.5 + 0.5 * Math.sin(t * 5)

    const g = floatRef.current
    if (g) {
      g.position.y = CY + Math.sin(t * 1.1 + index * 1.7) * 0.05 * MOTION + e * 0.04
      g.scale.setScalar(1 + e * 0.06)
    }

    uniforms.uTime.value = t * MOTION
    uniforms.uGlow.value = e * (0.7 + 0.3 * pulse)
    mats.border.color.copy(mats.c).lerp(WHITE, e * 0.45)
    mats.halo.opacity = 0.15 + e * (0.25 + 0.15 * pulse)
    mats.glow.opacity = 0.2 + e * (0.3 + 0.2 * pulse)
    mats.pad.opacity = 0.2 + e * (0.45 + 0.2 * pulse)
    mats.beam.opacity = 0.07 + e * 0.08
    mats.ring.opacity = 0.7 + e * 0.3

    if (ringRef.current) ringRef.current.scale.setScalar(1 + Math.sin(t * 2.2 + index) * 0.05 * MOTION + e * 0.15)
  })

  const handlers = {
    onClick: ev => {
      ev.stopPropagation()
      if (ev.delta > 6) return // a drag, not a click
      onSelect(index)
    },
    onPointerOver: ev => {
      ev.stopPropagation()
      hov.current = 1
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      hov.current = 0
      document.body.style.cursor = ''
    },
  }

  const beamH = CY - H / 2 - FRAME
  const prompt = near ? 'Press E to enter ›' : selected ? 'Click to enter ›' : 'Click to approach ›'

  return (
    <group position={slot.position} rotation={[0, slot.rotationY, 0]}>
      {/* projector base, stem and beam */}
      <mesh position={[0, 0.03, -0.05]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.55, 0.06, 24]} />
        <meshStandardMaterial color={NAVY} roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.07, -0.05]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.42, 0.018, 8, 40]} />
        <primitive object={mats.border} attach="material" />
      </mesh>
      <mesh position={[0, beamH / 2, -0.05]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, beamH, 12]} />
        <meshStandardMaterial color="#94A3B8" emissive={station.accent} emissiveIntensity={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, beamH / 2, -0.05]} material={mats.beam}>
        <cylinderGeometry args={[1.5, 0.3, beamH, 32, 1, true]} />
      </mesh>

      {/* floating hologram */}
      <group ref={floatRef} position={[0, CY, 0]}>
        <mesh position={[0, 0, -0.06]} material={mats.glow}>
          <planeGeometry args={[BW * 1.9, BH * 2.3]} />
        </mesh>

        <mesh position={[0, 0, 0.02]} renderOrder={1} {...handlers}>
          <planeGeometry args={[BW, BH]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={PANEL_VERT}
            fragmentShader={PANEL_FRAG}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {HALO.map((r, i) => (
          <Bar key={`h${i}`} r={r} z={0.025} material={mats.halo} />
        ))}
        {EDGES.map((r, i) => (
          <Bar key={`e${i}`} r={r} z={0.03} material={mats.border} />
        ))}
        {CORNERS.map((r, i) => (
          <Bar key={`c${i}`} r={r} z={0.035} material={mats.corner} />
        ))}

        <group position={[0, 0, 0.06]}>
          <mesh position={[-W / 2 + 0.07, 0, 0.005]} material={mats.border}>
            <planeGeometry args={[0.07, H]} />
          </mesh>

          <Text position={[LX, H / 2 - 0.25, 0.01]} fontSize={0.17} color={TAG} anchorX="left" anchorY="top" letterSpacing={0.12} renderOrder={3}>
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
            renderOrder={3}
          >
            {station.title}
          </Text>
          <Text position={[LX, H / 2 - 1.08, 0.01]} fontSize={0.16} color={TAG} anchorX="left" anchorY="top" maxWidth={W - 0.8} renderOrder={3}>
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
            renderOrder={3}
          >
            {station.blurb}
          </Text>

          <mesh position={[LX + 0.7, -H / 2 + 0.3, 0.01]} material={mats.chip}>
            <planeGeometry args={[1.4, 0.32]} />
          </mesh>
          <Text position={[LX + 0.7, -H / 2 + 0.3, 0.02]} fontSize={0.14} color={INK} anchorX="center" anchorY="middle" renderOrder={3}>
            {station.duration}
          </Text>
          <Text
            position={[W / 2 - 0.3, -H / 2 + 0.3, 0.01]}
            fontSize={0.14}
            color={near || selected ? '#FFFFFF' : MUTED}
            anchorX="right"
            anchorY="middle"
            renderOrder={3}
          >
            {prompt}
          </Text>
        </group>
      </group>

      {/* floor pad: click to walk up to the board */}
      <group position={[0, 0.03, VIEW_DISTANCE]} rotation={[-Math.PI / 2, 0, 0]} {...handlers}>
        <mesh position={[0, 0, -0.004]} material={mats.pad}>
          <planeGeometry args={[3.4, 3.4]} />
        </mesh>
        <group ref={ringRef}>
          <mesh material={mats.ring}>
            <ringGeometry args={[0.38, 0.5, 40]} />
          </mesh>
          <mesh material={mats.chip}>
            <circleGeometry args={[0.38, 40]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
