import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry } from '../lib/layout'
import { sharedEnv, type Env } from '../lib/env'
import type { TreeSpot } from '../lib/layout'

const SakuraGrove = ({ spots }: { spots: TreeSpot[] }) => {
  const ref = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.15, 0.25, 2.5, 8), [])
  const foliageGeo = useMemo(() => new THREE.SphereGeometry(2.2, 12, 8), [])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return

    const env = sharedEnv
    const night = env.night

    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, 1.25, spot.z)
      dummy.rotation.set(0, spot.rot, 0)
      dummy.scale.setScalar(spot.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true

    // Foliage color changes with time
    const dayColor = new THREE.Color('#ffb7c5')
    const nightColor = new THREE.Color('#d4a5b5')
    const material = mesh.material as THREE.MeshStandardMaterial
    material.color.copy(dayColor).lerp(nightColor, night * 0.4)
  })

  return (
    <instancedMesh ref={ref} args={[foliageGeo, undefined, spots.length]} castShadow receiveShadow>
      <meshStandardMaterial color="#ffb7c5" roughness={0.9} />
    </instancedMesh>
  )
}

const Petals = ({ spots, env }: { spots: TreeSpot[]; env: Env }) => {
  const ref = useRef<THREE.Points>(null)
  const PETAL_COUNT = 400

  const { positions, velocities, phases } = useMemo(() => {
    const rnd = mulberry(123)
    const positions = new Float32Array(PETAL_COUNT * 3)
    const velocities = new Float32Array(PETAL_COUNT * 3)
    const phases = new Float32Array(PETAL_COUNT)

    for (let i = 0; i < PETAL_COUNT; i++) {
      positions[i * 3] = (rnd() - 0.5) * 50
      positions[i * 3 + 1] = rnd() * 15
      positions[i * 3 + 2] = (rnd() - 0.5) * 50

      velocities[i * 3] = (rnd() - 0.5) * 0.5
      velocities[i * 3 + 1] = -rnd() * 0.3 - 0.1
      velocities[i * 3 + 2] = (rnd() - 0.5) * 0.5

      phases[i] = rnd() * Math.PI * 2
    }
    return { positions, velocities, phases }
  }, [])

  useFrame(({ clock }, delta) => {
    const points = ref.current
    if (!points) return

    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const wind = env.wind

    const pos = points.geometry.attributes.position.array as Float32Array

    for (let i = 0; i < PETAL_COUNT; i++) {
      const phase = phases[i]
      
      positions[i * 3] += (velocities[i * 3] + wind * 0.3 + Math.sin(t + phase) * 0.2) * dt
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt
      positions[i * 3 + 2] += (velocities[i * 3 + 2] + Math.cos(t * 0.7 + phase) * 0.15) * dt

      // Wrap around
      if (positions[i * 3 + 1] < 0) {
        positions[i * 3 + 1] = 15
        positions[i * 3] = (Math.random() - 0.5) * 50
        positions[i * 3 + 2] = (Math.random() - 0.5) * 50
      }

      pos[i * 3] = positions[i * 3]
      pos[i * 3 + 1] = positions[i * 3 + 1]
      pos[i * 3 + 2] = positions[i * 3 + 2]
    }

    points.geometry.attributes.position.needsUpdate = true
  })

  const petalGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.15, 0.15)
    return geo
  }, [])

  return (
    <points ref={ref} geometry={petalGeo}>
      <pointsMaterial
        color="#ffcce0"
        size={0.15}
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}

export { SakuraGrove, Petals }
