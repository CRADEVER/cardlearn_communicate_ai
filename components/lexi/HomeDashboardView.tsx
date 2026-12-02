'use client';

import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Layers,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ALL_SCENARIOS, type CurriculumScenario } from '@/src/data/curriculum';
import {
  DICTIONARY_ENTRIES,
  type DictionaryEntry,
} from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  getTodayXp,
  type LearningProgressState,
} from '@/src/services/learningEngine';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { WordAnchorRect } from '../workspace/ChatStreamColumn';
import type { LexiMainTab } from './LexiNavShell';
import type { PracticeSubTab } from './PracticeLabHubView';

interface HomeDashboardViewProps {
  progress: LearningProgressState;
  activeScenario: CurriculumScenario;
  savedWords: Set<string>;
  onNavigateMain: (tab: LexiMainTab) => void;
  onLaunchScenario: (scenarioId: string) => void;
  onNavigatePractice: (
    subTab: PracticeSubTab,
    subGame?: 'writing' | 'detective'
  ) => void;
  onSaveWordToDeck: (entry: DictionaryEntry) => void;
  onLookupWord: (
    word: string,
    contextSentence: string,
    rect: WordAnchorRect
  ) => void;
}

export default function HomeDashboardView({
  progress,
  activeScenario,
  onNavigateMain,
  onLaunchScenario,
  onNavigatePractice,
}: HomeDashboardViewProps) {
  const dueCardsCount = useMemo(
    () => getDueSm2Cards(progress.cards).length,
    [progress.cards]
  );
  const todayXp = useMemo(
    () => getTodayXp(progress.xpByDate),
    [progress.xpByDate]
  );

  const nextScenario = useMemo(() => {
    return (
      ALL_SCENARIOS.find(
        (s) => !progress.completedScenarioIds.includes(s.scenarioId)
      ) ?? activeScenario
    );
  }, [activeScenario, progress.completedScenarioIds]);

  const wordOfDay = useMemo(() => {
    const dayIndex = new Date().getUTCDate() % DICTIONARY_ENTRIES.length;
    return DICTIONARY_ENTRIES[dayIndex] ?? DICTIONARY_ENTRIES[0];
  }, []);

  const goalPct = Math.min(
    100,
    Math.round((todayXp / Math.max(10, progress.dailyGoalXp)) * 100)
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Thẻ chào mừng & Bài học tiếp theo - Gọn, chữ to, nổi bật */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Bài học tiếp theo dành cho bạn
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {nextScenario.title}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed">
              Nhập vai cùng nhân vật 3D{' '}
              <strong className="text-slate-900">
                {nextScenario.modelConfig.characterName}
              </strong>{' '}
              và nhận sửa phát âm, ngữ pháp ngay lập tức.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchScenario(nextScenario.scenarioId)}
                className="inline-flex items-center gap-2.5 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-6 py-3.5 text-base font-bold text-white shadow-md hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
              >
                <Box className="h-5 w-5" />
                Bắt đầu Nhập vai 3D
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateMain('roadmap')}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-5 py-3.5 text-base font-bold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-0 transition-all"
              >
                <GraduationCap className="h-5 w-5 text-indigo-600" />
                Xem tất cả Khóa học
              </button>
            </div>
          </div>

          {/* Mục tiêu hôm nay gọn nhẹ */}
          <div className="shrink-0 rounded-3xl border border-indigo-100 bg-indigo-50/60 p-5 min-w-[220px] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-indigo-950">
                Mục tiêu hôm nay
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-amber-600 shadow-sm">
                <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {progress.streakDays} ngày
              </span>
            </div>

            <div className="text-2xl font-extrabold text-indigo-700 tabular-nums">
              {todayXp} / {progress.dailyGoalXp}{' '}
              <span className="text-sm font-bold text-slate-600">điểm</span>
            </div>

            <div className="h-3 w-full rounded-full bg-white overflow-hidden border border-indigo-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4 Lối tắt chính - Nút to, bo tròn, ít chữ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigateMain('roadmap')}
            className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-5 shadow-sm hover:-translate-y-1 hover:border-indigo-300 transition-all space-y-2.5"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <GraduationCap className="h-6 w-6" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              Khóa học
            </h2>
            <p className="text-sm text-slate-500">
              Lộ trình bài bản theo từng cấp độ
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePractice('vocab')}
            className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-5 shadow-sm hover:-translate-y-1 hover:border-purple-300 transition-all space-y-2.5"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
              <Layers className="h-6 w-6" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              Từ vựng &amp; Shadowing
            </h2>
            <p className="text-sm text-slate-500">
              {dueCardsCount > 0
                ? `${dueCardsCount} thẻ chờ ôn hôm nay`
                : 'Nghe mẫu & nhại lại từ vựng'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePractice('grammar')}
            className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-5 shadow-sm hover:-translate-y-1 hover:border-emerald-300 transition-all space-y-2.5"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <BookOpen className="h-6 w-6" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              Luyện Ngữ pháp
            </h2>
            <p className="text-sm text-slate-500">
              5 chuyên đề cốt lõi kèm bài tập
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePractice('exam')}
            className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-5 shadow-sm hover:-translate-y-1 hover:border-amber-300 transition-all space-y-2.5"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              Luyện đề
            </h2>
            <p className="text-sm text-slate-500">
              Kiểm tra nhanh kèm giải thích chi tiết
            </p>
          </button>
        </div>

        {/* Từ vựng gợi ý hôm nay */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Từ vựng gợi ý hôm nay
            </span>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="text-xl font-extrabold text-slate-900">
                {wordOfDay.word}
              </h3>
              <span className="text-sm text-slate-500">{wordOfDay.ipa}</span>
              <span className="text-base font-bold text-emerald-700">
                — {wordOfDay.meaningVi}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakPracticePhrase(wordOfDay.word, { speed: 0.95 })}
            className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-5 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100 active:translate-y-0.5 transition-all shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            Nghe phát âm
          </button>
        </div>
      </div>
    </div>
  );
}
