'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ScenarioModelConfig } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';
import {
  AvatarAnimationController,
  mapSessionStateToAvatarState,
  type AvatarAnimState,
  type ProceduralRigHandles,
} from './AvatarAnimationController';

interface CharacterStageRigProps {
  modelConfig: ScenarioModelConfig;
  accentColor: string;
  sessionState: SessionState;
  isAiSpeaking?: boolean;
  pointer: { x: number; y: number };
  onInspectionReady?: (info: {
    usingFallback: boolean;
    hasMouthMorphs: boolean;
    clipCount: number;
  }) => void;
}

interface LoadedGLB {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

function applyWesternStylizedMaterialOverride(
  root: THREE.Object3D,
  dimmed: boolean
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if ('roughness' in std) {
        std.roughness = 0.58;
        std.metalness = 0.08;
        std.envMapIntensity = dimmed ? 0.35 : 0.75;
      }
      if ('emissiveIntensity' in std && dimmed) {
        std.emissiveIntensity = Math.min(std.emissiveIntensity, 0.15);
      }
    }
  });
}

export default function CharacterStageRig({
  modelConfig,
  accentColor,
  sessionState,
  isAiSpeaking = false,
  pointer,
  onInspectionReady,
}: CharacterStageRigProps) {
  const [loadedGltf, setLoadedGltf] = useState<LoadedGLB | null>(null);
  const [useFallback, setUseFallback] = useState(true);

  const controllerRef = useRef<AvatarAnimationController | null>(null);
  const proceduralRootRef = useRef<THREE.Group>(null);
  const proceduralTorsoRef = useRef<THREE.Group>(null);
  const proceduralHeadRef = useRef<THREE.Group>(null);
  const proceduralMouthRef = useRef<THREE.Mesh>(null);
  const proceduralLeftArmRef = useRef<THREE.Mesh>(null);
  const proceduralRightArmRef = useRef<THREE.Mesh>(null);
  const leftEyelidRef = useRef<THREE.Mesh>(null);
  const rightEyelidRef = useRef<THREE.Mesh>(null);
  const speakingRingRef = useRef<THREE.Mesh>(null);

  const effectiveSessionState: SessionState = isAiSpeaking
    ? 'A1_SPEAKING'
    : sessionState === 'A1_SPEAKING'
      ? 'IDLE'
      : sessionState;
  const animState = mapSessionStateToAvatarState(effectiveSessionState);
  const isSpeaking = animState === 'speaking';
  const isPaused =
    effectiveSessionState === 'PAUSED_BY_A3' ||
    effectiveSessionState === 'A3_EXPLAINING';

  // Load .glb safely if present in /public/models, otherwise use procedural fallback
  useEffect(() => {
    let cancelled = false;
    setLoadedGltf(null);
    setUseFallback(true);

    const modelPath = modelConfig.modelPath;
    if (!modelPath) return;

    fetch(modelPath, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok || cancelled) return;
        const loader = new GLTFLoader();
        loader.load(
          modelPath,
          (gltf) => {
            if (cancelled) return;
            applyWesternStylizedMaterialOverride(gltf.scene, false);
            setLoadedGltf({
              scene: gltf.scene,
              animations: gltf.animations ?? [],
            });
            setUseFallback(false);
          },
          undefined,
          () => {
            if (!cancelled) setUseFallback(true);
          }
        );
      })
      .catch(() => {
        if (!cancelled) setUseFallback(true);
      });

    return () => {
      cancelled = true;
    };
  }, [modelConfig.modelPath]);

  // Build AvatarAnimationController for either loaded GLB or procedural avatar
  useEffect(() => {
    controllerRef.current?.dispose();
    controllerRef.current = null;

    const preferredClips: Partial<Record<AvatarAnimState, string>> | undefined =
      modelConfig.animations
        ? {
            idle: modelConfig.animations.idle,
            listening: modelConfig.animations.listening,
            speaking: modelConfig.animations.speaking,
            paused: modelConfig.animations.paused,
          }
        : undefined;

    if (!useFallback && loadedGltf) {
      const ctrl = new AvatarAnimationController(
        loadedGltf.scene,
        loadedGltf.animations,
        preferredClips
      );
      controllerRef.current = ctrl;
      onInspectionReady?.({
        usingFallback: false,
        hasMouthMorphs: ctrl.inspection.hasMouthMorphs,
        clipCount: ctrl.inspection.clipNames.length,
      });
      return () => ctrl.dispose();
    }

    if (useFallback && proceduralRootRef.current) {
      const handles: ProceduralRigHandles = {
        root: proceduralRootRef.current,
        torso: proceduralTorsoRef.current ?? undefined,
        head: proceduralHeadRef.current ?? undefined,
        mouth: proceduralMouthRef.current ?? undefined,
        leftArm: proceduralLeftArmRef.current ?? undefined,
        rightArm: proceduralRightArmRef.current ?? undefined,
        leftEyelid: leftEyelidRef.current ?? undefined,
        rightEyelid: rightEyelidRef.current ?? undefined,
      };
      const ctrl = new AvatarAnimationController(
        proceduralRootRef.current,
        [],
        preferredClips,
        handles
      );
      controllerRef.current = ctrl;
      onInspectionReady?.({
        usingFallback: true,
        hasMouthMorphs: false,
        clipCount: 0,
      });
      return () => ctrl.dispose();
    }
  }, [loadedGltf, modelConfig.animations, onInspectionReady, useFallback]);

  // Sync state & pointer into controller
  useEffect(() => {
    controllerRef.current?.setState(animState);
  }, [animState]);

  useEffect(() => {
    if (!useFallback && loadedGltf) {
      applyWesternStylizedMaterialOverride(loadedGltf.scene, isPaused);
    }
  }, [isPaused, loadedGltf, useFallback]);

  const jacketColor = useMemo(() => {
    return isPaused ? '#475569' : '#1E3366';
  }, [isPaused]);

  const accentHex = useMemo(
    () => (isPaused ? '#F59E0B' : accentColor || '#38BDF8'),
    [accentColor, isPaused]
  );

  useFrame((state, delta) => {
    controllerRef.current?.setPointerTarget(pointer.x, pointer.y);
    controllerRef.current?.update(delta);

    if (speakingRingRef.current) {
      const t = state.clock.elapsedTime;
      const targetScale = isSpeaking ? 1 + Math.sin(t * 7) * 0.08 : 0.92;
      speakingRingRef.current.scale.setScalar(
        THREE.MathUtils.lerp(speakingRingRef.current.scale.x, targetScale, 0.18)
      );
      const mat = speakingRingRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = THREE.MathUtils.lerp(
        mat.opacity,
        isSpeaking ? 0.85 : isPaused ? 0.45 : 0.2,
        0.15
      );
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Ground Speaking / Status Indicator Ring */}
      <mesh
        ref={speakingRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
      >
        <ringGeometry args={[0.52, 0.6, 48]} />
        <meshStandardMaterial
          color={isSpeaking ? '#EC4899' : accentHex}
          emissive={isSpeaking ? '#EC4899' : accentHex}
          emissiveIntensity={isSpeaking ? 1.25 : 0.45}
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>

      {!useFallback && loadedGltf ? (
        <primitive object={loadedGltf.scene} position={[0, 0, 0]} />
      ) : (
        /* Procedural Western-Stylized 3D Character Fallback */
        <group ref={proceduralRootRef} position={[0, 0, 0]}>
          <group ref={proceduralTorsoRef}>
            {/* Torso / Tailored Jacket */}
            <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.25, 0.44, 12, 24]} />
              <meshStandardMaterial
                color={jacketColor}
                roughness={0.58}
                metalness={0.08}
              />
            </mesh>

            {/* Barista Apron / Vest Accent */}
            {modelConfig.characterName.toLowerCase() === 'liam' && (
              <mesh position={[0, 0.62, 0.16]} castShadow receiveShadow>
                <boxGeometry args={[0.34, 0.48, 0.16]} />
                <meshStandardMaterial
                  color={isPaused ? '#57534E' : '#78350F'}
                  roughness={0.72}
                />
              </mesh>
            )}

            {/* Left & Right Shoulders / Arms */}
            <mesh
              ref={proceduralLeftArmRef}
              position={[-0.31, 0.72, 0]}
              rotation={[0, 0, 0.14]}
              castShadow
              receiveShadow
            >
              <capsuleGeometry args={[0.075, 0.36, 8, 16]} />
              <meshStandardMaterial color={jacketColor} roughness={0.58} metalness={0.08} />
            </mesh>
            <mesh
              ref={proceduralRightArmRef}
              position={[0.31, 0.72, 0]}
              rotation={[0, 0, -0.14]}
              castShadow
              receiveShadow
            >
              <capsuleGeometry args={[0.075, 0.36, 8, 16]} />
              <meshStandardMaterial color={jacketColor} roughness={0.58} metalness={0.08} />
            </mesh>

            {/* Shirt Collar Accent */}
            <mesh position={[0, 1.0, 0.14]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.22, 0.12, 0.1]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
            </mesh>
          </group>

          {/* Neck */}
          <mesh position={[0, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.1, 0.18, 18]} />
            <meshStandardMaterial color="#F1C7A5" roughness={0.52} />
          </mesh>

          {/* Head Group (animated by AvatarAnimationController) */}
          <group ref={proceduralHeadRef} position={[0, 1.32, 0]}>
            {/* Stylized Cranium */}
            <mesh castShadow receiveShadow>
              <sphereGeometry args={[0.22, 28, 28]} />
              <meshStandardMaterial
                color={isPaused ? '#D6B196' : '#F3C9A8'}
                roughness={0.5}
                metalness={0.04}
              />
            </mesh>

            {/* Stylized Western Hair Cap */}
            <mesh position={[0, 0.08, -0.02]} castShadow>
              <sphereGeometry args={[0.228, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color="#3B2A22" roughness={0.68} />
            </mesh>

            {/* Nose Bridge */}
            <mesh position={[0, -0.01, 0.21]} castShadow>
              <capsuleGeometry args={[0.022, 0.04, 8, 12]} />
              <meshStandardMaterial color="#E5B38E" roughness={0.5} />
            </mesh>

            {/* Left Eye + Blinking Eyelid */}
            <group position={[-0.075, 0.03, 0.185]}>
              <mesh>
                <sphereGeometry args={[0.032, 16, 16]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0, 0.022]}>
                <sphereGeometry args={[0.016, 12, 12]} />
                <meshStandardMaterial color="#1E3A5F" roughness={0.2} />
              </mesh>
              <mesh ref={leftEyelidRef} position={[0, 0.015, 0.025]} scale={[1, 0.08, 1]}>
                <boxGeometry args={[0.07, 0.06, 0.02]} />
                <meshStandardMaterial color="#E5B38E" roughness={0.55} />
              </mesh>
            </group>

            {/* Right Eye + Blinking Eyelid */}
            <group position={[0.075, 0.03, 0.185]}>
              <mesh>
                <sphereGeometry args={[0.032, 16, 16]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0, 0.022]}>
                <sphereGeometry args={[0.016, 12, 12]} />
                <meshStandardMaterial color="#1E3A5F" roughness={0.2} />
              </mesh>
              <mesh ref={rightEyelidRef} position={[0, 0.015, 0.025]} scale={[1, 0.08, 1]}>
                <boxGeometry args={[0.07, 0.06, 0.02]} />
                <meshStandardMaterial color="#E5B38E" roughness={0.55} />
              </mesh>
            </group>

            {/* Animated Mouth */}
            <mesh
              ref={proceduralMouthRef}
              position={[0, -0.095, 0.195]}
              scale={[1, 0.35, 1]}
            >
              <capsuleGeometry args={[0.024, 0.04, 8, 12]} />
              <meshStandardMaterial color="#9F3F3F" roughness={0.45} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}
