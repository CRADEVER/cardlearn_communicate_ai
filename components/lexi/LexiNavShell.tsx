'use client';

import type { ReactNode } from 'react';
import {
  Award,
  BookOpen,
  Box,
  Flame,
  Home,
  Map as MapIcon,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { CefrLevel } from '@/src/data/learningContent';

export type LexiMainTab = 'home' | 'roadmap' | 'tutor' | 'practice' | 'progress';

interface LexiNavShellProps {
  activeTab: LexiMainTab;
  onSelectTab: (tab: LexiMainTab) => void;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  dueCardsCount: number;
  unreviewedMistakesCount: number;
  activeScenarioTitle: string;
  onResetSession: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: LexiMainTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: typeof Home;
}> = [
  {
    id: 'home',
    label: 'Home Hub',
    shortLabel: 'Home',
    subtitle: 'Daily Plan & Quick Actions',
    icon: Home,
  },
  {
    id: 'roadmap',
    label: 'Learning Roadmap',
    shortLabel: 'Roadmap',
    subtitle: 'Zigzag CEFR Unit Path',
    icon: MapIcon,
  },
  {
    id: 'tutor',
    label: '3D Roleplay',
    shortLabel: '3D Tutor',
    subtitle: 'A1/A2/A3 Bilingual Stage',
    icon: Box,
  },
  {
    id: 'practice',
    label: 'Practice Lab',
    shortLabel: 'Practice',
    subtitle: 'Pronounce · SM-2 · Notebook · Games',
    icon: BookOpen,
  },
  {
    id: 'progress',
    label: 'My Progress',
    shortLabel: 'Progress',
    subtitle: 'Heatmap · Rank · CEFR Quiz',
    icon: Award,
  },
];

export default function LexiNavShell({
  activeTab,
  onSelectTab,
  cefrLevel,
  xp,
  streakDays,
  dueCardsCount,
  unreviewedMistakesCount,
  activeScenarioTitle,
  onResetSession,
  children,
}: LexiNavShellProps) {
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="h-app w-full flex flex-col overflow-hidden bg-charcoal-950 text-charcoal-50">
      {/* Strict 3-Zone Top Header Bar */}
      <header className="h-14 shrink-0 border-b border-purple-500/20 bg-charcoal-900/95 px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2.5 text-left shrink-0 rounded-xl py-1 pr-2 hover:opacity-90 transition-opacity"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-pink-500 text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white">
              CradLearn AI
            </span>
            <span className="hidden sm:block text-[11px] text-charcoal-400">
              English Immersion Studio
            </span>
          </div>
        </button>

        {/* Zone 2: Active Workspace Context */}
        <div className="hidden md:flex items-center gap-2 min-w-0 text-xs text-charcoal-300">
          <span className="font-semibold text-white whitespace-nowrap">
            {activeNav.label}
          </span>
          <span aria-hidden="true" className="text-charcoal-500">
            ·
          </span>
          <span className="truncate text-charcoal-400">
            {activeTab === 'tutor' ? activeScenarioTitle : activeNav.subtitle}
          </span>
        </div>

        {/* Zone 3: Unboxed Inline Telemetry + Reset */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold tabular-nums whitespace-nowrap">
            <span className="text-purple-300">CEFR {cefrLevel}</span>
            <span aria-hidden="true" className="text-charcoal-600">
              ·
            </span>
            <span className="text-pink-300">{xp} XP</span>
            <span aria-hidden="true" className="text-charcoal-600">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              {streakDays}d
            </span>
          </div>

          <button
            type="button"
            onClick={onResetSession}
            title="Reset active 3D roleplay conversation"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-charcoal-700 bg-charcoal-800 px-2.5 text-xs font-medium text-charcoal-200 hover:border-purple-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* Main Body: Desktop Left Navigation Rail (LexiLingo MainScreen) + Content Stage */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop NavigationRail (w-20 on md/lg, w-56 on xl+) */}
        <aside
          aria-label="Primary workspace navigation"
          className="hidden md:flex flex-col justify-between shrink-0 w-20 xl:w-56 border-r border-purple-500/20 bg-charcoal-900/90 p-2.5 gap-2"
        >
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const badgeCount =
                item.id === 'practice'
                  ? dueCardsCount + unreviewedMistakesCount
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-center xl:justify-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-all ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md'
                      : 'text-charcoal-300 hover:bg-charcoal-800/80 hover:text-white'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <div className="hidden xl:flex flex-1 min-w-0 items-center justify-between gap-2">
                    <span className="text-xs font-semibold whitespace-nowrap truncate">
                      {item.label}
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`text-[11px] font-bold tabular-nums shrink-0 ${
                          active ? 'text-white/90' : 'text-pink-300'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Compact bottom rail summary */}
          <div className="hidden xl:block rounded-2xl border border-purple-500/20 bg-charcoal-950/70 p-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
              Active Pipeline
            </p>
            <p className="text-xs text-charcoal-200 leading-snug">
              Agent A1 (3D) · A2 Hybrid · A3 Coach
            </p>
            <p className="text-[11px] text-charcoal-400 tabular-nums">
              {dueCardsCount} SM-2 due · {unreviewedMistakesCount} notes
            </p>
          </div>
        </aside>

        {/* Active Workspace Canvas */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col p-2 sm:p-3 pb-20 md:pb-3 overflow-hidden">
          {children}
        </div>
      </div>

      {/* Mobile Floating Bottom Navigation Bar (LexiLingo mobile bottom nav) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-2 left-2 right-2 z-40 rounded-2xl border border-purple-500/35 bg-charcoal-900/95 backdrop-blur-md px-1.5 py-1.5 shadow-2xl flex items-center justify-around gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                  : 'text-charcoal-300 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
