'use client';

import type { CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { PauseCircle } from 'lucide-react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

const ThreeViewportCanvas = dynamic(
  () => import('@/src/components/three/ThreeViewportCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full bg-slate-100 animate-pulse" />
    ),
  }
);

interface Stage3DColumnProps {
  scenario: CurriculumScenario;
  sessionState: SessionState;
  isAiSpeaking?: boolean;
  widthPercent?: number;
  isResizing?: boolean;
  practicedVocabulary?: string[];
}

export default function Stage3DColumn({
  scenario,
  sessionState,
  isAiSpeaking = false,
  widthPercent = 30,
  isResizing = false,
}: Stage3DColumnProps) {
  const isPausedByA3 =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';

  return (
    <section
      aria-label="Mô hình 3D"
      style={{ '--stage-w': `${widthPercent}%` } as CSSProperties}
      className="relative w-full lg:w-[var(--stage-w)] h-44 sm:h-52 lg:h-full shrink-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-sm"
    >
      <div className={`absolute inset-0 ${isResizing ? 'pointer-events-none' : ''}`}>
        <ThreeViewportCanvas
          scenario={scenario}
          sessionState={sessionState}
          isAiSpeaking={isAiSpeaking}
        />
      </div>

      {isPausedByA3 && (
        <div className="pointer-events-none relative z-10 p-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white/95 backdrop-blur px-2.5 py-1 text-rose-700 shadow-sm">
            <PauseCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            <span className="text-xs font-bold">Tạm dừng</span>
          </div>
        </div>
      )}
    </section>
  );
}
