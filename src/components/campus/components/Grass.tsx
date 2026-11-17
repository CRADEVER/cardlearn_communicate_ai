import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry } from '../lib/layout'
import { sharedEnv } from '../lib/env'

const BLADES = 18000
const FIELD = 60
const HEIGHT = 0.85
const WIDTH = 0.06

const Grass = () => {
  const ref = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(WIDTH, HEIGHT)
    geo.translate(0, HEIGHT / 2, 0)
    return geo
  }, [])

  const { positions, rotations, scales } = useMemo(() => {
    const rnd = mulberry(42)
    const positions = new Float32Array(BLADES * 3)
    const rotations = new Float32Array(BLADES * 3)
    const scales = new Float32Array(BLADES)

    for (let i = 0; i < BLADES; i++) {
      const r = Math.sqrt(rnd()) * FIELD
      const theta = rnd() * Math.PI * 2
      positions[i * 3] = Math.cos(theta) * r
      positions[i * 3 + 1] = 0
      positions[i * 3 + 2] = Math.sin(theta) * r

      rotations[i * 3] = (rnd() - 0.5) * 0.3
      rotations[i * 3 + 1] = 0
      rotations[i * 3 + 2] = theta + (rnd() - 0.5) * 0.4

      scales[i] = 0.7 + rnd() * 0.6
    }
    return { positions, rotations, scales }
  }, [])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return

    const t = clock.elapsedTime
    const wind = sharedEnv.wind
    const env = sharedEnv

    for (let i = 0; i < BLADES; i++) {
      dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      dummy.rotation.set(rotations[i * 3], rotations[i * 3 + 1], rotations[i * 3 + 2])
      
      // Wind sway
      const sway = Math.sin(t * 1.5 + positions[i * 3] * 0.1) * 0.15 * wind
      dummy.rotation.z += sway
      
      dummy.scale.setScalar(scales[i])
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true

    // Color based on environment
    const baseColor = new THREE.Color('#4a7c3e')
    const nightTint = new THREE.Color('#2a4a2e')
    const material = mesh.material as THREE.MeshStandardMaterial
    material.color.copy(baseColor).lerp(nightTint, env.night * 0.5)
  })

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, BLADES]} castShadow receiveShadow>
      <meshStandardMaterial
        color="#4a7c3e"
        side={THREE.DoubleSide}
        roughness={0.9}
      />
    </instancedMesh>
  )
}

export default Grass
