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

const STATE_BADGE_MAP: Record<
  SessionState,
  { label: string; className: string; dotClass: string }
> = {
  IDLE: {
    label: 'IDLE',
    className: 'bg-purple-100 text-purple-700 border-purple-300',
    dotClass: 'bg-purple-400',
  },
  LISTENING: {
    label: 'LISTENING',
    className: 'bg-pink-100 text-pink-700 border-pink-300',
    dotClass: 'bg-pink-500 animate-pulse',
  },
  A2_ANALYZING: {
    label: 'ANALYZING',
    className: 'bg-purple-100 text-purple-700 border-purple-300',
    dotClass: 'bg-purple-500 animate-pulse',
  },
  A1_SPEAKING: {
    label: 'A1 SPEAKING',
    className: 'bg-pink-100 text-pink-700 border-pink-300',
    dotClass: 'bg-pink-500 animate-pulse',
  },
  PAUSED_BY_A3: {
    label: 'PAUSED BY A3',
    className: 'bg-pink-100 text-pink-800 border-pink-400',
    dotClass: 'bg-pink-500 animate-pulse',
  },
  A3_EXPLAINING: {
    label: 'A3 EXPLAINING',
    className: 'bg-purple-100 text-purple-900 border-purple-400',
    dotClass: 'bg-purple-600 animate-pulse',
  },
  RESUMING: {
    label: 'RESUMING',
    className: 'bg-pink-100 text-pink-700 border-pink-300',
    dotClass: 'bg-pink-500 animate-pulse',
  },
};

export default function TopHeader({
  activeScenario,
  onSelectScenario,
  sessionState,
  onResetSession,
}: TopHeaderProps) {
  const badge = STATE_BADGE_MAP[sessionState];

  return (
    <header className="h-12 shrink-0 border-b border-purple-200 bg-white px-4 flex items-center justify-between gap-3">
      {/* Left: App Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="h-7 w-7 rounded-xl bg-purple-600 text-white flex items-center justify-center text-xs font-bold tracking-tight shrink-0">
          CL
        </div>
        <h1 className="text-sm font-semibold text-charcoal-900 truncate">
          CradLearn Communicate With AI
        </h1>
      </div>

      {/* Center: Grouped Folder & Scenario Selector */}
      <div className="flex items-center gap-2 min-w-0 max-w-md flex-1 justify-center">
        <label
          htmlFor="scenario-selector"
          className="text-xs font-medium text-purple-400 hidden xl:inline shrink-0"
        >
          Scenario:
        </label>
        <select
          id="scenario-selector"
          value={activeScenario.scenarioId}
          onChange={(e) => onSelectScenario(e.target.value)}
          className="h-8 w-full max-w-xs rounded-xl border border-purple-300 bg-purple-50 px-2.5 text-xs font-medium text-charcoal-800 focus:border-purple-600 focus:bg-white focus:outline-none truncate"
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

      {/* Right: Session State Badge & Reset Button */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${badge.className}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
          {badge.label}
        </span>

        <button
          type="button"
          onClick={onResetSession}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-purple-300 bg-white px-2.5 text-xs font-medium text-charcoal-700 hover:bg-purple-50 hover:text-purple-800 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset Session</span>
        </button>
      </div>
    </header>
  );
}
