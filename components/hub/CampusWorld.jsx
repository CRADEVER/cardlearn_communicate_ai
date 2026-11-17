import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry } from '../../lib/layout'
import { HUB_RADIUS } from '../../lib/hubLayout'
import { getGlowTexture, prefersReducedMotion } from './fx'

const FOG_COLOR = '#0E2146'
const FOG_NEAR = 30
const FOG_FAR = 125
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
    float star = step(0.990, r) * (1.0 - smoothstep(0.0, 0.22, length(f - off)));
    star *= 0.65 + 0.35 * sin(uTime * 1.8 + r * 60.0);
    col += vec3(0.8, 0.9, 1.0) * star * smoothstep(0.04, 0.4, y);

    // below the horizon, melt into the scene fog so distant towers blend in
    col = mix(col, uFog, 1.0 - smoothstep(-0.18, 0.02, y));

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

// ---------- Data particles: dust and sparks drifting upward, animated entirely on the GPU ----------
// One draw call, zero per-frame CPU work except two uniforms. Each point rises at its own speed,
// sways sideways, twinkles, and wraps back to the ground (fading out at both ends).
const DATA_HEIGHT = 18
const DATA_VERT = /* glsl */ `
  attribute float aSeed;
  attribute vec3 aMotion; // x = rise speed, y = sway amplitude, z = kind (0 dust, 1 spark)
  uniform float uTime;
  uniform float uHeight;
  uniform float uScale;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float t = uTime;
    vec3 p = position;
    p.y = mod(position.y + t * aMotion.x, uHeight);
    p.x += sin(t * 0.31 + aSeed * 40.0) * aMotion.y;
    p.z += cos(t * 0.27 + aSeed * 31.0) * aMotion.y;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;

    float fade = smoothstep(0.0, 2.5, p.y) * (1.0 - smoothstep(uHeight - 4.0, uHeight, p.y));
    float twinkle = 0.55 + 0.45 * sin(t * (1.5 + aMotion.z * 2.5) + aSeed * 50.0);
    float distFade = 1.0 - smoothstep(45.0, 80.0, depth);
    vAlpha = fade * twinkle * distFade * (0.35 + 0.65 * aMotion.z);

    vec3 dust = vec3(0.55, 0.75, 1.0);
    vec3 spark = mix(vec3(0.15, 0.85, 1.0), vec3(0.75, 0.45, 1.0), step(0.8, fract(aSeed * 7.0)));
    spark = mix(spark, vec3(1.0, 0.78, 0.35), step(0.94, fract(aSeed * 13.0)));
    vColor = mix(dust, spark, aMotion.z);

    gl_PointSize = clamp(uScale * (0.10 + 0.14 * aMotion.z) * (0.6 + aSeed * 0.8) / max(depth, 0.5), 1.0, 28.0);
  }
`
const DATA_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    a *= a;
    gl_FragColor = vec4(vColor, a * vAlpha);
    #include <colorspace_fragment>
  }
`

function DataParticles({ dust = 170, sparks = 70 }) {
  const ref = useRef()
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uHeight: { value: DATA_HEIGHT }, uScale: { value: 500 } }),
    []
  )

  const geo = useMemo(() => {
    const r = mulberry(31)
    const n = dust + sparks
    const pos = new Float32Array(n * 3)
    const seed = new Float32Array(n)
    const motion = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const spark = i >= dust
      const a = r() * Math.PI * 2
      const d = 3 + Math.sqrt(r()) * 60 // even spread over the disc around the plaza
      pos.set([Math.sin(a) * d, r() * DATA_HEIGHT, Math.cos(a) * d], i * 3)
      seed[i] = r()
      motion.set(
        spark ? [0.5 + r() * 0.6, 0.3 + r() * 0.5, 1] : [0.12 + r() * 0.18, 0.6 + r() * 1.0, 0],
        i * 3
      )
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aMotion', new THREE.BufferAttribute(motion, 3))
    return g
  }, [dust, sparks])

  useFrame(({ clock, gl, size }) => {
    uniforms.uTime.value = clock.elapsedTime * MOTION
    uniforms.uScale.value = size.height * gl.getPixelRatio() * 0.5
  })

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={DATA_VERT}
        fragmentShader={DATA_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------- Orbital structures: huge, distant, glowing rings high in the sky ----------
// They follow the camera like the sky dome, so they behave like they are at infinity and give
// the campus a sense of massive scale. Fog is off on purpose (they sit beyond the fog range).
const SKY_TIME = { value: 0 }

const RING_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
// Soft-edged band with a bright core line, optional dashes, and a comet-like sweep of light
// travelling around the ring.
const RING_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uInner;
  uniform float uOuter;
  uniform float uDashes;
  uniform float uSweep;
  uniform float uBase;
  uniform float uAlpha;
  uniform float uTime;
  varying vec2 vP;
  void main() {
    float t = clamp((length(vP) - uInner) / (uOuter - uInner), 0.0, 1.0);
    float edge = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.75, 1.0, t));
    float core = smoothstep(0.35, 0.5, t) * (1.0 - smoothstep(0.5, 0.65, t));
    float ang = atan(vP.y, vP.x) / 6.28318 + 0.5;

    float dash = 1.0;
    if (uDashes > 0.0) {
      float f = fract(ang * uDashes);
      dash = smoothstep(0.08, 0.18, f) * (1.0 - smoothstep(0.82, 0.92, f));
    }
    float sweep = pow(fract(ang - uTime * uSweep), 8.0);
    float a = (edge * 0.35 + core * 0.9) * (uBase + (1.0 - uBase) * sweep) * dash * uAlpha;
    gl_FragColor = vec4(uColor * (1.0 + core * 0.6), a);
    #include <colorspace_fragment>
  }
`

function OrbitRing({ radius, width, color = '#38BDF8', dashes = 0, sweep = 0.03, base = 0.45, alpha = 1, segments = 160, ...props }) {
  const uniforms = useMemo(
    () => ({
      uTime: SKY_TIME,
      uColor: { value: new THREE.Color(color) },
      uInner: { value: radius - width / 2 },
      uOuter: { value: radius + width / 2 },
      uDashes: { value: dashes },
      uSweep: { value: sweep },
      uBase: { value: base },
      uAlpha: { value: alpha },
    }),
    [color, radius, width, dashes, sweep, base, alpha]
  )
  return (
    <mesh {...props} frustumCulled={false}>
      <ringGeometry args={[radius - width / 2, radius + width / 2, segments, 1]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={RING_VERT}
        fragmentShader={RING_FRAG}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

const Glow = ({ scale, color, opacity }) => (
  <sprite scale={[scale, scale, 1]}>
    <spriteMaterial
      map={getGlowTexture()}
      color={color}
      transparent
      opacity={opacity}
      depthWrite={false}
      blending={THREE.AdditiveBlending}
      fog={false}
      toneMapped={false}
    />
  </sprite>
)

function SkyStructures() {
  const root = useRef()
  const station = useRef()
  const gyro = useRef()

  useFrame(({ camera, clock }, dt) => {
    root.current?.position.copy(camera.position)
    SKY_TIME.value = clock.elapsedTime * MOTION
    if (!MOTION) return
    if (station.current) station.current.rotation.y += dt * 0.08
    const g = gyro.current
    if (g) {
      g.children[0].rotation.y += dt * 0.10
      g.children[1].rotation.y -= dt * 0.14
      g.children[2].rotation.y += dt * 0.18
    }
  })

  const R = 120
  const phi = 2.2 // where the station sits on the great ring

  return (
    <group ref={root}>
      {/* A great arch that spans the sky, with a rotating armillary station riding on it */}
      <group rotation={[-0.9, 0, 0.25]}>
        <OrbitRing radius={R} width={5} color="#38BDF8" sweep={0.012} base={0.5} segments={256} />
        <OrbitRing radius={R - 9} width={1.6} color="#818CF8" dashes={90} sweep={-0.02} base={0.4} alpha={0.9} segments={256} />
        <OrbitRing radius={R + 8} width={1} color="#22D3EE" dashes={24} sweep={0.02} base={0.3} alpha={0.7} segments={256} />

        <group position={[R * Math.cos(phi), R * Math.sin(phi), 0]}>
          <Glow scale={56} color="#38BDF8" opacity={0.5} />
          <group ref={station}>
            <mesh>
              <sphereGeometry args={[8.6, 24, 16]} />
              <meshBasicMaterial color="#04122E" fog={false} />
            </mesh>
            <mesh>
              <icosahedronGeometry args={[9, 1]} />
              <meshBasicMaterial
                wireframe
                color="#38BDF8"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                fog={false}
                toneMapped={false}
              />
            </mesh>
            <OrbitRing radius={16} width={1.4} color="#7DD3FC" dashes={36} sweep={0.05} base={0.5} rotation={[1.2, 0, 0]} />
            <OrbitRing radius={20} width={1} color="#818CF8" sweep={-0.04} base={0.45} rotation={[0.4, 0, 0.9]} />
          </group>
        </group>
      </group>

      {/* A gyroscope of three tilted rings, off to the other side */}
      <group position={[85, 60, -80]}>
        <Glow scale={44} color="#6366F1" opacity={0.45} />
        <mesh>
          <icosahedronGeometry args={[3.2, 1]} />
          <meshBasicMaterial
            wireframe
            color="#A5B4FC"
            transparent
            opacity={0.7}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
        <group ref={gyro}>
          <group rotation={[1.1, 0, 0]}>
            <OrbitRing radius={24} width={1.6} color="#38BDF8" dashes={48} sweep={0.04} base={0.45} />
          </group>
          <group rotation={[0.3, 0, 0.8]}>
            <OrbitRing radius={18} width={1.2} color="#22D3EE" sweep={-0.05} base={0.5} />
          </group>
          <group rotation={[-0.7, 0, -0.5]}>
            <OrbitRing radius={12} width={1} color="#A5B4FC" dashes={24} sweep={0.06} base={0.5} />
          </group>
        </group>
      </group>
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

// ---------- Skyline: a dense circular ring of cyber towers ----------
// Cost: 2 instanced draw calls (bodies + crowns, one shader), 1 line draw call (neon edges),
// 1 points draw call (beacons). Windows are procedural in the fragment shader, so there are
// no textures and no per-tower objects.
const TOWER_VERT = /* glsl */ `
  attribute vec3 aSize;
  attribute float aSeed;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSize;
  varying float vSeed;
  varying float vDepth;
  void main() {
    vLocal = position;
    vNormal = normal;
    vSize = aSize;
    vSeed = aSeed;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const TOWER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFog;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSize;
  varying float vSeed;
  varying float vDepth;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

  void main() {
    vec3 n = abs(vNormal);
    float h01 = vLocal.y + 0.5;

    // dark metallic skin: cool gradient, a soft key-light side, faint panel seams
    float key = dot(normalize(vNormal), normalize(vec3(0.4, 0.3, 0.6))) * 0.5 + 0.5;
    vec3 col = vec3(0.020, 0.032, 0.075) + vec3(0.02, 0.05, 0.11) * key * (0.4 + 0.6 * h01);
    vec3 emis = vec3(0.0);

    if (n.y < 0.5) {
      float horiz = n.x > 0.5 ? vLocal.z * vSize.z : vLocal.x * vSize.x; // world units along the face
      float vert = h01 * vSize.y;
      col += vec3(0.02, 0.05, 0.10) * step(0.96, fract(horiz / 2.3));

      vec2 cell = vec2(horiz / 1.15, vert / 1.7);
      vec2 id = floor(cell);
      vec2 f = fract(cell);
      float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.2, f.y) * step(f.y, 0.8);

      float faceSeed = vSeed * 13.7 + (n.x > 0.5 ? 5.3 : 0.0);
      float dens = 0.35 + 0.35 * fract(vSeed * 7.1);                  // how lit this tower is
      float r = hash(id + faceSeed);
      float rowBias = hash(vec2(id.y, faceSeed));                    // whole floors lit or dark
      float lit = step(1.0 - dens, mix(r, rowBias, 0.45));
      float flick = step(0.995, hash(id + faceSeed + floor(uTime * 0.25)));
      lit = abs(lit - flick);                                         // a few windows toggle

      float c1 = hash(id.yx + faceSeed + 9.0);
      vec3 wcol = mix(vec3(0.10, 0.55, 1.0), vec3(0.55, 0.85, 1.0), c1);
      if (c1 > 0.94) wcol = vec3(0.70, 0.35, 1.0);                    // rare violet accent
      float inten = 0.55 + 0.6 * hash(id + 2.0);

      // far away, fade the pattern to its average so it never shimmers
      float k = smoothstep(55.0, 110.0, vDepth);
      float wlit = mix(win * lit * inten, dens * 0.25, k);
      emis += wcol * wlit * 1.1;

      // glowing crown line
      emis += vec3(0.10, 0.55, 1.0) * smoothstep(0.485, 0.5, vLocal.y) * 0.9;
    } else {
      col *= 0.8; // roof
    }

    col += emis;
    col = mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

// unit-box corners (index = x + 2y + 4z), slightly inflated so edges never z-fight the faces
const BOX_CORNERS = Array.from({ length: 8 }, (_, i) => [
  i & 1 ? 0.501 : -0.501,
  i & 2 ? 0.501 : -0.501,
  i & 4 ? 0.501 : -0.501,
])
// roof loop + four vertical edges (bottom edges are never visible)
const BOX_EDGES = [[2, 3], [3, 7], [7, 6], [6, 2], [0, 2], [1, 3], [4, 6], [5, 7]]
const EDGE_COLORS = [new THREE.Color('#22D3EE'), new THREE.Color('#3B82F6'), new THREE.Color('#6366F1')]

function layoutSkyline() {
  const r = mulberry(23)
  const inner = Math.max(58, HUB_RADIUS + 28) // always well outside the plaza
  const rings = [36, 42, 48, 54]
  const dummy = new THREE.Object3D()
  const bodies = []
  const crowns = []
  const tops = []

  const make = (x, y, z, w, h, d, yaw, seed, edge) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    return { w, h, d, seed, edge, m: dummy.matrix.clone() }
  }

  rings.forEach((n, k) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.6) / n) * Math.PI * 2 + k * 0.37
      const rad = inner + k * 13 + r() * 6
      const w = 4 + r() * 5 + k * 0.6
      const d = 4 + r() * 5 + k * 0.6
      let h = 16 + r() * 28 + k * 9
      if (r() > 0.94) h += 30 + r() * 35 // occasional landmark tower
      const x = Math.sin(a) * rad
      const z = Math.cos(a) * rad
      const yaw = a + (r() - 0.5) * 0.35 // faces roughly toward the plaza
      const pick = r()
      const edge = pick < 0.5 ? EDGE_COLORS[0] : pick < 0.85 ? EDGE_COLORS[1] : EDGE_COLORS[2]
      const seed = r()

      bodies.push(make(x, h / 2, z, w, h, d, yaw, seed, edge))
      let top = h
      if (r() > 0.45) {
        const ch = h * (0.12 + r() * 0.1)
        crowns.push(make(x, h + ch / 2, z, w * 0.62, ch, d * 0.62, yaw, r(), edge))
        top += ch
      }
      if (h > 48) tops.push([x, top + 0.8, z, h])
    }
  })

  tops.sort((p, q) => q[3] - p[3])
  return { bodies, crowns, beacons: tops.slice(0, 16) }
}

function buildInstanced(list, material) {
  const geo = new THREE.BoxGeometry(1, 1, 1)
  const size = new Float32Array(list.length * 3)
  const seed = new Float32Array(list.length)
  const mesh = new THREE.InstancedMesh(geo, material, list.length)
  list.forEach((t, i) => {
    mesh.setMatrixAt(i, t.m)
    size.set([t.w, t.h, t.d], i * 3)
    seed[i] = t.seed
  })
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3))
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1))
  mesh.instanceMatrix.needsUpdate = true
  mesh.frustumCulled = false // instances span the whole horizon; they are cheap to always draw
  return mesh
}

function buildEdges(list) {
  const pos = new Float32Array(list.length * BOX_EDGES.length * 6)
  const col = new Float32Array(pos.length)
  const v = new THREE.Vector3()
  let o = 0
  for (const t of list) {
    for (const [a, b] of BOX_EDGES) {
      for (const c of [a, b]) {
        v.set(...BOX_CORNERS[c]).applyMatrix4(t.m)
        pos[o] = v.x
        pos[o + 1] = v.y
        pos[o + 2] = v.z
        col[o] = t.edge.r * 0.8
        col[o + 1] = t.edge.g * 0.8
        col[o + 2] = t.edge.b * 0.8
        o += 3
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}

function Skyline() {
  const beaconRef = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFog: { value: new THREE.Color(FOG_COLOR) },
      uFogNear: { value: FOG_NEAR },
      uFogFar: { value: FOG_FAR },
    }),
    []
  )

  const sky = useMemo(() => {
    const { bodies, crowns, beacons } = layoutSkyline()
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: TOWER_VERT, fragmentShader: TOWER_FRAG })
    const beaconPos = new Float32Array(beacons.length * 3)
    beacons.forEach((b, i) => beaconPos.set([b[0], b[1], b[2]], i * 3))
    const beaconGeo = new THREE.BufferGeometry()
    beaconGeo.setAttribute('position', new THREE.BufferAttribute(beaconPos, 3))
    return {
      material,
      meshes: [buildInstanced(bodies, material), buildInstanced(crowns, material)],
      edges: buildEdges([...bodies, ...crowns]),
      beaconGeo,
    }
  }, [uniforms])

  useEffect(
    () => () => {
      sky.material.dispose()
      sky.meshes.forEach(m => {
        m.geometry.dispose()
        m.dispose()
      })
      sky.edges.dispose()
      sky.beaconGeo.dispose()
    },
    [sky]
  )

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime * MOTION
    const b = beaconRef.current
    if (b) b.material.opacity = 0.65 + 0.35 * Math.sin(clock.elapsedTime * 2.2) * MOTION
  })

  return (
    <>
      {sky.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <lineSegments geometry={sky.edges}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      <points ref={beaconRef} geometry={sky.beaconGeo}>
        <pointsMaterial
          map={getGlowTexture()}
          color="#67E8F9"
          size={3.2}
          sizeAttenuation
          transparent
          opacity={0.8}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </>
  )
}

export default function CampusWorld({ playerRef }) {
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
      <fog attach="fog" args={[FOG_COLOR, FOG_NEAR, FOG_FAR]} />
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

      <Skyline />

      <Motes />
      <DataParticles />
      <SkyStructures />
    </>
  )
}