'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Layers,
  LayoutDashboard,
  NotebookPen,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { DictionaryEntry } from '@/src/data/learningContent';
import type { AgentA2InlineError } from '@/src/services/agentA2';
import {
  getDueSm2Cards,
  type LearningProgressState,
  type PronunciationAssessmentResult,
  type Sm2Rating,
} from '@/src/services/learningEngine';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { VietnameseErrorStat } from '@/types/workspace';
import type { WordAnchorRect } from '../workspace/ChatStreamColumn';
import type { WritingAndGamesSubTab } from '../studio/WritingAndGamesView';
import VocabularyShadowingView from './VocabularyShadowingView';
import GrammarAndExamView from './GrammarAndExamView';

export type PracticeSubTab =
  | 'overview'
  | 'vocab'
  | 'grammar'
  | 'exam'
  | 'mistakes'
  | 'pronounce'
  | 'games'
  | 'reading';

interface PracticeLabHubViewProps {
  activeSubTab: PracticeSubTab;
  gamesSubTab: WritingAndGamesSubTab;
  onSelectSubTab: (tab: PracticeSubTab) => void;
  onSelectGamesSubTab: (tab: WritingAndGamesSubTab) => void;
  progress: LearningProgressState;
  errorStats: VietnameseErrorStat[];
  savedWords: Set<string>;
  importedPronounceText: string | null;
  onSendToPronounceLab: (sentence: string) => void;
  onRecordAssessment: (result: PronunciationAssessmentResult) => void;
  onSaveWordToDeck: (entry: DictionaryEntry) => void;
  onReviewSm2Card: (cardId: string, rating: Sm2Rating) => void;
  onSaveMySentence: (sentence: string) => void;
  onDeleteMySentence: (sentence: string) => void;
  onToggleMistakeReviewed: (mistakeId: string) => void;
  onDeleteMistake: (mistakeId: string) => void;
  onRewardXp: (xpDelta: number, practicedCategory?: string) => void;
  onWritingAnalyzed: (inlineErrors: AgentA2InlineError[]) => void;
  onLookupWord: (word: string, contextSentence: string, rect: WordAnchorRect) => void;
}

export default function PracticeLabHubView({
  activeSubTab,
  onSelectSubTab,
  progress,
  onRecordAssessment,
  onSaveWordToDeck,
  onReviewSm2Card,
  onToggleMistakeReviewed,
  onDeleteMistake,
  onRewardXp,
}: PracticeLabHubViewProps) {
  const [mistakeFilter, setMistakeFilter] = useState<
    'all' | 'unreviewed' | 'reviewed'
  >('all');

  const dueCards = useMemo(
    () => getDueSm2Cards(progress.cards),
    [progress.cards]
  );
  const unreviewedCount = useMemo(
    () => progress.mistakes.filter((m) => !m.reviewed).length,
    [progress.mistakes]
  );

  const filteredMistakes = useMemo(() => {
    if (mistakeFilter === 'unreviewed') {
      return progress.mistakes.filter((m) => !m.reviewed);
    }
    if (mistakeFilter === 'reviewed') {
      return progress.mistakes.filter((m) => m.reviewed);
    }
    return progress.mistakes;
  }, [mistakeFilter, progress.mistakes]);

  const SUB_TABS: Array<{
    id: PracticeSubTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    {
      id: 'vocab',
      label: 'Từ vựng & Shadowing',
      icon: Layers,
      count: dueCards.length,
    },
    { id: 'grammar', label: 'Ngữ pháp', icon: GraduationCap },
    { id: 'exam', label: 'Luyện đề', icon: ClipboardCheck },
    {
      id: 'mistakes',
      label: 'Sổ lỗi sai',
      icon: NotebookPen,
      count: unreviewedCount,
    },
  ];

  // Chuẩn hóa các tab cũ nếu được điều hướng từ nơi khác
  const normalizedTab: PracticeSubTab =
    activeSubTab === 'pronounce'
      ? 'vocab'
      : activeSubTab === 'reading' || activeSubTab === 'games'
        ? 'exam'
        : activeSubTab;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
      {/* Thanh tab con gọn gàng, nền trắng, nút bo tròn */}
      <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-thin shadow-sm">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = normalizedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-2xl border-b-[3px] px-4 py-2 text-sm font-bold whitespace-nowrap transition-all ${
                active
                  ? 'border-indigo-800 bg-indigo-600 text-white shadow-sm'
                  : 'border-transparent bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                    active
                      ? 'bg-white text-indigo-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Khu vực nội dung chính */}
      <div className="flex-1 min-h-0 rounded-3xl border border-slate-200 bg-white overflow-y-auto scrollbar-thin p-5 sm:p-7 shadow-sm">
        {normalizedTab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Trung tâm Luyện tập
              </h1>
              <p className="text-base text-slate-500 mt-1">
                Chọn một kỹ năng để luyện tập tập trung, không rối mắt.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onSelectSubTab('vocab')}
                className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-6 shadow-sm hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/40 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                    <Layers className="h-6 w-6" />
                  </span>
                  <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                  Từ vựng &amp; Shadowing
                </h3>
                <p className="text-sm text-slate-600">
                  Ôn thẻ từ vựng thông minh ({dueCards.length} thẻ cần ôn) và luyện đọc nhại lại câu mẫu.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectSubTab('grammar')}
                className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-6 shadow-sm hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/40 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <GraduationCap className="h-6 w-6" />
                  </span>
                  <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                  Luyện tập Ngữ pháp
                </h3>
                <p className="text-sm text-slate-600">
                  5 chuyên đề trọng tâm cho người Việt kèm bài tập trắc nghiệm chấm ngay.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectSubTab('exam')}
                className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-6 shadow-sm hover:-translate-y-0.5 hover:border-purple-300 hover:bg-purple-50/40 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
                    <ClipboardCheck className="h-6 w-6" />
                  </span>
                  <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-purple-600 transition-colors" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                  Luyện đề Tổng hợp
                </h3>
                <p className="text-sm text-slate-600">
                  Đề thi thử ngắn gồm giao tiếp ngữ cảnh, ngữ pháp và đọc hiểu có giải thích.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectSubTab('mistakes')}
                className="group text-left rounded-3xl border border-slate-200 border-b-4 bg-white p-6 shadow-sm hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50/40 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                    <NotebookPen className="h-6 w-6" />
                  </span>
                  <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-rose-600 transition-colors" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                  Sổ lỗi sai ({unreviewedCount})
                </h3>
                <p className="text-sm text-slate-600">
                  Xem lại những câu bạn vừa nói nhầm trong các buổi Nhập vai 3D.
                </p>
              </button>
            </div>
          </div>
        )}

        {normalizedTab === 'vocab' && (
          <VocabularyShadowingView
            cards={progress.cards}
            dueCards={dueCards}
            onReviewCard={onReviewSm2Card}
            onSaveWordToDeck={onSaveWordToDeck}
            onRecordShadowing={onRecordAssessment}
          />
        )}

        {normalizedTab === 'grammar' && (
          <GrammarAndExamView mode="grammar" onRewardXp={onRewardXp} />
        )}

        {normalizedTab === 'exam' && (
          <GrammarAndExamView mode="exam" onRewardXp={onRewardXp} />
        )}

        {normalizedTab === 'mistakes' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Sổ lỗi sai cá nhân
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Tổng hợp tự động từ các buổi luyện nói Nhập vai 3D.
                </p>
              </div>

              <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'unreviewed', label: 'Chưa ôn' },
                    { id: 'reviewed', label: 'Đã ôn' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMistakeFilter(f.id)}
                    className={`rounded-xl px-3.5 py-1.5 text-sm font-bold transition-all ${
                      mistakeFilter === f.id
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredMistakes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center space-y-2">
                <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
                <p className="text-base font-bold text-slate-700">
                  Chưa có lỗi nào trong mục này
                </p>
                <p className="text-sm text-slate-500">
                  Khi bạn luyện nói ở mục Nhập vai 3D, các lỗi cần chú ý sẽ tự động lưu vào đây.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMistakes.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        {m.category}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-base">
                        <span className="text-rose-700 line-through font-medium">
                          {m.original}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-emerald-700 font-extrabold">
                          {m.correction}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{m.explanationVi}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakPracticePhrase(m.correction, { speed: 0.9 })}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <Volume2 className="h-4 w-4" />
                        Nghe
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMistakeReviewed(m.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                          m.reviewed
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {m.reviewed ? 'Đã ôn' : 'Đánh dấu đã ôn'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMistake(m.id)}
                        title="Xóa khỏi sổ"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
