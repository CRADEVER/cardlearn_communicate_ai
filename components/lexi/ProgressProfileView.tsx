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
import { getScenarioById } from '@/src/data/curriculum';
import { PLACEMENT_QUESTIONS } from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  getIsoDateKey,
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
  { rank: 'Bronze', minXp: 0 },
  { rank: 'Silver', minXp: 150 },
  { rank: 'Gold', minXp: 450 },
  { rank: 'Platinum', minXp: 900 },
  { rank: 'Diamond', minXp: 1800 },
] as const;

export default function ProgressProfileView({
  progress,
  onUpdateDailyGoalXp,
  onCompletePlacement,
  onJumpToScenario,
  onJumpToMistakeNotebook,
}: ProgressProfileViewProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [placementResult, setPlacementResult] = useState<PlacementResult | null>(null);

  const dueCount = useMemo(() => getDueSm2Cards(progress.cards).length, [progress.cards]);
  const todayXp = useMemo(() => getTodayXp(progress.xpByDate), [progress.xpByDate]);
  const rankInfo = useMemo(() => getLearnerRank(progress.xp), [progress.xp]);

  const avgPronunciation = useMemo(() => {
    if (progress.pronunciationHistory.length === 0) return null;
    const sum = progress.pronunciationHistory.reduce((s, r) => s + r.overallScore, 0);
    return Math.round(sum / progress.pronunciationHistory.length);
  }, [progress.pronunciationHistory]);

  // 12-week Echoic practice heatmap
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
    <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-hidden shadow-xl">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-charcoal-950">
            My Progress, Rank Podium &amp; CEFR Diagnostic
          </h1>
          <p className="text-xs text-charcoal-600">
            Hồ sơ học tập · Mục tiêu XP mỗi ngày · Heatmap 12 tuần · Bản đồ lỗi ngữ pháp
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuizOpen((v) => !v);
            setPlacementResult(null);
          }}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap shrink-0"
        >
          <Compass className="h-4 w-4" />
          <span>{quizOpen ? 'Close Diagnostic' : 'Take CEFR Placement Quiz'}</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-5">
        {/* LexiLingo Profile + Rank Podium + Editable Daily Goal Banner */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-charcoal-900 via-purple-950 to-charcoal-900 p-5 text-white shadow-md flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-sm">
                  <Trophy className="h-6 w-6 text-white" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-pink-300">
                    {rankInfo.rank} Rank · CEFR {progress.cefrLevel}
                  </p>
                  <h2 className="text-lg font-bold">English Immersion Learner</h2>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xl font-bold text-white">{progress.xp} XP</p>
                <p className="text-[11px] text-purple-200">
                  {rankInfo.nextRank && rankInfo.nextTargetXp !== null
                    ? `${rankInfo.nextTargetXp - progress.xp} XP to ${rankInfo.nextRank}`
                    : 'Top Diamond Rank!'}
                </p>
              </div>
            </div>

            {/* Milestone Rank Ladder (LexiLingo GamesHub Podium) */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-2 border-t border-white/10">
              {RANK_LADDER.map((tier) => {
                const unlocked = progress.xp >= tier.minXp;
                const current = rankInfo.rank === tier.rank;
                return (
                  <div
                    key={tier.rank}
                    className={`rounded-xl px-1.5 py-2 text-center transition-colors ${
                      current
                        ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                        : unlocked
                          ? 'bg-white/15 text-purple-100'
                          : 'bg-white/5 text-charcoal-400'
                    }`}
                  >
                    <p className="text-[11px] font-bold truncate">{tier.rank}</p>
                    <p className="text-[10px] tabular-nums opacity-80">{tier.minXp}+</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily XP Goal Card */}
          <div className="lg:col-span-5 rounded-3xl border border-purple-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-600 inline-flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5" />
                  Daily XP Goal
                </p>
                <p className="mt-1 text-lg font-bold text-charcoal-950 tabular-nums">
                  {todayXp} / {progress.dailyGoalXp} XP today
                </p>
              </div>
              <span className="text-xs font-bold text-pink-600 tabular-nums">
                {Math.min(
                  100,
                  Math.round((todayXp / Math.max(10, progress.dailyGoalXp)) * 100)
                )}
                %
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-charcoal-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-600 to-pink-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((todayXp / Math.max(10, progress.dailyGoalXp)) * 100)
                  )}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-charcoal-600">Select target:</span>
              <div className="inline-flex rounded-xl border border-charcoal-200 bg-charcoal-50 p-0.5 text-xs font-semibold">
                {DAILY_GOAL_OPTIONS.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => onUpdateDailyGoalXp(goal)}
                    className={`rounded-lg px-2.5 py-1 tabular-nums transition-colors ${
                      progress.dailyGoalXp === goal
                        ? 'bg-purple-600 text-white'
                        : 'text-charcoal-700 hover:text-charcoal-950'
                    }`}
                  >
                    {goal} XP
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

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
          {/* Echoic 12-Week Practice Heatmap */}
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

          {/* LexiLingo Error Pattern Knowledge Graph */}
          <section className="lg:col-span-6 rounded-2xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-charcoal-950">
                Error Pattern Knowledge Map
              </h3>
              <button
                type="button"
                onClick={onJumpToMistakeNotebook}
                className="text-xs font-semibold text-purple-700 hover:underline"
              >
                Open Mistake Notebook
              </button>
            </div>

            {errorKnowledgeItems.length === 0 ? (
              <div className="rounded-xl border border-charcoal-200 bg-charcoal-50 p-4 text-xs text-charcoal-600">
                Chưa ghi nhận lỗi ngữ pháp nào. Hãy trò chuyện trong{' '}
                <strong>3D Roleplay</strong> hoặc kiểm tra đoạn văn ở{' '}
                <strong>Practice Lab</strong> để hệ thống xây dựng bản đồ lỗ hổng ngữ pháp
                cá nhân hóa của bạn.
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
                        className="h-full rounded-full bg-gradient-to-r from-purple-600 to-pink-500"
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
