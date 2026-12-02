'use client';

import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Flame,
  Layers,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { PLACEMENT_QUESTIONS } from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  getLearnerRank,
  getTodayXp,
  scorePlacementTest,
  type LearningProgressState,
  type PlacementResult,
} from '@/src/services/learningEngine';

interface ProgressProfileViewProps {
  progress: LearningProgressState;
  onUpdateDailyGoalXp: (goalXp: number) => void;
  onCompletePlacement: (result: PlacementResult) => void;
  onJumpToScenario: (scenarioId: string) => void;
  onJumpToMistakeNotebook: () => void;
}

const DAILY_GOAL_OPTIONS = [30, 50, 100] as const;

const RANK_LADDER = [
  { rank: 'Đồng', minXp: 0 },
  { rank: 'Bạc', minXp: 150 },
  { rank: 'Vàng', minXp: 450 },
  { rank: 'Bạch Kim', minXp: 900 },
  { rank: 'Kim Cương', minXp: 1800 },
] as const;

export default function ProgressProfileView({
  progress,
  onUpdateDailyGoalXp,
  onCompletePlacement,
  onJumpToMistakeNotebook,
}: ProgressProfileViewProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [placementResult, setPlacementResult] =
    useState<PlacementResult | null>(null);

  const dueCount = useMemo(
    () => getDueSm2Cards(progress.cards).length,
    [progress.cards]
  );
  const todayXp = useMemo(
    () => getTodayXp(progress.xpByDate),
    [progress.xpByDate]
  );
  const rankInfo = useMemo(() => getLearnerRank(progress.xp), [progress.xp]);

  const avgPronunciation = useMemo(() => {
    if (progress.pronunciationHistory.length === 0) return null;
    const sum = progress.pronunciationHistory.reduce(
      (s, r) => s + r.overallScore,
      0
    );
    return Math.round(sum / progress.pronunciationHistory.length);
  }, [progress.pronunciationHistory]);

  const handleSubmitPlacement = () => {
    const res = scorePlacementTest(quizAnswers);
    setPlacementResult(res);
    onCompletePlacement(res);
    setQuizOpen(false);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y p-3.5 sm:p-5">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Tiến độ học tập
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Theo dõi trình độ, điểm kinh nghiệm và mục tiêu luyện tập mỗi ngày.
          </p>
        </div>

        {/* 4 thẻ thống kê vừa mắt */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
              <Award className="h-4 w-4" />
              Trình độ
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {progress.cefrLevel}
            </p>
            <p className="text-xs text-slate-500">Hạng: {rankInfo.rank}</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600">
              <TrendingUp className="h-4 w-4" />
              Điểm kinh nghiệm
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {progress.xp}
            </p>
            <p className="text-xs text-slate-500">Hôm nay: +{todayXp} điểm</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600">
              <Flame className="h-4 w-4" />
              Chuỗi ngày học
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {progress.streakDays} ngày
            </p>
            <p className="text-xs text-slate-500">Duy trì mỗi ngày</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <Layers className="h-4 w-4" />
              Phát âm &amp; Thẻ
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {avgPronunciation !== null ? `${avgPronunciation}%` : `${dueCount} thẻ`}
            </p>
            <p className="text-xs text-slate-500">
              {avgPronunciation !== null
                ? 'Điểm phát âm TB'
                : 'Thẻ chờ ôn tập'}
            </p>
          </div>
        </div>

        {/* Mục tiêu hằng ngày + Cấp bậc */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-extrabold text-slate-900">
                Mục tiêu mỗi ngày
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {DAILY_GOAL_OPTIONS.map((goal) => {
                const active = progress.dailyGoalXp === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => onUpdateDailyGoalXp(goal)}
                    className={`rounded-2xl border border-b-[3px] px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                      active
                        ? 'border-indigo-800 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {goal} điểm / ngày
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={onJumpToMistakeNotebook}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
              >
                Mở Sổ lỗi sai ({progress.mistakes.length})
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-extrabold text-slate-900">
                Cấp bậc học tập
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {RANK_LADDER.map((r) => {
                const reached = progress.xp >= r.minXp;
                return (
                  <div
                    key={r.rank}
                    className={`rounded-2xl border px-3 py-1.5 text-xs sm:text-sm font-bold ${
                      reached
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {r.rank} ({r.minXp}+)
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kiểm tra xếp lớp nhanh */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Compass className="h-5 w-5 text-indigo-600 shrink-0" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Kiểm tra trình độ nhanh
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Làm {PLACEMENT_QUESTIONS.length} câu hỏi ngắn để cập nhật trình độ của bạn.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQuizOpen((prev) => !prev)}
              className="rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
            >
              {quizOpen ? 'Đóng bài kiểm tra' : 'Bắt đầu kiểm tra'}
            </button>
          </div>

          {placementResult && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Kết quả mới nhất: Trình độ {placementResult.level} (
                {placementResult.correctCount}/{placementResult.totalCount} câu đúng)
              </span>
            </div>
          )}

          {quizOpen && (
            <div className="space-y-3 pt-2.5 border-t border-slate-100">
              {PLACEMENT_QUESTIONS.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
                >
                  <p className="text-sm font-bold text-slate-900">
                    Câu {idx + 1}: {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = quizAnswers[q.id] === optIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => ({
                              ...prev,
                              [q.id]: optIdx,
                            }))
                          }
                          className={`rounded-2xl border border-b-[3px] px-3.5 py-2 text-left text-sm font-bold transition-all ${
                            picked
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleSubmitPlacement}
                className="rounded-2xl border-b-[3px] border-emerald-800 bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-all"
              >
                Chấm điểm &amp; Cập nhật trình độ
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
