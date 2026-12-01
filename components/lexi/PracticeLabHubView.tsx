'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Gamepad2,
  Layers,
  LayoutDashboard,
  Mic,
  NotebookPen,
  SearchCode,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  GUIDED_READING_PASSAGES,
  type DictionaryEntry,
} from '@/src/data/learningContent';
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
import PronunciationLabView from '../studio/PronunciationLabView';
import VocabularyDeckView from '../studio/VocabularyDeckView';
import WritingAndGamesView, {
  type WritingAndGamesSubTab,
} from '../studio/WritingAndGamesView';

export type PracticeSubTab =
  | 'overview'
  | 'pronounce'
  | 'vocab'
  | 'mistakes'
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
  gamesSubTab,
  onSelectSubTab,
  onSelectGamesSubTab,
  progress,
  errorStats,
  savedWords,
  importedPronounceText,
  onSendToPronounceLab,
  onRecordAssessment,
  onSaveWordToDeck,
  onReviewSm2Card,
  onSaveMySentence,
  onDeleteMySentence,
  onToggleMistakeReviewed,
  onDeleteMistake,
  onRewardXp,
  onWritingAnalyzed,
  onLookupWord,
}: PracticeLabHubViewProps) {
  const [mistakeFilter, setMistakeFilter] = useState<'all' | 'unreviewed' | 'reviewed'>(
    'all'
  );
  const [selectedReadingId, setSelectedReadingId] = useState(
    GUIDED_READING_PASSAGES[0].id
  );
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>({});
  const [rewardedReadingIds, setRewardedReadingIds] = useState<Set<string>>(new Set());

  const dueCardsCount = useMemo(
    () => getDueSm2Cards(progress.cards).length,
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

  const activeReading =
    GUIDED_READING_PASSAGES.find((p) => p.id === selectedReadingId) ??
    GUIDED_READING_PASSAGES[0];
  const pickedReadingAnswer = readingAnswers[activeReading.id];
  const isReadingCorrect = pickedReadingAnswer === activeReading.correctIndex;

  const SUB_TABS: Array<{
    id: PracticeSubTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'pronounce', label: 'Pronounce & Shadow', icon: Mic },
    { id: 'vocab', label: 'Vocabulary SM-2', icon: Layers, count: dueCardsCount },
    {
      id: 'mistakes',
      label: 'Mistake Notebook',
      icon: NotebookPen,
      count: unreviewedCount,
    },
    { id: 'games', label: 'Games & Writing', icon: Gamepad2 },
    { id: 'reading', label: 'Guided Reading', icon: BookOpenCheck },
  ];

  const handleSelectReadingAnswer = (idx: number) => {
    setReadingAnswers((prev) => ({ ...prev, [activeReading.id]: idx }));
    if (idx === activeReading.correctIndex && !rewardedReadingIds.has(activeReading.id)) {
      setRewardedReadingIds((prev) => new Set(prev).add(activeReading.id));
      onRewardXp(15);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
      {/* LexiLingo PracticeLab Sub-Navigation Strip */}
      <div className="shrink-0 rounded-2xl border border-purple-500/25 bg-charcoal-900/95 px-3 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSubTab(tab.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                  : 'text-charcoal-300 hover:bg-charcoal-800 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-white/90' : 'text-pink-300'
                  }`}
                >
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. PRACTICE LAB OVERVIEW (LexiLingo PracticeLabPage) */}
      {activeSubTab === 'overview' && (
        <div className="flex-1 min-h-0 rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-charcoal-950">
                Practice Lab &amp; Mistake Notebook
              </h1>
              <p className="text-xs text-charcoal-600">
                Luyện phát âm khẩu hình, thẻ SM-2, sửa lỗi cá nhân, 5 trò chơi và đọc hiểu
                chạm từng từ.
              </p>
            </div>
          </div>

          {/* 3 Recommended Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-3xl border border-purple-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
                  Spaced Repetition · SM-2
                </span>
                <h2 className="text-base font-bold text-charcoal-950">
                  {dueCardsCount} Cards Due Today
                </h2>
                <p className="text-xs text-charcoal-600">
                  Ôn từ vựng kèm IPA, nghĩa tiếng Việt và cảnh báo bẫy dịch VN-EN.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSubTab('vocab')}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-3.5 text-xs font-bold text-white hover:bg-purple-700"
              >
                <span>Open SM-2 Deck</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-3xl border border-pink-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-pink-600">
                  Auto-Logged From AI Tutor
                </span>
                <h2 className="text-base font-bold text-charcoal-950">
                  {unreviewedCount} Mistakes to Review
                </h2>
                <p className="text-xs text-charcoal-600">
                  Mọi lỗi A2 bắt trong Roleplay và Writing Coach đều lưu tự động tại đây.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSubTab('mistakes')}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-3.5 text-xs font-bold text-white hover:bg-pink-700"
              >
                <span>Open Mistake Notebook</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  PronunciationCoach + EchoTalk
                </span>
                <h2 className="text-base font-bold text-charcoal-950">
                  Shadowing &amp; Mouth Tips
                </h2>
                <p className="text-xs text-charcoal-600">
                  Chấm 4 trụ cột, sóng âm micro trực tiếp, tốc độ 0.75x–1.15x và My Sentences.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSubTab('pronounce')}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 text-xs font-bold text-white hover:bg-purple-700"
              >
                <span>Launch Pronounce Lab</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Games & Guided Reading Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-charcoal-950">
                Games Hub &amp; Writing Coach
              </h3>
              <p className="text-xs text-charcoal-600">
                Luyện 5 mini-games: Error Detective, Sentence Order, Vocabulary Pairs, Word
                Scramble và Fill in the Blank.
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'detective', label: 'Error Detective' },
                    { id: 'order', label: 'Sentence Order' },
                    { id: 'scramble', label: 'Word Scramble' },
                    { id: 'fillblank', label: 'Fill in Blank' },
                    { id: 'writing', label: 'Writing Coach' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGamesSubTab(g.id);
                      onSelectSubTab('games');
                    }}
                    className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-charcoal-950">
                  Guided Reading (3 Passages)
                </h3>
                <p className="text-xs text-charcoal-600">
                  Đọc bài phân tầng A2–B2, chạm vào bất kỳ từ nào để tra IPA + lưu vào bộ thẻ
                  SM-2 ngay lập tức.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSubTab('reading')}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-purple-300 bg-white px-4 text-xs font-bold text-purple-800 hover:bg-purple-50 self-start"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Open Guided Reading</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRONOUNCE & SHADOW LAB */}
      {activeSubTab === 'pronounce' && (
        <PronunciationLabView
          initialCustomText={importedPronounceText}
          weakWords={progress.weakWords}
          savedWords={savedWords}
          mySentences={progress.mySentences}
          practiceHistory={progress.pronunciationHistory}
          onRecordAssessment={onRecordAssessment}
          onSaveWordToDeck={onSaveWordToDeck}
          onSaveMySentence={onSaveMySentence}
          onDeleteMySentence={onDeleteMySentence}
        />
      )}

      {/* 3. VOCABULARY SM-2 DECK */}
      {activeSubTab === 'vocab' && (
        <VocabularyDeckView
          cards={progress.cards}
          onReviewCard={onReviewSm2Card}
          onAddEntryToDeck={onSaveWordToDeck}
        />
      )}

      {/* 4. MISTAKE NOTEBOOK (LexiLingo MistakeNotebookPage) */}
      {activeSubTab === 'mistakes' && (
        <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-hidden shadow-xl">
          <div className="px-5 py-3.5 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-charcoal-950">
                Mistake Notebook
              </h2>
              <p className="text-xs text-charcoal-600">
                Sổ tay lỗi ngữ pháp &amp; collocation tự động ghi từ 3D Roleplay và Writing
                Coach
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-charcoal-200 bg-charcoal-100 p-0.5 text-xs font-semibold">
                {(
                  [
                    { id: 'all', label: `All (${progress.mistakes.length})` },
                    { id: 'unreviewed', label: `Unreviewed (${unreviewedCount})` },
                    {
                      id: 'reviewed',
                      label: `Reviewed (${progress.mistakes.length - unreviewedCount})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMistakeFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 transition-colors whitespace-nowrap ${
                      mistakeFilter === f.id
                        ? 'bg-purple-600 text-white'
                        : 'text-charcoal-700 hover:text-charcoal-950'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectGamesSubTab('detective');
                  onSelectSubTab('games');
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-3 text-xs font-bold text-white hover:brightness-110 whitespace-nowrap"
              >
                <SearchCode className="h-3.5 w-3.5" />
                <span>Practice in Error Detective</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
            {filteredMistakes.length === 0 ? (
              <div className="max-w-xl mx-auto rounded-3xl border border-charcoal-200 bg-white p-6 text-center space-y-2.5">
                <Sparkles className="h-7 w-7 text-purple-500 mx-auto" />
                <h3 className="text-sm font-bold text-charcoal-950">
                  {progress.mistakes.length === 0
                    ? 'Chưa có lỗi nào được ghi lại'
                    : 'Không có mục nào trong bộ lọc này'}
                </h3>
                <p className="text-xs text-charcoal-600">
                  Hãy thử nói hoặc viết một câu trong <strong>3D Roleplay</strong> hoặc{' '}
                  <strong>Writing Coach</strong> — mọi lỗi Agent A2 phát hiện sẽ xuất hiện tại
                  đây.
                </p>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-3">
                {filteredMistakes.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-2xl border p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      entry.reviewed
                        ? 'border-charcoal-200 bg-white/75 opacity-80'
                        : 'border-purple-200 bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="text-purple-700">
                          {entry.category.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true" className="text-charcoal-400">
                          ·
                        </span>
                        <span className="text-charcoal-500 capitalize">
                          {entry.source}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="rounded-lg bg-pink-50 px-2 py-0.5 text-pink-800 line-through">
                          {entry.original}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-charcoal-400" />
                        <span className="rounded-lg bg-purple-50 px-2 py-0.5 font-bold text-purple-900">
                          {entry.correction}
                        </span>
                      </div>

                      <p className="text-xs text-charcoal-600">{entry.explanationVi}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(entry.correction, { accent: 'US' })
                        }
                        title="Hear corrected phrase"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-xl border border-charcoal-200 text-purple-700 hover:bg-purple-50"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMistakeReviewed(entry.id)}
                        className={`h-8 inline-flex items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          entry.reviewed
                            ? 'border-purple-300 bg-purple-50 text-purple-800'
                            : 'border-charcoal-200 bg-white text-charcoal-700 hover:border-purple-400'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{entry.reviewed ? 'Reviewed' : 'Mark Reviewed'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteMistake(entry.id)}
                        title="Delete mistake note"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-xl border border-charcoal-200 text-charcoal-500 hover:border-pink-300 hover:text-pink-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. GAMES HUB & WRITING COACH */}
      {activeSubTab === 'games' && (
        <WritingAndGamesView
          initialSubTab={gamesSubTab}
          errorStats={errorStats}
          onRewardXp={onRewardXp}
          onSendToPronounceLab={(sentence) => {
            onSendToPronounceLab(sentence);
            onSelectSubTab('pronounce');
          }}
          onWritingAnalyzed={onWritingAnalyzed}
        />
      )}

      {/* 6. GUIDED READING WITH TAP-TO-LOOKUP IPA (LexiLingo Books/News + English-Learning Popup) */}
      {activeSubTab === 'reading' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
          <aside className="lg:col-span-4 min-h-0 rounded-3xl border border-purple-500/25 bg-charcoal-900 text-charcoal-50 p-4 space-y-2.5 overflow-y-auto scrollbar-thin shadow-xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
              Guided Reading Library
            </p>
            {GUIDED_READING_PASSAGES.map((passage) => {
              const active = passage.id === activeReading.id;
              return (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => setSelectedReadingId(passage.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-colors space-y-1 ${
                    active
                      ? 'border-pink-400 bg-purple-950/60 text-white'
                      : 'border-charcoal-700 bg-charcoal-800/70 text-charcoal-200 hover:border-purple-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-pink-300">{passage.category}</span>
                    <span className="text-purple-300">
                      {passage.level} · {passage.readMinutes}m
                    </span>
                  </div>
                  <p className="text-xs font-bold">{passage.title}</p>
                </button>
              );
            })}
          </aside>

          <section className="lg:col-span-8 min-h-0 rounded-3xl border border-purple-300/40 bg-charcoal-50 text-charcoal-950 overflow-y-auto scrollbar-thin p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
                  {activeReading.category} · CEFR {activeReading.level} · Tap any word for
                  IPA &amp; SM-2
                </p>
                <h2 className="text-lg font-bold text-charcoal-950 mt-0.5">
                  {activeReading.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(activeReading.paragraphs.join(' '), {
                    accent: 'US',
                    speed: 0.95,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 text-xs font-semibold text-white hover:bg-purple-700"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Listen Passage</span>
              </button>
            </div>

            {/* Interactive Word-Clickable Paragraphs */}
            <div className="rounded-2xl border border-charcoal-200 bg-white p-5 space-y-3 shadow-sm">
              {activeReading.paragraphs.map((para, pIdx) => (
                <p
                  key={pIdx}
                  className="text-sm sm:text-base text-charcoal-900 leading-relaxed"
                >
                  {para.split(/(\s+)/).map((tok, tIdx) => {
                    if (/^\s+$/.test(tok)) return tok;
                    const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
                    if (!clean) return tok;
                    return (
                      <button
                        key={`${pIdx}-${tIdx}`}
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          onLookupWord(clean, para, {
                            top: rect.top,
                            bottom: rect.bottom,
                            left: rect.left,
                          });
                        }}
                        className="inline rounded px-0.5 hover:bg-purple-100 hover:text-purple-900 transition-colors underline decoration-purple-300/60 decoration-dotted underline-offset-4"
                      >
                        {tok}
                      </button>
                    );
                  })}
                </p>
              ))}
            </div>

            {/* Comprehension Check */}
            <div className="rounded-2xl border border-purple-200 bg-white p-5 space-y-3 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-pink-600">
                Comprehension Check (+15 XP)
              </p>
              <p className="text-sm font-bold text-charcoal-950">
                {activeReading.question}
              </p>
              <div className="space-y-2">
                {activeReading.options.map((opt, idx) => {
                  const selected = pickedReadingAnswer === idx;
                  const right = idx === activeReading.correctIndex;
                  let style =
                    'border-charcoal-200 bg-charcoal-50 text-charcoal-900 hover:border-purple-400';
                  if (selected && right) {
                    style = 'border-purple-600 bg-purple-600 text-white';
                  } else if (selected && !right) {
                    style = 'border-pink-500 bg-pink-100 text-pink-900';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectReadingAnswer(idx)}
                      className={`w-full text-left rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {pickedReadingAnswer !== undefined && (
                <div
                  className={`rounded-xl border p-3 text-xs font-medium ${
                    isReadingCorrect
                      ? 'border-purple-300 bg-purple-50 text-purple-950'
                      : 'border-pink-300 bg-pink-50 text-pink-950'
                  }`}
                >
                  {isReadingCorrect
                    ? `Chính xác! ${activeReading.explanationVi}`
                    : 'Chưa đúng — hãy chạm lại đoạn văn trên để kiểm tra chi tiết nhé.'}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
