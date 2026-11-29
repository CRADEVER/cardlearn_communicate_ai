'use client';

import dynamic from 'next/dynamic';
import { PauseCircle, SlidersHorizontal, Sparkles, User } from 'lucide-react';
import { useState } from 'react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

const ThreeViewportCanvas = dynamic(
  () => import('@/src/components/three/ThreeViewportCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-navy-950 text-xs text-slate-300">
        Initializing 3D Stage…
      </div>
    ),
  }
);

interface Stage3DColumnProps {
  scenario: CurriculumScenario;
  sessionState: SessionState;
  onSelectDemoState: (state: SessionState) => void;
}

const DEMO_STATES: { state: SessionState; shortLabel: string }[] = [
  { state: 'IDLE', shortLabel: 'IDLE' },
  { state: 'LISTENING', shortLabel: 'LISTEN' },
  { state: 'A2_ANALYZING', shortLabel: 'A2' },
  { state: 'A1_SPEAKING', shortLabel: 'A1 SPEAK' },
  { state: 'PAUSED_BY_A3', shortLabel: 'PAUSED' },
  { state: 'A3_EXPLAINING', shortLabel: 'A3' },
  { state: 'RESUMING', shortLabel: 'RESUME' },
];

export default function Stage3DColumn({
  scenario,
  sessionState,
  onSelectDemoState,
}: Stage3DColumnProps) {
  const [showDemoSwitcher, setShowDemoSwitcher] = useState(false);
  const { modelConfig, backgroundConfig } = scenario;
  const isPausedByA3 =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';

  return (
    <section
      aria-label="3D Character Stage"
      className="relative w-full lg:w-[32%] h-60 lg:h-full shrink-0 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200 bg-navy-950"
    >
      {/* Full-bleed 3D Canvas */}
      <div className="absolute inset-0">
        <ThreeViewportCanvas scenario={scenario} sessionState={sessionState} />
      </div>

      {/* Top Overlay Badge: Scenario Title, 3D Character Name, Environment Preset */}
      <div className="pointer-events-none relative z-10 p-3 flex flex-col gap-2">
        <div className="rounded-md border border-white/15 bg-navy-950/75 backdrop-blur-md px-3 py-2 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Active Scenario
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
              {scenario.level}
            </span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white truncate">
            {scenario.title}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5">
              <User className="h-3 w-3 text-sky-300" />
              {modelConfig.characterName}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {backgroundConfig.preset}
            </span>
          </div>
        </div>

        {/* Clear Paused Cue when A3 is active */}
        {isPausedByA3 && (
          <div className="rounded-md border border-amber-400/70 bg-amber-950/80 backdrop-blur-md px-3 py-1.5 text-amber-100 flex items-center gap-2 shadow-sm">
            <PauseCircle className="h-4 w-4 text-amber-400 shrink-0 animate-pulse" />
            <span className="text-xs font-semibold">
              Conversation Paused — Tutor A3 Active
            </span>
          </div>
        )}
      </div>

      {/* Bottom Overlay: Goal + Dev/Demo State Switcher */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-3 space-y-2">
        {showDemoSwitcher && (
          <div className="rounded-md border border-white/15 bg-navy-950/85 backdrop-blur-md p-2 shadow-lg">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                Demo State Switcher
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {sessionState}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {DEMO_STATES.map((item) => {
                const active = sessionState === item.state;
                return (
                  <button
                    key={item.state}
                    type="button"
                    onClick={() => onSelectDemoState(item.state)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="rounded-md border border-white/10 bg-navy-950/75 backdrop-blur-sm px-3 py-2 flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-slate-300 line-clamp-2">
              <span className="font-semibold text-white">Goal:</span>{' '}
              {scenario.objective}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {scenario.targetVocabulary.slice(0, 3).map((vocab) => (
                <span
                  key={vocab}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200"
                >
                  {vocab}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDemoSwitcher((prev) => !prev)}
            title="Toggle Demo State Switcher"
            className={`inline-flex h-7 shrink-0 items-center gap-1 rounded border px-2 text-[10px] font-semibold transition-colors ${
              showDemoSwitcher
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Demo</span>
          </button>
        </div>
      </div>
    </section>
  );
}
