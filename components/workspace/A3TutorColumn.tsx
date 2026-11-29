'use client';

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RefreshCw,
  Square,
  Volume2,
  VolumeX,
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
  isA3Speaking?: boolean;
  ttsMuted?: boolean;
  onToggleCollapse: () => void;
  onPracticeRetry: () => void;
  onResumeWithA1: () => void;
  onReplayA3?: () => void;
  onToggleMute?: () => void;
}

export default function A3TutorColumn({
  sessionState,
  intervention,
  errorStats,
  isCollapsed,
  isA3Speaking = false,
  ttsMuted = false,
  onToggleCollapse,
  onPracticeRetry,
  onResumeWithA1,
  onReplayA3,
  onToggleMute,
}: A3TutorColumnProps) {
  const isPausedByA3 =
    (sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING') &&
    intervention !== null;
  const effectiveCollapsed = isPausedByA3 ? false : isCollapsed;

  return (
    <aside
      aria-label="Agent A3 Tutor Panel"
      className={`min-h-0 flex flex-col bg-white transition-all duration-300 ease-in-out shrink-0 ${
        effectiveCollapsed
          ? 'w-full md:w-11'
          : 'w-full md:w-[41.1765%]'
      } ${
        isPausedByA3 ? 'ring-2 ring-inset ring-pink-400 bg-pink-50/20' : ''
      }`}
    >
      {/* Panel Header */}
      <div
        className={`h-10 shrink-0 border-b px-2.5 flex items-center ${
          effectiveCollapsed ? 'justify-center' : 'justify-between gap-2'
        } ${
          isPausedByA3
            ? 'border-pink-300 bg-pink-50'
            : 'border-purple-200 bg-white'
        }`}
      >
        {!effectiveCollapsed && (
          <div className="flex items-center gap-1.5 min-w-0">
            <BookOpen
              className={`h-3.5 w-3.5 shrink-0 ${
                isPausedByA3 ? 'text-pink-700' : 'text-purple-700'
              }`}
            />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-700 truncate">
              Agent A3 Tutor
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!effectiveCollapsed &&
            (isPausedByA3 ? (
              <span className="rounded-xl bg-pink-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-pink-900">
                Active
              </span>
            ) : (
              <span className="text-[10px] text-purple-400 hidden xl:inline">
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
              className="inline-flex h-6 w-6 items-center justify-center rounded-xl text-purple-500 hover:bg-purple-100 hover:text-purple-800 transition-colors"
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
        <div className="hidden md:flex flex-1 flex-col items-center py-4 gap-3 text-purple-400">
          <BookOpen className="h-4 w-4 text-purple-600" />
          <span
            className="text-[10px] font-semibold uppercase tracking-widest text-purple-500 select-none"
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
              <div className="rounded-xl border border-pink-300 bg-pink-50 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-pink-900">
                    <AlertTriangle className="h-3.5 w-3.5 text-pink-600 shrink-0" />
                    <span>Conversation Paused for Coaching</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onReplayA3 && (
                      <button
                        type="button"
                        onClick={onReplayA3}
                        title={isA3Speaking ? 'Stop A3 voice' : 'Replay A3 explanation'}
                        className="inline-flex items-center gap-1 rounded-xl border border-pink-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-pink-900 hover:bg-pink-100 transition-colors"
                      >
                        {isA3Speaking ? (
                          <Square className="h-2.5 w-2.5 fill-current" />
                        ) : (
                          <Volume2 className="h-2.5 w-2.5" />
                        )}
                        <span>{isA3Speaking ? 'Stop' : 'Replay'}</span>
                      </button>
                    )}
                    {onToggleMute && (
                      <button
                        type="button"
                        onClick={onToggleMute}
                        title={ttsMuted ? 'Unmute TTS' : 'Mute TTS'}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-xl border border-pink-300 bg-white text-pink-800 hover:bg-pink-100 transition-colors"
                      >
                        {ttsMuted ? (
                          <VolumeX className="h-3 w-3 text-rose-600" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  {intervention.explanation}
                </p>
              </div>

              {/* Original vs Corrected */}
              <div className="rounded-xl border border-purple-200 bg-white p-2.5 space-y-1.5">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-400">
                    Your Phrase
                  </span>
                  <p className="mt-0.5 text-xs text-pink-700 line-through">
                    {intervention.userText}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Natural Target
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-purple-800">
                    {intervention.correctedText}
                  </p>
                </div>
              </div>

              {/* Suggested Error Categories */}
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-500">
                  Error Categories
                </span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {intervention.errorCategories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-xl border border-pink-300 bg-pink-50 px-1.5 py-0.5 text-[10px] font-medium text-pink-900"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>

              {/* Vietnamese-Learner Tip */}
              <div className="rounded-xl border border-purple-100 bg-purple-50/60 p-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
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
                  className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-3 text-xs font-semibold text-white hover:bg-purple-700 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume Conversation with A1
                </button>

                <button
                  type="button"
                  onClick={onPracticeRetry}
                  className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-purple-300 bg-white px-3 text-xs font-semibold text-purple-700 hover:bg-purple-50 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Practice Retry
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-purple-200 bg-purple-50 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-900">
                  <BarChart3 className="h-3.5 w-3.5 text-purple-700" />
                  <span>Session Error Patterns (VN-L1)</span>
                </div>
                <p className="mt-1 text-[11px] text-purple-500 leading-snug">
                  A3 stays quiet unless a critical error pauses the turn or you
                  click &ldquo;Ask A3 to Explain&rdquo;.
                </p>
              </div>

              <div className="space-y-1.5">
                {errorStats.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-purple-200 bg-white p-3 text-center text-[11px] text-purple-400">
                    No error patterns detected in this session yet.
                  </div>
                ) : (
                  errorStats.map((stat) => (
                    <div
                      key={stat.category}
                      className="rounded-xl border border-purple-200 bg-white p-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-purple-800 truncate">
                          {stat.category}
                        </span>
                        <span className="rounded-full bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800 tabular-nums shrink-0">
                          {stat.count}x
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-purple-500 leading-snug">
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
