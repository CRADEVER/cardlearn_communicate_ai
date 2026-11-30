'use client';

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RefreshCw,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import type {
  A3Intervention,
  SessionState,
  VietnameseErrorStat,
} from '@/types/workspace';

interface A3TutorColumnProps {
  sessionState: SessionState;
  intervention: A3Intervention | null;
  errorStats: VietnameseErrorStat[];
  isCollapsed: boolean;
  widthPercent?: number;
  onToggleCollapse: () => void;
  onPracticeRetry: () => void;
  onResumeWithA1: () => void;
}

export default function A3TutorColumn({
  sessionState,
  intervention,
  errorStats,
  isCollapsed,
  widthPercent = 38,
  onToggleCollapse,
  onPracticeRetry,
  onResumeWithA1,
}: A3TutorColumnProps) {
  const isPausedByA3 =
    (sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING') &&
    intervention !== null;
  const effectiveCollapsed = isPausedByA3 ? false : isCollapsed;

  return (
    <aside
      aria-label="Agent A3 Tutor Panel"
      style={
        effectiveCollapsed
          ? undefined
          : ({ '--a3-w': `${widthPercent}%` } as CSSProperties)
      }
      className={`min-h-0 flex flex-col rounded-3xl border bg-charcoal-900 text-charcoal-50 transition-[border-color,box-shadow] duration-200 ease-out shrink-0 shadow-xl overflow-hidden ${
        effectiveCollapsed ? 'w-full md:w-12' : 'w-full md:w-[var(--a3-w)]'
      } ${
        isPausedByA3
          ? 'border-pink-500/80 ring-2 ring-pink-500/35'
          : 'border-purple-500/30'
      }`}
    >
      {/* Panel Header */}
      <div
        className={`h-11 shrink-0 border-b px-3.5 flex items-center ${
          effectiveCollapsed ? 'justify-center' : 'justify-between gap-2'
        } ${
          isPausedByA3
            ? 'border-pink-500/40 bg-pink-950/60'
            : 'border-white/10 bg-charcoal-900'
        }`}
      >
        {!effectiveCollapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen
              className={`h-4 w-4 shrink-0 ${
                isPausedByA3 ? 'text-pink-400' : 'text-purple-400'
              }`}
            />
            <span className="text-xs font-semibold tracking-wide text-charcoal-50 truncate">
              Agent A3 Tutor
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {!effectiveCollapsed && (
            <span
              className={`text-[11px] font-semibold ${
                isPausedByA3 ? 'text-pink-300' : 'text-purple-300 hidden xl:inline'
              }`}
            >
              {isPausedByA3 ? 'Active' : 'Standby'}
            </span>
          )}

          {!isPausedByA3 && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={
                effectiveCollapsed
                  ? 'Expand A3 Tutor panel'
                  : 'Collapse A3 Tutor panel'
              }
              aria-label={
                effectiveCollapsed
                  ? 'Expand A3 Tutor panel'
                  : 'Collapse A3 Tutor panel'
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-purple-300 hover:bg-charcoal-800 hover:text-pink-300 transition-colors"
            >
              {effectiveCollapsed ? (
                <PanelRightOpen className="h-4 w-4" />
              ) : (
                <PanelRightClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Collapsed Rail */}
      {effectiveCollapsed ? (
        <div className="hidden md:flex flex-1 flex-col items-center py-4 gap-3 text-purple-300">
          <BookOpen className="h-4 w-4 text-pink-400" />
          <span
            className="text-[11px] font-semibold tracking-widest text-charcoal-300 select-none"
            style={{ writingMode: 'vertical-rl' }}
          >
            Agent A3
          </span>
        </div>
      ) : (
        /* Panel Body */
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3.5">
          {isPausedByA3 ? (
            <div className="space-y-3">
              {/* Coaching Alert Card */}
              <div className="rounded-2xl border border-pink-400/40 bg-pink-500/15 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-pink-200">
                  <AlertTriangle className="h-4 w-4 text-pink-400 shrink-0" />
                  <span>Paused for Coaching</span>
                </div>
                <p className="mt-2 text-xs text-charcoal-100 leading-relaxed">
                  {intervention.explanation}
                </p>
              </div>

              {/* Original vs Corrected */}
              <div className="rounded-2xl border border-white/10 bg-charcoal-800 p-3.5 space-y-2.5">
                <div>
                  <span className="text-[11px] font-medium text-charcoal-400">
                    Your Phrase
                  </span>
                  <p className="mt-0.5 text-xs text-pink-300 line-through leading-relaxed">
                    {intervention.userText}
                  </p>
                </div>
                <div className="border-t border-white/10 pt-2">
                  <span className="text-[11px] font-medium text-purple-300">
                    Natural Target
                  </span>
                  <p className="mt-0.5 text-xs font-semibold text-white leading-relaxed">
                    {intervention.correctedText}
                  </p>
                </div>
              </div>

              {/* Error Categories (clean unboxed text) */}
              {intervention.errorCategories.length > 0 && (
                <div className="px-1">
                  <span className="text-[11px] font-medium text-charcoal-400">
                    Focus Areas
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-pink-200">
                    {intervention.errorCategories
                      .map((c) => c.replace(/_/g, ' '))
                      .join(' · ')}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-1 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onResumeWithA1}
                  className="w-full inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-3.5 text-xs font-semibold text-white hover:from-purple-500 hover:to-pink-500 transition-colors shadow-sm"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume Conversation with A1</span>
                </button>

                <button
                  type="button"
                  onClick={onPracticeRetry}
                  className="w-full inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-charcoal-800 px-3.5 text-xs font-semibold text-purple-100 hover:bg-purple-500/20 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Practice Retry</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-purple-400/25 bg-charcoal-800 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <BarChart3 className="h-4 w-4 text-pink-400 shrink-0" />
                  <span>Session Error Patterns</span>
                </div>
                <p className="mt-1.5 text-xs text-charcoal-300 leading-relaxed">
                  Strict mode is active across 56 error categories. Agent A2
                  pauses automatically whenever spelling, gibberish,
                  collocation, grammar, tense, article, or phrasing errors
                  appear.
                </p>
              </div>

              <div className="space-y-2">
                {errorStats.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-charcoal-800/50 p-4 text-center text-xs text-charcoal-400">
                    No error patterns detected in this session yet.
                  </div>
                ) : (
                  errorStats.map((stat) => (
                    <div
                      key={stat.category}
                      className="rounded-2xl border border-white/10 bg-charcoal-800 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-purple-200 truncate capitalize">
                          {stat.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs font-bold text-pink-400 tabular-nums shrink-0">
                          {stat.count}x
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-charcoal-300 leading-snug">
                        {stat.example}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
