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
  onToggleCollapse: () => void;
  onPracticeRetry: () => void;
  onResumeWithA1: () => void;
}

export default function A3TutorColumn({
  sessionState,
  intervention,
  errorStats,
  isCollapsed,
  onToggleCollapse,
  onPracticeRetry,
  onResumeWithA1,
}: A3TutorColumnProps) {
  const isPausedByA3 = sessionState === 'PAUSED_BY_A3' && intervention !== null;
  const effectiveCollapsed = isPausedByA3 ? false : isCollapsed;

  return (
    <aside
      aria-label="Agent A3 Tutor Panel"
      className={`min-h-0 flex flex-col bg-white transition-all duration-300 ease-in-out shrink-0 ${
        effectiveCollapsed
          ? 'w-full md:w-11'
          : 'w-full md:w-[41.1765%]'
      } ${
        isPausedByA3 ? 'ring-2 ring-inset ring-amber-400 bg-amber-50/20' : ''
      }`}
    >
      {/* Panel Header */}
      <div
        className={`h-10 shrink-0 border-b px-2.5 flex items-center ${
          effectiveCollapsed ? 'justify-center' : 'justify-between gap-2'
        } ${
          isPausedByA3
            ? 'border-amber-300 bg-amber-50'
            : 'border-slate-200 bg-white'
        }`}
      >
        {!effectiveCollapsed && (
          <div className="flex items-center gap-1.5 min-w-0">
            <BookOpen
              className={`h-3.5 w-3.5 shrink-0 ${
                isPausedByA3 ? 'text-amber-700' : 'text-navy-700'
              }`}
            />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 truncate">
              Agent A3 Tutor
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!effectiveCollapsed &&
            (isPausedByA3 ? (
              <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                Active
              </span>
            ) : (
              <span className="text-[10px] text-slate-400 hidden xl:inline">
                Standby
              </span>
            ))}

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
              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-navy-800 transition-colors"
            >
              {effectiveCollapsed ? (
                <PanelRightOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelRightClose className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Collapsed Rail */}
      {effectiveCollapsed ? (
        <div className="hidden md:flex flex-1 flex-col items-center py-4 gap-3 text-slate-400">
          <BookOpen className="h-4 w-4 text-navy-600" />
          <span
            className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 select-none"
            style={{ writingMode: 'vertical-rl' }}
          >
            Agent A3
          </span>
        </div>
      ) : (
        /* Panel Body */
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3">
          {isPausedByA3 ? (
            <div className="space-y-3">
              {/* Highlighted Alert */}
              <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span>Conversation Paused for Coaching</span>
                </div>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  {intervention.explanation}
                </p>
              </div>

              {/* Original vs Corrected */}
              <div className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1.5">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Your Phrase
                  </span>
                  <p className="mt-0.5 text-xs text-rose-700 line-through">
                    {intervention.userText}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Natural Target
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-emerald-800">
                    {intervention.correctedText}
                  </p>
                </div>
              </div>

              {/* Suggested Error Categories */}
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Error Categories
                </span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {intervention.errorCategories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>

              {/* Vietnamese-Learner Tip */}
              <div className="rounded-md border border-navy-100 bg-navy-50/60 p-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-navy-700">
                  Vietnamese L1 Tip
                </span>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  {intervention.vietnameseTip}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-0.5 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={onResumeWithA1}
                  className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded bg-navy-800 px-3 text-xs font-semibold text-white hover:bg-navy-700 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume Conversation with A1
                </button>

                <button
                  type="button"
                  onClick={onPracticeRetry}
                  className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Practice Retry
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                  <BarChart3 className="h-3.5 w-3.5 text-navy-700" />
                  <span>Session Error Patterns (VN-L1)</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                  A3 stays quiet unless a critical error pauses the turn or you
                  click &ldquo;Ask A3 to Explain&rdquo;.
                </p>
              </div>

              <div className="space-y-1.5">
                {errorStats.map((stat) => (
                  <div
                    key={stat.category}
                    className="rounded-md border border-slate-200 bg-white p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-800 truncate">
                        {stat.category}
                      </span>
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-navy-800 tabular-nums shrink-0">
                        {stat.count}x
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-500 leading-snug">
                      {stat.example}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
