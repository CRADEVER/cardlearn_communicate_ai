'use client';

import {
  AlertTriangle,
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
  widthPercent = 34,
  onToggleCollapse,
  onPracticeRetry,
  onResumeWithA1,
}: A3TutorColumnProps) {
  const isPausedState =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';
  const isPausedByA3 = isPausedState && intervention !== null;
  const hasAnyError = isPausedState || errorStats.length > 0;
  const effectiveCollapsed = isPausedState ? false : isCollapsed;

  return (
    <aside
      aria-label="Khung hiển thị lỗi"
      style={
        effectiveCollapsed
          ? undefined
          : ({ '--a3-w': `${widthPercent}%` } as CSSProperties)
      }
      className={`min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border bg-white text-slate-900 transition-[border-color,box-shadow] duration-200 ease-out shrink-0 shadow-sm overflow-hidden ${
        effectiveCollapsed
          ? 'h-10 md:h-full w-full md:w-11'
          : hasAnyError
            ? 'w-full md:w-[var(--a3-w)] max-h-60 md:max-h-none'
            : 'w-full md:w-[var(--a3-w)] h-11 md:h-full'
      } ${
        isPausedState
          ? 'border-rose-300 ring-2 ring-rose-100'
          : 'border-slate-200'
      }`}
    >
      {/* Khi chưa có lỗi: khung hoàn toàn trống, không chữ */}
      {!hasAnyError ? (
        <div className="flex-1 min-h-0 w-full" />
      ) : (
        <>
          <div
            className={`h-10 shrink-0 border-b px-3 flex items-center ${
              effectiveCollapsed ? 'justify-center' : 'justify-between gap-2'
            } ${
              isPausedState
                ? 'border-rose-200 bg-rose-50'
                : 'border-slate-100 bg-slate-50/70'
            }`}
          >
            {!effectiveCollapsed && (
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${
                    isPausedState ? 'text-rose-600' : 'text-amber-600'
                  }`}
                />
                <span className="text-xs font-extrabold text-slate-800 truncate">
                  {isPausedState ? 'Sửa lỗi ngay' : `Lỗi đã gặp (${errorStats.length})`}
                </span>
              </div>
            )}

            {!isPausedState && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={effectiveCollapsed ? 'Mở khung lỗi' : 'Thu gọn khung lỗi'}
                aria-label={effectiveCollapsed ? 'Mở khung lỗi' : 'Thu gọn khung lỗi'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 transition-colors"
              >
                {effectiveCollapsed ? (
                  <PanelRightOpen className="h-4 w-4" />
                ) : (
                  <PanelRightClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {!effectiveCollapsed && (
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y p-3 space-y-2.5">
              {isPausedByA3 && intervention && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
                      {intervention.explanation}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <p className="text-xs sm:text-sm text-rose-700 line-through leading-relaxed">
                      {intervention.userText}
                    </p>
                    <div className="border-t border-slate-200 pt-2">
                      <p className="text-xs sm:text-sm font-bold text-emerald-700 leading-relaxed">
                        {intervention.correctedText}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {isPausedState && (
                <div className="flex flex-col sm:flex-row md:flex-col gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={onResumeWithA1}
                    className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-3.5 text-xs sm:text-sm font-bold text-white hover:bg-indigo-700 transition-all shadow-sm"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Tiếp tục hội thoại</span>
                  </button>

                  <button
                    type="button"
                    onClick={onPracticeRetry}
                    className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Nói lại câu này</span>
                  </button>
                </div>
              )}

              {errorStats.length > 0 && (
                <div className="space-y-2">
                  {errorStats.map((stat) => (
                    <div
                      key={stat.category}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700 truncate capitalize">
                          {stat.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs font-extrabold text-rose-600 tabular-nums shrink-0">
                          {stat.count}x
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 leading-snug">
                        {stat.example}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
