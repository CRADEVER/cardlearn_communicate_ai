'use client';

import { RotateCcw } from 'lucide-react';
import {
  CURRICULUM_FOLDERS,
  type CurriculumScenario,
} from '@/src/data/curriculum';
import type { SessionState } from '@/types/workspace';

interface TopHeaderProps {
  activeScenario: CurriculumScenario;
  onSelectScenario: (scenarioId: string) => void;
  sessionState: SessionState;
  onResetSession: () => void;
}

const STATE_LABEL_MAP: Record<
  SessionState,
  { label: string; textClass: string; isLive: boolean; dotClass: string }
> = {
  IDLE: {
    label: 'Ready',
    textClass: 'text-charcoal-200',
    isLive: false,
    dotClass: 'bg-purple-400',
  },
  LISTENING: {
    label: 'Listening',
    textClass: 'text-pink-300',
    isLive: true,
    dotClass: 'bg-pink-500 animate-pulse',
  },
  A2_ANALYZING: {
    label: 'Analyzing',
    textClass: 'text-purple-300',
    isLive: true,
    dotClass: 'bg-purple-400 animate-pulse',
  },
  A1_SPEAKING: {
    label: 'A1 Speaking',
    textClass: 'text-purple-200',
    isLive: true,
    dotClass: 'bg-purple-400 animate-pulse',
  },
  PAUSED_BY_A3: {
    label: 'Paused for A3',
    textClass: 'text-pink-300',
    isLive: true,
    dotClass: 'bg-pink-500 animate-pulse',
  },
  A3_EXPLAINING: {
    label: 'A3 Explaining',
    textClass: 'text-pink-200',
    isLive: true,
    dotClass: 'bg-pink-400 animate-pulse',
  },
  RESUMING: {
    label: 'Resuming',
    textClass: 'text-purple-300',
    isLive: true,
    dotClass: 'bg-purple-400 animate-pulse',
  },
};

export default function TopHeader({
  activeScenario,
  onSelectScenario,
  sessionState,
  onResetSession,
}: TopHeaderProps) {
  const stateInfo = STATE_LABEL_MAP[sessionState];

  return (
    <header className="h-14 shrink-0 rounded-2xl border border-purple-500/30 bg-charcoal-900 px-4 flex items-center justify-between gap-4 shadow-lg">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-purple-600 to-pink-500 text-white flex items-center justify-center text-xs font-bold tracking-tight shrink-0 shadow-sm">
          CL
        </div>
        <h1 className="text-sm sm:text-base font-semibold tracking-tight text-charcoal-50 whitespace-nowrap truncate">
          CradLearn AI Tutor
        </h1>
      </div>

      {/* Zone 2: Scenario Selector */}
      <div className="flex items-center gap-2.5 min-w-0 max-w-md flex-1 justify-center">
        <label
          htmlFor="scenario-selector"
          className="text-xs font-medium text-charcoal-300 hidden xl:inline shrink-0 whitespace-nowrap"
        >
          Scenario
        </label>
        <select
          id="scenario-selector"
          value={activeScenario.scenarioId}
          onChange={(e) => onSelectScenario(e.target.value)}
          className="h-9 w-full max-w-xs rounded-xl border border-purple-400/35 bg-charcoal-800 px-3 text-xs font-medium text-charcoal-50 focus:border-pink-400 focus:bg-charcoal-950 focus:outline-none truncate transition-colors"
        >
          {CURRICULUM_FOLDERS.map((folder) => (
            <optgroup key={folder.id} label={folder.label}>
              {folder.scenarios.map((scenario) => (
                <option key={scenario.scenarioId} value={scenario.scenarioId}>
                  {scenario.title} ({scenario.level})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Zone 3: Live State & Reset Action */}
      <div className="flex items-center gap-4 shrink-0">
        <div
          className={`hidden sm:inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap ${stateInfo.textClass}`}
          aria-live="polite"
        >
          {stateInfo.isLive && (
            <span className={`h-2 w-2 rounded-full ${stateInfo.dotClass}`} />
          )}
          <span>{stateInfo.label}</span>
        </div>

        <button
          type="button"
          onClick={onResetSession}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-pink-400/40 bg-charcoal-800 px-3.5 text-xs font-semibold text-pink-100 hover:bg-pink-600 hover:border-pink-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </header>
  );
}
