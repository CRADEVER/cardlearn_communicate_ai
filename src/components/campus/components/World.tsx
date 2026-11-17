import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { KEY_DIR, computeEnv, sharedEnv, type Env } from '../lib/env'
import { outerRadius, treeSpots, type TreeSpot } from '../lib/layout'
import Grass from './Grass'
import { SakuraGrove, Petals } from './Sakura'

const SHADOW_MAP = 1024
const SHADOW_LIGHT_DIST = 100
const SHADOW_REFRESH_S = 0.5
const AMBIENT_FLOOR = 0.32
const HEMI_FLOOR = 0.26

const makeGlowTexture = () => {
  const S = 64
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(c)
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  return new THREE.CanvasTexture(c)
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uBot;
  uniform vec3 uSunCol;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uSunVis;
  uniform float uNight;
  uniform float uOver;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;

    float k = pow(smoothstep(-0.05, 0.75, y), 0.7);
    vec3 col = mix(mix(uBot, uMid, smoothstep(0.0, 0.5, k)), uTop, smoothstep(0.5, 1.0, k));
    col = mix(uBot, col, smoothstep(-0.2, 0.02, y));

    float sd = max(dot(d, uSunDir), 0.0);
    float sunVis = (1.0 - uOver * 0.85) * uSunVis;
    col += uSunCol * (pow(sd, 900.0) * 2.5 + pow(sd, 12.0) * 0.3 + pow(sd, 5.0) * 0.1 + pow(sd, 3.0) * 0.12) * sunVis;

    float md = dot(d, uMoonDir);
    float moonVis = uNight * (1.0 - uOver * 0.8);
    col = mix(col, vec3(0.95, 0.95, 0.85), smoothstep(0.9990, 0.9994, md) * moonVis);
    col += vec3(0.5, 0.6, 0.9) * pow(max(md, 0.0), 60.0) * 0.3 * moonVis;
    col += vec3(0.4, 0.5, 0.85) * pow(max(md, 0.0), 8.0) * 0.06 * moonVis;

    vec3 sp = d * 140.0;
    float h = hash(floor(sp));
    float star = step(0.975, h) * smoothstep(0.3, 0.0, length(fract(sp) - 0.5));
    star *= 0.55 + 0.45 * sin(uTime * 2.5 + h * 80.0);
    col += vec3(0.9, 0.95, 1.0) * star * uNight * 1.4 * smoothstep(0.02, 0.25, y) * (1.0 - uOver);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

const Sky = ({ env }: { env: Env }) => {
  const ref = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uBot: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() },
      uSunVis: { value: 1 },
      uNight: { value: 0 },
      uOver: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  )

  useFrame(({ camera, clock }) => {
    const u = uniforms
    u.uTop.value.copy(env.top)
    u.uMid.value.copy(env.mid)
    u.uBot.value.copy(env.bot)
    u.uSunCol.value.copy(env.sun)
    u.uSunDir.value.copy(KEY_DIR)
    u.uMoonDir.value.copy(KEY_DIR)
    u.uSunVis.value = THREE.MathUtils.smoothstep(env.elev, -0.08, 0.06)
    u.uNight.value = env.night
    u.uOver.value = env.overcast
    u.uTime.value = clock.elapsedTime
    if (ref.current) ref.current.position.copy(camera.position)
  })

  return (
    <mesh ref={ref} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[240, 32, 16]} />
      <shaderMaterial
        args={[
          {
            uniforms,
            vertexShader: SKY_VERT,
            fragmentShader: SKY_FRAG,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
          },
        ]}
      />
    </mesh>
  )
}

const CLOUDS = 16
const PUFFS = 10
const CLOUD_PASTEL = new THREE.Color('#fff1f7')
const cloudDummy = new THREE.Object3D()
const wrapRange = (v: number, half: number) => ((((v + half) % (2 * half)) + 2 * half) % (2 * half)) - half

const Clouds = ({ env }: { env: Env }) => {
  const ref = useRef<THREE.InstancedMesh>(null)
  const tint = useMemo(() => new THREE.Color(), [])

  const clouds = useMemo(() => {
    const rnd = Math.random
    return Array.from({ length: CLOUDS }, () => ({
      x: (rnd() * 2 - 1) * 190,
      y: 55 + rnd() * 40,
      z: (rnd() * 2 - 1) * 190,
      speed: 0.5 + rnd() * 0.6,
      puffs: Array.from({ length: PUFFS }, () => ({
        ox: (rnd() - 0.5) * 32,
        oy: (rnd() - 0.3) * 6,
        oz: (rnd() - 0.5) * 20,
        sx: 11 + rnd() * 11,
        sy: 4.5 + rnd() * 3.5,
        sz: 9 + rnd() * 8,
      })),
    }))
  }, [])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const c = new THREE.Color()
    clouds.forEach((cl, ci) =>
      cl.puffs.forEach((p, pi) => {
        const shade = 0.8 + Math.min(Math.max(p.oy + 1.5, 0) / 6, 1) * 0.2
        m.setColorAt(ci * PUFFS + pi, c.setRGB(shade, shade, shade))
      })
    )
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [clouds])

  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const t = clock.elapsedTime
    const drift = THREE.MathUtils.clamp(env.wind, 0.5, 1.2)
    const visible = Math.max(2, Math.round(env.cloud * CLOUDS * (1 - env.night * 0.6)))
    m.count = visible * PUFFS
    for (let c = 0; c < visible; c++) {
      const cl = clouds[c]
      const cx = wrapRange(cl.x + t * cl.speed * drift, 200)
      for (let p = 0; p < PUFFS; p++) {
        const pf = cl.puffs[p]
        cloudDummy.position.set(cx + pf.ox, cl.y + pf.oy, cl.z + pf.oz)
        cloudDummy.scale.set(pf.sx, pf.sy, pf.sz)
        cloudDummy.updateMatrix()
        m.setMatrixAt(c * PUFFS + p, cloudDummy.matrix)
      }
    }
    m.instanceMatrix.needsUpdate = true

    tint.copy(env.amb).multiplyScalar(0.55 + env.sunI * 0.3).lerp(CLOUD_PASTEL, env.pastel * 0.55)
    const material = m.material as THREE.MeshBasicMaterial
    material.color.copy(tint)
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, CLOUDS * PUFFS]} frustumCulled={false}>
      <sphereGeometry args={[1, 12, 9]} />
      <meshBasicMaterial fog={false} toneMapped={false} />
    </instancedMesh>
  )
}

const World = ({ artworkCount }: { artworkCount: number }) => {
  const weatherRef = useRef<any>(null)
  const env = useMemo(() => {
    computeEnv(sharedEnv, new Date(), null)
    return sharedEnv
  }, [])
  const spots = useMemo(() => treeSpots(artworkCount), [artworkCount])

  const ambRef = useRef<THREE.AmbientLight>(null)
  const hemiRef = useRef<THREE.HemisphereLight>(null)
  const keyRef = useRef<THREE.DirectionalLight>(null)
  const fogRef = useRef<any>(null)
  const acc = useRef(0)
  const shadowAcc = useRef(0)
  const gl = useThree((s) => s.gl)

  const shadowHalf = Math.ceil(outerRadius(artworkCount) + 26)

  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
  }, [gl, shadowHalf, spots])

  useFrame((_, delta) => {
    acc.current += delta
    if (acc.current > 1) {
      acc.current = 0
      computeEnv(env, new Date(), weatherRef.current)
    }

    if (ambRef.current) {
      ambRef.current.color.copy(env.amb)
      ambRef.current.intensity = Math.max(env.ambI * 0.6, AMBIENT_FLOOR) * env.fill
    }
    if (hemiRef.current) {
      hemiRef.current.color.copy(env.top).lerp(env.amb, 0.5)
      hemiRef.current.groundColor.copy(env.gnd).lerp(env.amb, 0.35)
      hemiRef.current.intensity = Math.max(env.ambI * 0.5, HEMI_FLOOR) * env.fill
    }
    if (keyRef.current) {
      keyRef.current.color.copy(env.lightColor)
      keyRef.current.intensity = env.keyI
    }

    shadowAcc.current += delta
    if (shadowAcc.current > SHADOW_REFRESH_S) {
      shadowAcc.current = 0
      gl.shadowMap.needsUpdate = true
    }

    if (fogRef.current) {
      fogRef.current.color.copy(env.fog)
      fogRef.current.density = env.fogDen
    }
  })

  const KEY_POS = KEY_DIR.clone().multiplyScalar(SHADOW_LIGHT_DIST).toArray()

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={['#c4e6ff', 0.007]} />
      <ambientLight ref={ambRef} />
      <hemisphereLight ref={hemiRef} />
      <directionalLight
        ref={keyRef}
        position={KEY_POS}
        castShadow
        shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.05}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-shadowHalf, shadowHalf, shadowHalf, -shadowHalf, 5, SHADOW_LIGHT_DIST + shadowHalf * 1.6]}
        />
      </directionalLight>

      <Sky env={env} />
      <Clouds env={env} />
      <Grass />
      <SakuraGrove spots={spots} />
      <Petals spots={spots} env={env} />
    </>
  )
}

export default World
