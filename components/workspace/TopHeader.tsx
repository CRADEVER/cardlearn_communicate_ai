'use client';

import {
  BookOpen,
  Gamepad2,
  MessageSquare,
  Mic,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import type { CefrLevel } from '@/src/data/learningContent';

export type WorkspaceTab =
  | 'roleplay'
  | 'pronounce'
  | 'vocabulary'
  | 'practice'
  | 'progress';

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  dueCardsCount: number;
  onResetSession: () => void;
}

const NAV_TABS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'roleplay', label: 'Roleplay', icon: MessageSquare },
  { id: 'pronounce', label: 'Pronounce', icon: Mic },
  { id: 'vocabulary', label: 'Vocabulary', icon: BookOpen },
  { id: 'practice', label: 'Writing & Games', icon: Gamepad2 },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
];

export default function TopHeader({
  activeTab,
  onSelectTab,
  cefrLevel,
  xp,
  streakDays,
  dueCardsCount,
  onResetSession,
}: TopHeaderProps) {
  return (
    <header className="h-14 shrink-0 rounded-2xl border border-purple-500/30 bg-charcoal-900 px-3 sm:px-4 flex items-center justify-between gap-3 shadow-lg">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-purple-600 to-pink-500 text-white flex items-center justify-center text-xs font-bold tracking-tight shrink-0 shadow-sm">
          CL
        </div>
        <h1 className="text-sm sm:text-base font-semibold tracking-tight text-charcoal-50 whitespace-nowrap">
          CradLearn AI
        </h1>
      </div>

      {/* Zone 2: Studio Navigation Tabs */}
      <nav
        aria-label="Learning Studios"
        className="flex items-center gap-1 overflow-x-auto scrollbar-thin min-w-0 py-1"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-charcoal-200 hover:bg-charcoal-800 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === 'vocabulary' && dueCardsCount > 0 && (
                <span className="ml-0.5 text-[11px] font-bold text-pink-300 tabular-nums">
                  ({dueCardsCount})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Unboxed Inline Progress Summary & Reset */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden lg:inline text-xs font-medium text-charcoal-300 whitespace-nowrap tabular-nums">
          {cefrLevel} · {xp} XP · {streakDays}d
        </span>

        <button
          type="button"
          onClick={onResetSession}
          title="Reset current Roleplay session"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-pink-400/40 bg-charcoal-800 px-3 text-xs font-semibold text-pink-100 hover:bg-pink-600 hover:border-pink-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </header>
  );
}
