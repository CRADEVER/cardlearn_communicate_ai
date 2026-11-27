'use client';

import { Box, Sparkles, User } from 'lucide-react';
import type { CurriculumScenario } from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

interface Stage3DColumnProps {
  scenario: CurriculumScenario;
  sessionState: SessionState;
}

export default function Stage3DColumn({
  scenario,
  sessionState,
}: Stage3DColumnProps) {
  const { modelConfig, backgroundConfig } = scenario;

  return (
    <section
      aria-label="3D Character Stage"
      className="relative w-full lg:w-[32%] h-56 lg:h-full shrink-0 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200 bg-navy-950 flex flex-col justify-between"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 28%, ${backgroundConfig.accentLight}28, transparent 58%), radial-gradient(circle at 80% 85%, ${backgroundConfig.primaryLight}1f, transparent 55%)`,
      }}
    >
      {/* Top Overlay Badge: Scenario Title, 3D Character Name, Environment Preset */}
      <div className="relative z-10 p-3 flex flex-col gap-2">
        <div className="rounded-md border border-white/15 bg-navy-950/75 backdrop-blur-md px-3 py-2 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Active Scenario
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
              {scenario.level}
            </span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white truncate">
            {scenario.title}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-200">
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
      </div>

      {/* Center 3D Canvas Placeholder (Ready for @react-three/fiber mount) */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 text-center">
        <div
          className={`h-24 w-24 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
            sessionState === 'A1_SPEAKING'
              ? 'border-emerald-400 bg-emerald-500/15 scale-105 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
              : sessionState === 'PAUSED_BY_A3'
              ? 'border-amber-400 bg-amber-500/15'
              : 'border-white/25 bg-white/5'
          }`}
        >
          <Box className="h-10 w-10 text-white/80" />
        </div>
        <p className="mt-3 text-xs font-medium text-slate-200">
          3D Stage Viewport ({modelConfig.style})
        </p>
        <p className="mt-0.5 text-[11px] text-slate-400 font-mono truncate max-w-full">
          {modelConfig.modelPath}
        </p>
      </div>

      {/* Bottom Stage Footer: Objective & Target Vocabulary */}
      <div className="relative z-10 p-3">
        <div className="rounded-md border border-white/10 bg-navy-950/70 backdrop-blur-sm px-3 py-2">
          <p className="text-[11px] text-slate-300 line-clamp-2">
            <span className="font-semibold text-white">Goal:</span>{' '}
            {scenario.objective}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {scenario.targetVocabulary.slice(0, 4).map((vocab) => (
              <span
                key={vocab}
                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200"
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
