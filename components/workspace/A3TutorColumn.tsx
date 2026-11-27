'use client';

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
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
  onPracticeRetry: () => void;
  onResumeWithA1: () => void;
}

export default function A3TutorColumn({
  sessionState,
  intervention,
  errorStats,
  onPracticeRetry,
  onResumeWithA1,
}: A3TutorColumnProps) {
  const isPausedByA3 = sessionState === 'PAUSED_BY_A3' && intervention !== null;

  return (
    <aside
      aria-label="Agent A3 Tutor Panel"
      className={`w-full md:w-[41.1765%] shrink-0 min-h-0 flex flex-col bg-white transition-all ${
        isPausedByA3
          ? 'ring-2 ring-inset ring-amber-400 bg-amber-50/20'
          : ''
      }`}
    >
      {/* Panel Header */}
      <div
        className={`h-10 shrink-0 border-b px-3.5 flex items-center justify-between ${
          isPausedByA3
            ? 'border-amber-300 bg-amber-50'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2">
          <BookOpen
            className={`h-4 w-4 ${
              isPausedByA3 ? 'text-amber-700' : 'text-navy-700'
            }`}
          />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Agent A3 Tutor
          </span>
        </div>
        {isPausedByA3 ? (
          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
            Intervention Active
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">Standby</span>
        )}
      </div>

      {/* Panel Body */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3.5">
        {isPausedByA3 ? (
          <div className="space-y-3.5">
            {/* Highlighted Alert */}
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Conversation Paused for Coaching</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                {intervention.explanation}
              </p>
            </div>

            {/* Original vs Corrected */}
            <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2">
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
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Error Categories
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {intervention.errorCategories.map((cat) => (
                  <span
                    key={cat}
                    className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            {/* Vietnamese-Learner Tip */}
            <div className="rounded-md border border-navy-100 bg-navy-50/60 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-navy-700">
                Vietnamese L1 Tip
              </span>
              <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                {intervention.vietnameseTip}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="pt-1 flex flex-col gap-2">
              <button
                type="button"
                onClick={onResumeWithA1}
                className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded bg-navy-800 px-3 text-xs font-semibold text-white hover:bg-navy-700 transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                Resume Conversation with A1
              </button>

              <button
                type="button"
                onClick={onPracticeRetry}
                className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Practice Retry
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                <BarChart3 className="h-4 w-4 text-navy-700" />
                <span>Session Error Patterns (VN-L1)</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Agent A3 stays silent unless a critical error triggers a pause or
                you click &ldquo;Explain Error&rdquo; on any message.
              </p>
            </div>

            <div className="space-y-2">
              {errorStats.map((stat) => (
                <div
                  key={stat.category}
                  className="rounded-md border border-slate-200 bg-white p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {stat.category}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-navy-800 tabular-nums">
                      {stat.count}x
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {stat.example}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
