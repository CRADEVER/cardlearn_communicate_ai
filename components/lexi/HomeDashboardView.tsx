'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  ChevronRight,
  Flame,
  GraduationCap,
  Headphones,
  Sparkles,
} from 'lucide-react';
import { ALL_SCENARIOS, type CurriculumScenario } from '@/src/data/curriculum';
import type { DictionaryEntry } from '@/src/data/learningContent';
import {
  getTodayXp,
  type LearningProgressState,
} from '@/src/services/learningEngine';
import type { WordAnchorRect } from '../workspace/ChatStreamColumn';
import type { LexiMainTab } from './LexiNavShell';
import type { PracticeSubTab } from './PracticeLabHubView';
import PodcastAndBookReaderView from './PodcastAndBookReaderView';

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
  savedWords,
  onNavigateMain,
  onLaunchScenario,
  onSaveWordToDeck,
}: HomeDashboardViewProps) {
  const [readerMode, setReaderMode] = useState<'podcast' | 'book' | null>(null);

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

  const goalPct = Math.min(
    100,
    Math.round((todayXp / Math.max(10, progress.dailyGoalXp)) * 100)
  );

  if (readerMode) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
        <div className="max-w-4xl mx-auto">
          <PodcastAndBookReaderView
            mode={readerMode}
            onClose={() => setReaderMode(null)}
            savedWords={Array.from(savedWords)}
            onSaveWordToDeck={(word, meaningVi, ipa) =>
              onSaveWordToDeck({
                id: `book-word-${word.toLowerCase()}`,
                word,
                ipa: ipa ?? '/.../',
                pos: 'từ vựng',
                level: 'A2',
                meaningVi: meaningVi ?? '',
                exampleEn: '',
                exampleVi: '',
                collocations: [],
              })
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* 1. Nhập vai 3D & Mục tiêu hôm nay (LÊN ĐẦU TRANG CHỦ, nổi bật & ít chữ) */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-700 p-6 sm:p-7 text-white shadow-lg flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-white">
                <Sparkles className="h-3.5 w-3.5" />
                Nhập vai 3D &amp; Phát âm
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {nextScenario.title}
              </h1>
              <p className="text-sm font-bold text-indigo-100">
                Nhân vật: {nextScenario.modelConfig.characterName} · {nextScenario.level}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchScenario(nextScenario.scenarioId)}
                className="inline-flex items-center gap-2.5 rounded-2xl border-b-4 border-amber-600 bg-amber-400 px-6 py-3.5 text-base font-extrabold text-slate-950 shadow-md hover:-translate-y-0.5 hover:bg-amber-300 active:translate-y-0 transition-all"
              >
                <Box className="h-5 w-5" />
                Bắt đầu Nhập vai 3D
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateMain('grammar')}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-5 py-3.5 text-sm font-extrabold text-white hover:bg-white/25 transition-all"
              >
                <GraduationCap className="h-4 w-4" />
                Khóa học
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-base font-extrabold text-slate-900">
                Mục tiêu hôm nay
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-600">
                <Flame className="h-4 w-4 fill-amber-500 text-amber-500" />
                {progress.streakDays} ngày
              </span>
            </div>

            <div className="text-3xl font-extrabold text-indigo-700 tabular-nums">
              {todayXp} / {progress.dailyGoalXp} điểm
            </div>

            <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* 2. Khám phá (Đưa xuống dưới Nhập vai 3D, chỉ giữ chữ in đậm gọn gàng) */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900">Khám phá</h2>

          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
            {/* Sách của tuần */}
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-14 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 text-white p-2 flex flex-col justify-between shadow-sm shrink-0">
                  <span className="text-[10px] font-extrabold uppercase bg-black/20 rounded px-1 self-end">
                    A1
                  </span>
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-500">
                      Sách của tuần
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700">
                      A1
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Aesop&apos;s Fables
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReaderMode('book')}
                className="inline-flex items-center justify-center rounded-full border-b-4 border-teal-700 bg-teal-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 hover:bg-teal-600 active:translate-y-0 transition-all shrink-0"
              >
                Đọc ngay
              </button>
            </div>

            {/* Podcast */}
            <button
              type="button"
              onClick={() => setReaderMode('podcast')}
              className="w-full p-4 sm:px-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 shrink-0">
                  <Headphones className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    BBC Learning English Stories &amp; YouTube / Web
                  </h3>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
            </button>

            {/* Khóa học */}
            <button
              type="button"
              onClick={() => onNavigateMain('grammar')}
              className="w-full p-4 sm:px-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700 shrink-0">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    Khóa học Ngữ pháp &amp; Giao tiếp 3D
                  </h3>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
