'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';
import CharacterStageRig from './CharacterStageRig';
import ScenarioBackdrop from './ScenarioBackdrop';

function StageCameraRig() {
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(0, 1.22, 2.85);
    camera.lookAt(0, 1.02, 0);
    camera.updateProjectionMatrix();
  }, [camera]);

  return null;
}

interface ThreeViewportCanvasProps {
  scenario: CurriculumScenario;
  sessionState: SessionState;
}

export default function ThreeViewportCanvas({
  scenario,
  sessionState,
}: ThreeViewportCanvasProps) {
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const isPaused =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';

  return (
    <div
      className="h-full w-full"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        setPointer({ x: nx, y: ny });
      }}
      onPointerLeave={() => setPointer({ x: 0, y: 0 })}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.22, 2.85], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <StageCameraRig />
        <ScenarioBackdrop
          backgroundConfig={scenario.backgroundConfig}
          isPaused={isPaused}
        />
        <CharacterStageRig
          modelConfig={scenario.modelConfig}
          accentColor={scenario.backgroundConfig.accentLight}
          sessionState={sessionState}
          pointer={pointer}
        />
      </Canvas>
    </div>
  );
}
