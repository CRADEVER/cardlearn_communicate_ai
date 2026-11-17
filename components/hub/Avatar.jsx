import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { displayName } from '@/hooks/useAvatar'

const INK = '#18181B'
const PINK = '#f2b8c6'
const LEMON = '#FFD60A'
const WALK_SPEED = 5 // keep in sync with SPEED in Controls.jsx
const clamp = THREE.MathUtils.clamp

// Per-style proportions. R = head radius (half-size for blocky); headY = head centre;
// top = highest point of the head (name tag floats above it).
const SHAPES = {
  sphere: { R: 0.62, headY: 0.59, top: 1.21, footX: 0.27, flat: false },
  chibi: { R: 0.55, headY: 1.1, top: 1.65, footX: 0.2, flat: false },
  blocky: { R: 0.45, headY: 1.25, top: 1.7, footX: 0.2, flat: true },
}

// Soft round contact shadow. Works even where the real shadow map doesn't reach.
let shadowTex = null
const getShadowTexture = () => {
  if (shadowTex) return shadowTex
  const S = 128
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  g.addColorStop(0, 'rgba(10,20,10,0.55)')
  g.addColorStop(0.55, 'rgba(10,20,10,0.25)')
  g.addColorStop(1, 'rgba(10,20,10,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  shadowTex = new THREE.CanvasTexture(c)
  shadowTex.colorSpace = THREE.SRGBColorSpace
  return shadowTex
}

// A mesh with a black "ink" outline (inverted-hull trick): the neo-brutalist look in 3D.
// `geo` is a geometry element, e.g. <sphereGeometry args={[1, 16, 12]} />
const Part = ({ geo, color, outline = true, shadow = true, emissive = 0.22, children, ...props }) => (
  <group {...props}>
    <mesh castShadow={shadow} receiveShadow>
      {geo}
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} roughness={0.75} />
    </mesh>
    {outline && (
      <mesh scale={1.07}>
        {geo}
        <meshBasicMaterial color={INK} side={THREE.BackSide} toneMapped={false} />
      </mesh>
    )}
    {children}
  </group>
)

// Eyes with a sparkle, plus blush. Placed on the head surface (round) or its front plane (blocky).
const Face = ({ R, flat }) => {
  const er = R * 0.13
  const surfaceZ = (x, y) => (flat ? R : Math.sqrt(Math.max(R * R - x * x - y * y, 0)))
  const ex = R * 0.36
  const ey = R * 0.05
  const bx = R * 0.62
  const by = -R * 0.25
  return (
    <group>
      {[-1, 1].map(s => (
        <group key={s}>
          <mesh position={[s * ex, ey, surfaceZ(ex, ey)]} scale={[1, 1.25, 0.45]}>
            <sphereGeometry args={[er, 12, 10]} />
            <meshBasicMaterial color={INK} toneMapped={false} />
          </mesh>
          <mesh position={[s * ex + er * 0.3, ey + er * 0.5, surfaceZ(ex, ey) + er * 0.35]}>
            <sphereGeometry args={[er * 0.32, 8, 6]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[s * bx, by, surfaceZ(bx, by)]} scale={[1.4, 0.8, 0.3]}>
            <sphereGeometry args={[er * 0.9, 10, 8]} />
            <meshBasicMaterial color={PINK} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Head accessories, modelled in units of the head radius (the group is scaled by R).
const Accessory = ({ type, color, flat, R }) => {
  if (type === 'none') return null
  const base = flat ? 0.98 : 0.8
  return (
    <group scale={R}>
      {type === 'cat' &&
        [-1, 1].map(s => (
          <group key={s} position={[s * 0.55, base, 0]} rotation={[0, 0, -s * 0.38]}>
            <Part geo={<coneGeometry args={[0.3, 0.55, 4]} />} color={color} position={[0, 0.2, 0]}>
              <mesh position={[0, -0.02, 0.1]} scale={[1, 1, 0.5]}>
                <coneGeometry args={[0.16, 0.36, 4]} />
                <meshBasicMaterial color={PINK} toneMapped={false} />
              </mesh>
            </Part>
          </group>
        ))}

      {type === 'bunny' &&
        [-1, 1].map(s => (
          <group key={s} position={[s * 0.32, base, 0]} rotation={[0, 0, -s * 0.2]}>
            <Part geo={<capsuleGeometry args={[0.13, 0.55, 4, 10]} />} color={color} position={[0, 0.5, 0]}>
              <mesh position={[0, 0, 0.1]} scale={[1, 1, 0.5]}>
                <capsuleGeometry args={[0.06, 0.42, 4, 8]} />
                <meshBasicMaterial color={PINK} toneMapped={false} />
              </mesh>
            </Part>
          </group>
        ))}

      {type === 'beret' && (
        <group position={[0.1, base + 0.05, 0]} rotation={[0, 0, -0.2]}>
          <Part
            geo={<sphereGeometry args={[0.85, 20, 12]} />}
            color="#E11D5A"
            position={[0, 0.05, 0]}
            scale={[1, 0.38, 1]}
          />
          <mesh position={[0, 0.39, 0]}>
            <cylinderGeometry args={[0.05, 0.07, 0.16, 8]} />
            <meshBasicMaterial color={INK} toneMapped={false} />
          </mesh>
        </group>
      )}

      {type === 'halo' && (
        <mesh position={[0, base + 0.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.07, 10, 32]} />
          <meshBasicMaterial color={LEMON} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

const Feet = ({ shape, style, color, leftRef, rightRef }) => {
  const foot = (
    <Part
      geo={style === 'blocky' ? <boxGeometry args={[0.28, 0.2, 0.34]} /> : <sphereGeometry args={[0.14, 12, 10]} />}
      color={color}
      scale={style === 'blocky' ? 1 : [1, 0.7, 1.3]}
      emissive={0.12}
    />
  )
  const z = style === 'chibi' || style === 'sphere' ? 0.12 : 0.04
  return (
    <>
      <group ref={leftRef} position={[-shape.footX, 0.1, z]}>
        {foot}
      </group>
      <group ref={rightRef} position={[shape.footX, 0.1, z]}>
        {foot}
      </group>
    </>
  )
}

// Procedural avatar: one group per style, no external models.
// playerRef.current = { x, z, facing, speed, phase, visible, tp } is written by <Controls>.
const Avatar = ({ avatar, playerRef }) => {
  const rootRef = useRef()
  const bodyRef = useRef()
  const accRef = useRef()
  const footL = useRef()
  const footR = useRef()
  const shadowRef = useRef()
  const tagRef = useRef()

  const shape = SHAPES[avatar.style] ?? SHAPES.sphere
  const { R, headY, flat } = shape
  const color = avatar.color
  const feetColor = useMemo(() => '#' + new THREE.Color(color).multiplyScalar(0.75).getHexString(), [color])

  useFrame(({ clock }) => {
    const root = rootRef.current
    const P = playerRef.current
    if (!root || !P) return

    const tag = tagRef.current
    if (tag) tag.style.opacity = P.visible ? String(clamp((P.tp - 0.35) / 0.4, 0, 1)) : '0'
    root.visible = P.visible
    if (!P.visible) return

    const t = clock.elapsedTime
    const ratio = Math.min(P.speed / WALK_SPEED, 1)
    const idle = 1 - ratio
    const hop = Math.abs(Math.sin(P.phase)) // 0 on every footfall, 1 at the top of the bounce

    root.position.set(P.x, 0, P.z)
    root.rotation.y = P.facing

    // squash on landing, stretch at the apex; a slow breathing pulse when standing still
    const body = bodyRef.current
    const sy = 1 - Math.cos(P.phase * 2) * 0.09 * ratio + Math.sin(t * 2.1) * 0.028 * idle
    const sxz = 1 + (1 - sy) * 0.5
    body.position.y = hop * 0.24 * ratio + (Math.sin(t * 2.1) * 0.5 + 0.5) * 0.012 * idle
    body.scale.set(sxz, sy, sxz)
    body.rotation.x = ratio * 0.18 + Math.sin(t * 1.4) * 0.015 * idle
    body.rotation.z = Math.sin(P.phase) * 0.1 * ratio + Math.sin(t * 1.3) * 0.045 * idle

    // feet swing in opposition, lifting on the forward stroke
    const sw = Math.sin(P.phase)
    if (footL.current) {
      footL.current.position.z = 0.12 + sw * 0.3 * ratio
      footL.current.position.y = 0.1 + Math.max(0, sw) * 0.14 * ratio
    }
    if (footR.current) {
      footR.current.position.z = 0.12 - sw * 0.3 * ratio
      footR.current.position.y = 0.1 + Math.max(0, -sw) * 0.14 * ratio
    }

    // ears / beret trail the body a little; the halo floats
    const acc = accRef.current
    if (acc) {
      acc.rotation.z = Math.sin(t * 3) * 0.03 + Math.sin(P.phase + 0.8) * 0.09 * ratio
      acc.rotation.x = -ratio * 0.08
      acc.position.y = headY + (avatar.accessory === 'halo' ? Math.sin(t * 2.4) * 0.05 : 0)
    }

    // contact shadow shrinks and fades while the body is in the air
    const sh = shadowRef.current
    if (sh) {
      const air = hop * ratio
      sh.scale.setScalar(1 - air * 0.3)
      sh.material.opacity = 0.9 - air * 0.35
    }
  })

  return (
    <group ref={rootRef} visible={false}>
      {/* soft blob shadow, just above the blade tips so the grass never hides it */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.29, 0]} renderOrder={2}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial map={getShadowTexture()} transparent depthWrite={false} toneMapped={false} fog={false} />
      </mesh>

      <group ref={bodyRef}>
        {avatar.style === 'sphere' && (
          <Part geo={<sphereGeometry args={[R, 28, 20]} />} color={color} position={[0, headY, 0]} />
        )}

        {avatar.style === 'chibi' && (
          <>
            <Part geo={<capsuleGeometry args={[0.28, 0.25, 6, 14]} />} color={color} position={[0, 0.4, 0]} />
            <Part geo={<sphereGeometry args={[R, 28, 20]} />} color={color} position={[0, headY, 0]} />
          </>
        )}

        {avatar.style === 'blocky' && (
          <>
            <Part geo={<boxGeometry args={[0.8, 0.7, 0.5]} />} color={color} position={[0, 0.45, 0]} />
            <Part geo={<boxGeometry args={[R * 2, R * 2, R * 2]} />} color={color} position={[0, headY, 0]} />
          </>
        )}

        <Feet shape={shape} style={avatar.style} color={feetColor} leftRef={footL} rightRef={footR} />

        <group position={[0, headY, 0]}>
          <Face R={R} flat={flat} />
        </group>

        <group ref={accRef} position={[0, headY, 0]}>
          <Accessory type={avatar.accessory} color={color} flat={flat} R={R} />
        </group>
      </group>

      {/* floating 2D name tag (DOM), shown only in 3rd-person view */}
      <Html
        position={[0, shape.top + 0.6, 0]}
        center
        zIndexRange={[10, 0]}
        pointerEvents="none"
        style={{ pointerEvents: 'none' }}
      >
        <div
          ref={tagRef}
          style={{
            opacity: 0,
            background: 'rgba(24, 24, 27, 0.5)',
            border: '2px solid #ffffff',
            boxShadow: '3px 3px 0 rgba(24, 24, 27, 0.55)',
            backdropFilter: 'blur(2px)',
            WebkitBackdropFilter: 'blur(2px)',
            color: '#ffffff',
            textShadow: '0 1px 2px rgba(0, 0, 0, 0.6)',
          }}
          className="whitespace-nowrap rounded-full px-3 py-1 text-sm font-extrabold select-none"
        >
          {displayName(avatar)}
        </div>
      </Html>
    </group>
  )
}

export default Avatar
