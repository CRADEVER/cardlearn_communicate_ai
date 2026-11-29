'use client';

import dynamic from 'next/dynamic';
import { PauseCircle, Sparkles, User } from 'lucide-react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

const ThreeViewportCanvas = dynamic(
  () => import('@/src/components/three/ThreeViewportCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-charcoal-900 text-xs text-pink-200">
        Initializing 3D Stage…
      </div>
    ),
  }
);

interface Stage3DColumnProps {
  scenario: CurriculumScenario;
  sessionState: SessionState;
}

export default function Stage3DColumn({
  scenario,
  sessionState,
}: Omit<Stage3DColumnProps, 'onSelectDemoState'>) {
  const { modelConfig, backgroundConfig } = scenario;
  const isPausedByA3 =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';

  return (
    <section
      aria-label="3D Character Stage"
      className="relative w-full lg:w-[32%] h-60 lg:h-full shrink-0 overflow-hidden border-b lg:border-b-0 lg:border-r border-purple-200 bg-charcoal-900"
    >
      {/* Full-bleed 3D Canvas */}
      <div className="absolute inset-0">
        <ThreeViewportCanvas scenario={scenario} sessionState={sessionState} />
      </div>

      {/* Top Overlay Badge: Scenario Title, 3D Character Name, Environment Preset */}
      <div className="pointer-events-none relative z-10 p-3 flex flex-col gap-2">
        <div className="rounded-xl border border-purple-300/20 bg-charcoal-900/75 backdrop-blur-md px-3 py-2 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-pink-200">
              Active Scenario
            </span>
            <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-medium text-purple-200">
              {scenario.level}
            </span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white truncate">
            {scenario.title}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-pink-100">
            <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 px-2 py-0.5">
              <User className="h-3 w-3 text-pink-300" />
              {modelConfig.characterName}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 px-2 py-0.5">
              <Sparkles className="h-3 w-3 text-pink-300" />
              {backgroundConfig.preset}
            </span>
          </div>
        </div>

        {/* Clear Paused Cue when A3 is active */}
        {isPausedByA3 && (
          <div className="rounded-xl border border-pink-400/70 bg-pink-950/80 backdrop-blur-md px-3 py-1.5 text-pink-100 flex items-center gap-2 shadow-sm">
            <PauseCircle className="h-4 w-4 text-pink-400 shrink-0 animate-pulse" />
            <span className="text-xs font-semibold">
              Conversation Paused — Tutor A3 Active
            </span>
          </div>
        )}
      </div>

      {/* Bottom Overlay: Goal */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-3">
        <div className="rounded-xl border border-purple-300/20 bg-charcoal-900/75 backdrop-blur-sm px-3 py-2">
          <p className="text-[11px] text-pink-200 line-clamp-2">
            <span className="font-semibold text-white">Goal:</span>{' '}
            {scenario.objective}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {scenario.targetVocabulary.slice(0, 3).map((vocab) => (
              <span
                key={vocab}
                className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200"
              >
                {vocab}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
