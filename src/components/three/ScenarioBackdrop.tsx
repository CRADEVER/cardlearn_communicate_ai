'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type {
  BackgroundPreset,
  ScenarioBackgroundConfig,
} from '@/src/data/curriculum';

interface ScenarioBackdropProps {
  backgroundConfig: ScenarioBackgroundConfig;
  isPaused: boolean;
}

const PRESET_PALETTES: Record<
  BackgroundPreset,
  { bg: string; floor: string; propA: string; propB: string }
> = {
  cozy_cafe: {
    bg: '#1E1612',
    floor: '#3B281E',
    propA: '#7C4D33',
    propB: '#D97706',
  },
  city_street: {
    bg: '#111C2D',
    floor: '#1E293B',
    propA: '#334155',
    propB: '#38BDF8',
  },
  modern_classroom: {
    bg: '#142033',
    floor: '#273549',
    propA: '#475569',
    propB: '#60A5FA',
  },
  cyber_campus: {
    bg: '#0E122B',
    floor: '#1A1F42',
    propA: '#312E81',
    propB: '#8B5CF6',
  },
  studio_stage: {
    bg: '#111827',
    floor: '#1F2937',
    propA: '#374151',
    propB: '#10B981',
  },
};

export default function ScenarioBackdrop({
  backgroundConfig,
  isPaused,
}: ScenarioBackdropProps) {
  const { scene } = useThree();
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.SpotLight>(null);
  const bgColorRef = useRef(new THREE.Color('#142033'));

  const palette = useMemo(
    () => PRESET_PALETTES[backgroundConfig.preset] ?? PRESET_PALETTES.studio_stage,
    [backgroundConfig.preset]
  );

  const targetBgColor = useMemo(() => new THREE.Color(palette.bg), [palette.bg]);
  const targetAccentColor = useMemo(
    () => new THREE.Color(backgroundConfig.accentLight || palette.propB),
    [backgroundConfig.accentLight, palette.propB]
  );

  // Optional .hdr environment map loader (gracefully skipped if asset is absent)
  useEffect(() => {
    let cancelled = false;
    const envPath = backgroundConfig.envPath;
    if (!envPath) return;

    fetch(envPath, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok || cancelled) return;
        const loader = new RGBELoader();
        loader.load(
          envPath,
          (texture) => {
            if (cancelled) {
              texture.dispose();
              return;
            }
            texture.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = texture;
          },
          undefined,
          () => {
            // Silently keep procedural 3-point lighting if HDR fails
          }
        );
      })
      .catch(() => {
        // Offline / missing asset fallback
      });

    return () => {
      cancelled = true;
    };
  }, [backgroundConfig.envPath, scene]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    bgColorRef.current.lerp(targetBgColor, dt * 3.5);
    scene.background = bgColorRef.current;

    const dimFactor = isPaused ? 0.55 : 1.0;

    if (keyLightRef.current) {
      keyLightRef.current.intensity = THREE.MathUtils.lerp(
        keyLightRef.current.intensity,
        2.2 * dimFactor,
        dt * 4
      );
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = THREE.MathUtils.lerp(
        fillLightRef.current.intensity,
        0.95 * dimFactor,
        dt * 4
      );
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.lerp(targetAccentColor, dt * 4);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(
        rimLightRef.current.intensity,
        2.8 * (isPaused ? 0.65 : 1),
        dt * 4
      );
    }
  });

  return (
    <>
      <fog attach="fog" args={[palette.bg, 4.5, 11]} />

      {/* 3-Point Western Animated Film Lighting Setup */}
      <ambientLight intensity={isPaused ? 0.25 : 0.38} color="#E2E8F0" />

      {/* Warm Key Light */}
      <directionalLight
        ref={keyLightRef}
        position={[3.2, 4.2, 3.8]}
        intensity={2.2}
        color="#FFF1DC"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Cool Fill Light */}
      <directionalLight
        ref={fillLightRef}
        position={[-3.5, 2.2, 2.8]}
        intensity={0.95}
        color="#B8D4FF"
      />

      {/* Strong Rim Light */}
      <spotLight
        ref={rimLightRef}
        position={[-1.4, 3.8, -3.4]}
        intensity={2.8}
        angle={0.65}
        penumbra={0.8}
        color={backgroundConfig.accentLight}
      />

      {/* Stylized Stage Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[6.5, 48]} />
        <meshStandardMaterial color={palette.floor} roughness={0.82} metalness={0.08} />
      </mesh>

      {/* Scenario-Specific Procedural 3D Backdrop Props */}
      {backgroundConfig.preset === 'cozy_cafe' && (
        <group position={[0, 0, -1.8]}>
          {/* Café counter & warm pendant */}
          <mesh position={[-1.35, 0.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 1.1, 0.65]} />
            <meshStandardMaterial color={palette.propA} roughness={0.75} />
          </mesh>
          <mesh position={[1.25, 1.45, -0.2]}>
            <cylinderGeometry args={[0.18, 0.28, 0.22, 20]} />
            <meshStandardMaterial
              color={palette.propB}
              emissive={palette.propB}
              emissiveIntensity={0.45}
              roughness={0.4}
            />
          </mesh>
        </group>
      )}

      {backgroundConfig.preset === 'city_street' && (
        <group position={[0, 0, -2.4]}>
          <mesh position={[-1.6, 1.3, 0]} castShadow>
            <boxGeometry args={[0.95, 2.6, 0.95]} />
            <meshStandardMaterial color={palette.propA} roughness={0.7} />
          </mesh>
          <mesh position={[1.55, 1.65, -0.3]} castShadow>
            <boxGeometry args={[1.05, 3.3, 0.95]} />
            <meshStandardMaterial color="#1E293B" roughness={0.68} />
          </mesh>
          <mesh position={[0.95, 1.9, 0.35]}>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshStandardMaterial
              color={palette.propB}
              emissive={palette.propB}
              emissiveIntensity={0.9}
            />
          </mesh>
        </group>
      )}

      {backgroundConfig.preset === 'modern_classroom' && (
        <group position={[0, 0, -2.1]}>
          {/* Whiteboard frame */}
          <mesh position={[0, 1.55, 0]} receiveShadow>
            <boxGeometry args={[2.9, 1.35, 0.08]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.45} />
          </mesh>
          <mesh position={[-1.4, 0.4, 0.45]} castShadow>
            <boxGeometry args={[0.9, 0.8, 0.55]} />
            <meshStandardMaterial color={palette.propA} roughness={0.65} />
          </mesh>
        </group>
      )}

      {backgroundConfig.preset === 'cyber_campus' && (
        <group position={[0, 0, -2.2]}>
          <mesh position={[-1.45, 1.35, 0]}>
            <torusGeometry args={[0.55, 0.04, 16, 48]} />
            <meshStandardMaterial
              color={palette.propB}
              emissive={palette.propB}
              emissiveIntensity={0.75}
            />
          </mesh>
          <mesh position={[1.4, 1.15, -0.3]} rotation={[0.2, -0.4, 0]}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial
              color={palette.propA}
              metalness={0.35}
              roughness={0.35}
            />
          </mesh>
        </group>
      )}

      {backgroundConfig.preset === 'studio_stage' && (
        <group position={[0, 0, -2.0]}>
          <mesh position={[0, 1.4, -0.4]} rotation={[0, 0, 0]}>
            <ringGeometry args={[1.15, 1.24, 48]} />
            <meshStandardMaterial
              color={palette.propB}
              emissive={palette.propB}
              emissiveIntensity={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}
    </>
  );
}
