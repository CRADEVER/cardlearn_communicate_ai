'use client';

import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';
import CharacterStageRig from './CharacterStageRig';
import ScenarioBackdrop from './ScenarioBackdrop';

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
        camera={{ position: [0, 1.32, 2.35], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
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
