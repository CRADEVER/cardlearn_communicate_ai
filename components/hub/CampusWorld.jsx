import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry } from '../../lib/layout'
import { HUB_RADIUS } from '../../lib/hubLayout'
import { getGlowTexture, prefersReducedMotion } from './fx'

const FOG_COLOR = '#0E2146'
const CYAN = '#38BDF8'
const MOTION = prefersReducedMotion() ? 0 : 1

// ---------- Skybox: twilight gradient, horizon glow, soft nebula, twinkling stars ----------
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFog;
  varying vec3 vDir;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;

    vec3 zenith = vec3(0.012, 0.025, 0.10);
    vec3 mid = vec3(0.04, 0.11, 0.30);
    vec3 col = mix(mid, zenith, smoothstep(0.0, 0.85, y));

    // horizon glow: cyan all around, a violet tint on one side
    float band = exp(-abs(y) * 7.0);
    col += band * vec3(0.10, 0.42, 0.70) * 0.55;
    col += band * max(d.x, 0.0) * vec3(0.55, 0.15, 0.65) * 0.35;

    vec2 uv = vec2(atan(d.z, d.x) / 6.28318 + 0.5, asin(clamp(y, -1.0, 1.0)) / 3.14159 + 0.5);

    // slow nebula
    float n = vnoise(uv * vec2(7.0, 4.0) + vec2(uTime * 0.004, 0.0)) * vnoise(uv * vec2(15.0, 8.0) - uTime * 0.006);
    col += vec3(0.20, 0.10, 0.45) * n * smoothstep(0.08, 0.5, y) * 0.9;

    // stars
    vec2 g = uv * vec2(300.0, 150.0);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = hash(id);
    vec2 off = (vec2(hash(id + 3.1), hash(id + 8.7)) - 0.5) * 0.6;
    float star = step(0.990, r) * smoothstep(0.22, 0.0, length(f - off));
    star *= 0.65 + 0.35 * sin(uTime * 1.8 + r * 60.0);
    col += vec3(0.8, 0.9, 1.0) * star * smoothstep(0.04, 0.4, y);

    // below the horizon, melt into the scene fog so distant towers blend in
    col = mix(col, uFog, smoothstep(0.02, -0.18, y));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

function SkyDome() {
  const ref = useRef()
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uFog: { value: new THREE.Color(FOG_COLOR) } }), [])
  useFrame(({ camera, clock }) => {
    uniforms.uTime.value = clock.elapsedTime * MOTION
    ref.current?.position.copy(camera.position) // the sky never gets closer
  })
  return (
    <mesh ref={ref} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150, 32, 20]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={SKY_VERT}
        fragmentShader={SKY_FRAG}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  )
}

// ---------- Sun: a shadow-casting light whose small frustum follows the player ----------
// One 1024px map over ~26 units stays crisp and cheap. Position snaps to whole units so
// the shadow does not shimmer while walking.
function SunRig({ playerRef }) {
  const light = useRef()
  const target = useMemo(() => new THREE.Object3D(), [])

  useLayoutEffect(() => {
    light.current?.shadow.camera.updateProjectionMatrix()
  }, [])

  useFrame(() => {
    const l = light.current
    const P = playerRef.current
    if (!l || !P) return
    const x = Math.round(P.x)
    const z = Math.round(P.z)
    l.position.set(x + 9, 18, z + 7)
    target.position.set(x, 0, z)
    target.updateMatrixWorld()
  })

  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        color="#CFE3FF"
        intensity={1.25}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  )
}

// ---------- Floating light motes ----------
function Motes({ count = 90 }) {
  const ref = useRef()
  const positions = useMemo(() => {
    const r = mulberry(7)
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2
      const d = 5 + r() * 55
      arr[i * 3] = Math.sin(a) * d
      arr[i * 3 + 1] = 0.6 + r() * 14
      arr[i * 3 + 2] = Math.cos(a) * d
    }
    return arr
  }, [count])

  useFrame(({ clock }, dt) => {
    const g = ref.current
    if (!g || !MOTION) return
    g.rotation.y += dt * 0.012
    g.position.y = Math.sin(clock.elapsedTime * 0.3) * 0.25
  })

  return (
    <group ref={ref}>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={getGlowTexture()}
          color="#7DD3FC"
          size={0.45}
          sizeAttenuation
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </group>
  )
}

// A thin ring that expands from the centre of the plaza and fades out
function ScanRing() {
  const ref = useRef()
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m || !MOTION) return
    const t = (clock.elapsedTime % 7) / 7
    m.scale.setScalar(Math.max(0.01, HUB_RADIUS * t))
    m.material.opacity = (1 - t) * (1 - t) * 0.35
  })
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position-y={0.025}>
      <ringGeometry args={[0.985, 1, 128]} />
      <meshBasicMaterial color={CYAN} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

const TOWER_BOX = new THREE.BoxGeometry(1, 1, 1)
const TOWER_EDGES = new THREE.EdgesGeometry(TOWER_BOX)

export default function CampusWorld({ playerRef }) {
  const towers = useMemo(() => {
    const r = mulberry(11)
    return Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + r() * 0.2
      const d = 70 + r() * 25
      return { x: Math.sin(a) * d, z: Math.cos(a) * d, w: 4 + r() * 5, h: 12 + r() * 30 }
    })
  }, [])

  const gridRef = useRef()
  useLayoutEffect(() => {
    const m = gridRef.current?.material
    if (m) {
      m.transparent = true
      m.opacity = 0.35
      m.depthWrite = false
    }
  }, [])

  const plaza = HUB_RADIUS + 8

  return (
    <>
      <color attach="background" args={[FOG_COLOR]} />
      <fog attach="fog" args={[FOG_COLOR, 30, 125]} />
      <SkyDome />

      <hemisphereLight args={['#8CB8FF', '#1B1446', 0.75]} />
      <SunRig playerRef={playerRef} />

      {/* outer ground and the plaza (the plaza receives the real shadows) */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
        <circleGeometry args={[220, 64]} />
        <meshStandardMaterial color="#0A1530" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[plaza, 96]} />
        <meshStandardMaterial color="#16254F" roughness={0.55} metalness={0.25} />
      </mesh>
      <gridHelper ref={gridRef} args={[plaza * 2, 40, CYAN, '#1E3A6E']} position-y={0.012} />

      {/* neon rings with a soft additive halo */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[HUB_RADIUS - 0.1, HUB_RADIUS + 0.1, 128]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.018}>
        <ringGeometry args={[HUB_RADIUS - 0.7, HUB_RADIUS + 0.7, 128]} />
        <meshBasicMaterial
          color={CYAN}
          transparent
          opacity={0.1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[HUB_RADIUS * 0.55 - 0.04, HUB_RADIUS * 0.55 + 0.04, 96]} />
        <meshBasicMaterial color="#6366F1" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <ScanRing />

      <Text
        rotation-x={-Math.PI / 2}
        position={[0, 0.03, -4]}
        fontSize={0.55}
        color="#7DD3FC"
        letterSpacing={0.15}
        material-toneMapped={false}
      >
        CRADLEARN CAMPUS
      </Text>

      {/* distant towers: dark glass with neon edges */}
      {towers.map((t, i) => (
        <group key={i} position={[t.x, t.h / 2, t.z]} scale={[t.w, t.h, t.w]}>
          <mesh geometry={TOWER_BOX}>
            <meshStandardMaterial color="#0E1B3D" emissive="#102A5C" emissiveIntensity={0.5} roughness={0.5} />
          </mesh>
          <lineSegments geometry={TOWER_EDGES}>
            <lineBasicMaterial color="#3B82F6" transparent opacity={0.55} />
          </lineSegments>
        </group>
      ))}

      <Motes />
    </>
  )
}
