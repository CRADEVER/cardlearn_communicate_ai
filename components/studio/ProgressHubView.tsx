'use client';

import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Compass, Flame, Layers, TrendingUp } from 'lucide-react';
import { getScenarioById } from '@/src/data/curriculum';
import { PLACEMENT_QUESTIONS } from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  getIsoDateKey,
  scorePlacementTest,
  type LearningProgressState,
  type PlacementResult,
} from '@/src/services/learningEngine';

interface ProgressHubViewProps {
  progress: LearningProgressState;
  onCompletePlacement: (result: PlacementResult) => void;
  onJumpToScenario: (scenarioId: string) => void;
  onJumpToPracticeGames: () => void;
}

export default function ProgressHubView({
  progress,
  onCompletePlacement,
  onJumpToScenario,
  onJumpToPracticeGames,
}: ProgressHubViewProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [placementResult, setPlacementResult] = useState<PlacementResult | null>(null);

  const dueCount = useMemo(() => getDueSm2Cards(progress.cards).length, [progress.cards]);

  const avgPronunciation = useMemo(() => {
    if (progress.pronunciationHistory.length === 0) return null;
    const sum = progress.pronunciationHistory.reduce((s, r) => s + r.overallScore, 0);
    return Math.round(sum / progress.pronunciationHistory.length);
  }, [progress.pronunciationHistory]);

  // Build 12-week (84-day) Echoic-inspired calendar matrix
  const heatmapWeeks = useMemo(() => {
    const today = new Date();
    const cells: Array<{ dateKey: string; count: number; label: string }> = [];
    for (let offset = 83; offset >= 0; offset--) {
      const d = new Date(today.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = getIsoDateKey(d);
      cells.push({
        dateKey: key,
        count: progress.activityByDate[key] ?? 0,
        label: d.toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' }),
      });
    }
    const weeks: typeof cells[] = [];
    for (let w = 0; w < 12; w++) {
      weeks.push(cells.slice(w * 7, w * 7 + 7));
    }
    return weeks;
  }, [progress.activityByDate]);

  const errorKnowledgeItems = useMemo(
    () =>
      Object.entries(progress.errorMastery)
        .map(([category, data]) => ({
          category,
          encounters: data.encounters,
          practiced: data.practiced,
          masteryPct: Math.min(
            100,
            Math.round(((data.practiced + 0.25) / Math.max(1, data.encounters + 1)) * 100)
          ),
        }))
        .sort((a, b) => b.encounters - a.encounters),
    [progress.errorMastery]
  );

  const handleSubmitPlacement = () => {
    const result = scorePlacementTest(quizAnswers);
    setPlacementResult(result);
    onCompletePlacement(result);
  };

  const allAnswered = Object.keys(quizAnswers).length === PLACEMENT_QUESTIONS.length;

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-purple-500/30 bg-charcoal-50 overflow-hidden shadow-xl">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-charcoal-950">
            Learning Analytics, CEFR Diagnostic &amp; Error Mastery
          </h2>
          <p className="text-xs text-charcoal-600">
            Echoic activity heatmap · LexiLingo error knowledge graph · FreeLingo CEFR
            diagnostic
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setQuizOpen((v) => !v);
            setPlacementResult(null);
          }}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-purple-600 px-4 text-xs font-semibold text-white hover:bg-purple-700 transition-colors"
        >
          <Compass className="h-4 w-4" />
          <span>{quizOpen ? 'Close Diagnostic' : 'Take CEFR Placement Quiz'}</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-5">
        {/* 5 KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'CEFR Level',
              value: progress.cefrLevel,
              sub:
                progress.placementScorePct !== null
                  ? `Diagnostic ${progress.placementScorePct}%`
                  : 'Default estimate',
              icon: Award,
            },
            {
              label: 'Total XP',
              value: `${progress.xp}`,
              sub: `${progress.gamesCompleted} drills done`,
              icon: TrendingUp,
            },
            {
              label: 'Active Streak',
              value: `${progress.streakDays}d`,
              sub: progress.lastActiveDate || 'Start today',
              icon: Flame,
            },
            {
              label: 'SM-2 Deck',
              value: `${dueCount}/${progress.cards.length}`,
              sub: 'Due / Total cards',
              icon: Layers,
            },
            {
              label: 'Pronounce Avg',
              value: avgPronunciation !== null ? `${avgPronunciation}%` : '—',
              sub: `${progress.pronunciationHistory.length} scored attempts`,
              icon: CheckCircle2,
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl border border-charcoal-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between text-xs font-medium text-charcoal-500">
                  <span>{kpi.label}</span>
                  <Icon className="h-4 w-4 text-purple-600" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-charcoal-950 tabular-nums">
                  {kpi.value}
                </p>
                <p className="mt-0.5 text-[11px] text-charcoal-500 truncate">{kpi.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Interactive CEFR Placement Diagnostic */}
        {quizOpen && (
          <div className="rounded-3xl border border-purple-300 bg-white p-5 sm:p-6 shadow-md space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-charcoal-950">
                  Adaptive CEFR Placement Test (10 Questions · A1–C1)
                </h3>
                <p className="text-xs text-charcoal-600">
                  Đánh giá trọng số ngữ pháp, collocation và lỗi dịch Việt-Anh để chọn đúng
                  kịch bản Roleplay.
                </p>
              </div>
              <span className="text-xs font-semibold text-purple-700 tabular-nums">
                {Object.keys(quizAnswers).length}/{PLACEMENT_QUESTIONS.length} answered
              </span>
            </div>

            {placementResult ? (
              <div className="rounded-2xl border border-purple-300 bg-purple-50 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-purple-700">
                      Placement Assessment Complete
                    </p>
                    <h4 className="text-2xl font-bold text-charcoal-950">
                      CEFR {placementResult.level} ·{' '}
                      <span className="tabular-nums">
                        {placementResult.correctCount}/{placementResult.totalCount}
                      </span>{' '}
                      correct
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizOpen(false);
                      onJumpToScenario(placementResult.recommendedScenarioId);
                    }}
                    className="h-10 px-4 rounded-xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700"
                  >
                    Launch Recommended Scenario:{' '}
                    {getScenarioById(placementResult.recommendedScenarioId)?.title ??
                      placementResult.recommendedScenarioId}
                  </button>
                </div>
                <p className="text-xs text-purple-950">{placementResult.summaryVi}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {PLACEMENT_QUESTIONS.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-charcoal-200 bg-charcoal-50 p-4 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-charcoal-950">
                      {idx + 1}. {q.question}{' '}
                      <span className="text-[11px] font-medium text-charcoal-500">
                        (Weight {q.levelWeight} · {q.skill.replace(/_/g, ' ')})
                      </span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = quizAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`text-left rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                              selected
                                ? 'border-purple-600 bg-purple-600 text-white'
                                : 'border-charcoal-200 bg-white text-charcoal-800 hover:border-purple-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!allAnswered}
                    onClick={handleSubmitPlacement}
                    className="h-10 px-5 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                  >
                    Calculate CEFR Level (+25 XP)
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Echoic-style 12-Week Practice Heatmap */}
          <section className="lg:col-span-6 rounded-2xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-charcoal-950">
                12-Week Practice Activity Heatmap
              </h3>
              <span className="text-[11px] text-charcoal-500">Last 84 days</span>
            </div>

            <div className="grid grid-cols-12 gap-1.5">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => {
                    const colorClass =
                      day.count === 0
                        ? 'bg-charcoal-100'
                        : day.count <= 2
                          ? 'bg-purple-200'
                          : day.count <= 5
                            ? 'bg-purple-500'
                            : 'bg-pink-500';
                    return (
                      <div
                        key={day.dateKey}
                        title={`${day.label}: ${day.count} activities`}
                        className={`h-4 rounded-sm ${colorClass}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-1.5 text-[11px] text-charcoal-500">
              <span>Less</span>
              <span className="h-3 w-3 rounded-sm bg-charcoal-100" />
              <span className="h-3 w-3 rounded-sm bg-purple-200" />
              <span className="h-3 w-3 rounded-sm bg-purple-500" />
              <span className="h-3 w-3 rounded-sm bg-pink-500" />
              <span>More</span>
            </div>
          </section>

          {/* LexiLingo-style Error Pattern Knowledge Graph */}
          <section className="lg:col-span-6 rounded-2xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-charcoal-950">
                Error Pattern Knowledge Map
              </h3>
              <button
                type="button"
                onClick={onJumpToPracticeGames}
                className="text-xs font-semibold text-purple-700 hover:underline"
              >
                Practice in Error Detective
              </button>
            </div>

            {errorKnowledgeItems.length === 0 ? (
              <div className="rounded-xl border border-charcoal-200 bg-charcoal-50 p-4 text-xs text-charcoal-600">
                Chưa ghi nhận lỗi ngữ pháp nào. Hãy trò chuyện trong tab{' '}
                <strong>Roleplay</strong> hoặc kiểm tra đoạn văn ở tab{' '}
                <strong>Writing &amp; Games</strong> để hệ thống xây dựng bản đồ lỗ hổng
                ngữ pháp cá nhân hóa của bạn.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto scrollbar-thin pr-1">
                {errorKnowledgeItems.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-xl border border-charcoal-200 bg-charcoal-50 px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-charcoal-900">
                        {item.category.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-charcoal-600 tabular-nums">
                        {item.encounters} seen · {item.practiced} drilled
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-charcoal-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-600"
                        style={{ width: `${item.masteryPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
