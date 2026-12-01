'use client';

import type { CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { Check, PauseCircle } from 'lucide-react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

const ThreeViewportCanvas = dynamic(
  () => import('@/src/components/three/ThreeViewportCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-charcoal-900 text-xs font-medium text-purple-200">
        Initializing 3D Stage…
      </div>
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
  widthPercent = 32,
  isResizing = false,
  practicedVocabulary = [],
}: Stage3DColumnProps) {
  const { modelConfig, backgroundConfig } = scenario;
  const isPausedByA3 =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';
  const practicedSet = new Set(practicedVocabulary.map((v) => v.toLowerCase()));

  return (
    <section
      aria-label="3D Character Stage"
      style={{ '--stage-w': `${widthPercent}%` } as CSSProperties}
      className="relative w-full lg:w-[var(--stage-w)] h-56 sm:h-64 lg:h-full shrink-0 overflow-hidden rounded-3xl border border-purple-500/30 bg-charcoal-900 shadow-2xl"
    >
      {/* Full-bleed 3D Canvas */}
      <div className={`absolute inset-0 ${isResizing ? 'pointer-events-none' : ''}`}>
        <ThreeViewportCanvas
          scenario={scenario}
          sessionState={sessionState}
          isAiSpeaking={isAiSpeaking}
        />
      </div>

      {/* Top Overlay HUD */}
      <div className="pointer-events-none relative z-10 p-3.5 flex flex-col gap-2.5">
        <div className="rounded-2xl border border-purple-400/25 bg-charcoal-950/80 backdrop-blur-md px-3.5 py-2.5 text-charcoal-50 shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-pink-300">
            <span>Active Scenario</span>
            <span aria-hidden="true" className="text-charcoal-400">·</span>
            <span className="text-purple-200">{scenario.level}</span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white truncate">
            {scenario.title}
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-charcoal-300 truncate">
            <span className="text-charcoal-100 font-medium">
              {modelConfig.characterName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">
              {backgroundConfig.preset.replace(/_/g, ' ')}
            </span>
          </div>
          <p
            className="mt-1 text-[11px] text-purple-200/90 truncate"
            title={`AI: ${scenario.aiRole} | You: ${scenario.userRole}`}
          >
            <span className="text-pink-300 font-medium">You:</span> {scenario.userRole}
          </p>
        </div>

        {/* Clear Paused Alert when A3 intervenes */}
        {isPausedByA3 && (
          <div className="rounded-2xl border border-pink-400/70 bg-pink-950/90 backdrop-blur-md px-3.5 py-2 text-pink-100 flex items-center gap-2.5 shadow-lg">
            <PauseCircle className="h-4 w-4 text-pink-400 shrink-0" />
            <span className="text-xs font-semibold">
              Conversation Paused — Tutor A3 Active
            </span>
          </div>
        )}
      </div>

      {/* Bottom Overlay: Target Vocabulary Progress */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3">
        <div className="rounded-2xl border border-purple-400/25 bg-charcoal-950/80 backdrop-blur-md px-3 py-1.5 shadow-lg">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-purple-200">
            {scenario.targetVocabulary.slice(0, 3).map((phrase, idx) => {
              const used = practicedSet.has(phrase.toLowerCase());
              return (
                <span
                  key={phrase}
                  className={`inline-flex items-center gap-1 ${
                    used ? 'text-pink-300 font-semibold' : 'text-purple-200'
                  }`}
                >
                  {used && <Check className="h-3 w-3 text-pink-400" />}
                  <span>{phrase}</span>
                  {idx < Math.min(scenario.targetVocabulary.length, 3) - 1 && (
                    <span className="text-charcoal-500 ml-1">·</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
