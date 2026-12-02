'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { ALL_EXAMS } from '@/src/data/exams';
import {
  GRAMMAR_TOPICS,
  type ExamPracticeSet,
} from '@/src/data/coursesData';
import {
  gradeExamSubmission,
  groupExamQuestionsIntoBlocks,
  parseUnderlinedSegments,
} from '@/src/utils/examHelpers';

interface GrammarAndExamViewProps {
  mode: 'grammar' | 'exam';
  onRewardXp: (xpDelta: number, practicedCategory?: string) => void;
}

interface SavedExamRecord {
  bestCorrect: number;
  total: number;
}

const EXAM_SCORES_STORAGE_KEY = 'cradlearn_exam_best_scores_v1';

function FormattedExamText({ text }: { text: string }) {
  const segments = parseUnderlinedSegments(text);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.underline ? (
          <u
            key={idx}
            className="underline decoration-2 underline-offset-4 decoration-indigo-600 font-extrabold text-indigo-950"
          >
            {seg.text}
          </u>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

export default function GrammarAndExamView({
  mode,
  onRewardXp,
}: GrammarAndExamViewProps) {
  // Grammar state
  const [selectedTopicId, setSelectedTopicId] = useState(GRAMMAR_TOPICS[0].id);
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, number>>(
    {}
  );
  const [rewardedTopics, setRewardedTopics] = useState<Set<string>>(new Set());

  // Exam state: mặc định null để hiện danh sách lựa chọn đề thi trước khi vào làm bài
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [examFilter, setExamFilter] = useState<'all' | 'thpt11' | 'general'>(
    'all'
  );
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');
  const [bestScores, setBestScores] = useState<Record<string, SavedExamRecord>>(
    {}
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EXAM_SCORES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, SavedExamRecord>;
        if (parsed && typeof parsed === 'object') {
          setBestScores(parsed);
        }
      }
    } catch {
      // Bỏ qua nếu môi trường không cho đọc localStorage
    }
  }, []);

  const activeTopic =
    GRAMMAR_TOPICS.find((t) => t.id === selectedTopicId) ?? GRAMMAR_TOPICS[0];

  const activeExam: ExamPracticeSet | null = useMemo(
    () =>
      selectedExamId
        ? ALL_EXAMS.find((e) => e.id === selectedExamId) ?? null
        : null,
    [selectedExamId]
  );

  const filteredExams = useMemo(() => {
    if (examFilter === 'all') return ALL_EXAMS;
    return ALL_EXAMS.filter((e) => (e.category ?? 'general') === examFilter);
  }, [examFilter]);

  const thpt11Count = useMemo(
    () => ALL_EXAMS.filter((e) => e.category === 'thpt11').length,
    []
  );
  const generalCount = useMemo(
    () => ALL_EXAMS.filter((e) => (e.category ?? 'general') === 'general').length,
    []
  );

  const handleSelectGrammarOption = (
    questionId: string,
    optionIdx: number,
    correctIdx: number
  ) => {
    if (grammarAnswers[questionId] !== undefined) return;
    setGrammarAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (optionIdx === correctIdx && !rewardedTopics.has(questionId)) {
      setRewardedTopics((prev) => new Set(prev).add(questionId));
      onRewardXp(10, 'Ngữ pháp');
    }
  };

  const handleOpenExam = (examId: string) => {
    setSelectedExamId(examId);
    setExamAnswers({});
    setExamSubmitted(false);
    setReviewFilter('all');
  };

  const handleBackToExamList = () => {
    setSelectedExamId(null);
    setExamAnswers({});
    setExamSubmitted(false);
    setReviewFilter('all');
  };

  const handleSubmitExam = () => {
    if (!activeExam) return;
    setExamSubmitted(true);
    const summary = gradeExamSubmission(activeExam, examAnswers);
    if (summary.xpEarned > 0) {
      onRewardXp(summary.xpEarned, 'Luyện đề');
    }
    setBestScores((prev) => {
      const existing = prev[activeExam.id];
      const nextBest =
        !existing || summary.correctCount > existing.bestCorrect
          ? { bestCorrect: summary.correctCount, total: summary.totalCount }
          : existing;
      const updated = { ...prev, [activeExam.id]: nextBest };
      try {
        window.localStorage.setItem(
          EXAM_SCORES_STORAGE_KEY,
          JSON.stringify(updated)
        );
      } catch {
        // Bỏ qua nếu không lưu được
      }
      return updated;
    });
  };

  if (mode === 'grammar') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Luyện tập Ngữ pháp
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Chọn chuyên đề để xem mẹo ngắn gọn và làm bài tập nhanh.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible no-scrollbar snap-x touch-pan-x pb-1 lg:pb-0">
            {GRAMMAR_TOPICS.map((topic) => {
              const active = topic.id === activeTopic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopicId(topic.id)}
                  className={`snap-start min-w-[200px] lg:min-w-0 lg:w-full text-left rounded-2xl border p-3.5 transition-all shrink-0 ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {topic.title}
                    </span>
                    <span className="text-xs font-bold text-indigo-700 shrink-0">
                      {topic.level}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
            <div className="space-y-2.5">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {activeTopic.title}
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeTopic.summaryVi}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                  <span className="block text-xs font-bold text-rose-700">
                    Hay nói nhầm
                  </span>
                  <p className="mt-1 text-sm font-medium text-rose-900 line-through">
                    {activeTopic.wrongExample}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <span className="block text-xs font-bold text-emerald-700">
                    Cách nói chuẩn
                  </span>
                  <p className="mt-1 text-sm font-bold text-emerald-900">
                    {activeTopic.rightExample}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="text-sm font-bold text-slate-900">
                Bài tập áp dụng nhanh
              </h4>
              {activeTopic.questions.map((q, idx) => {
                const picked = grammarAnswers[q.id];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                  >
                    <p className="text-sm font-bold text-slate-900">
                      Câu {idx + 1}: {q.prompt}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const chosen = picked === optIdx;
                        const rightOpt = optIdx === q.correctIndex;
                        let cls =
                          'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50';
                        if (answered) {
                          if (rightOpt) {
                            cls =
                              'border-emerald-400 bg-emerald-50 text-emerald-900';
                          } else if (chosen) {
                            cls = 'border-rose-400 bg-rose-50 text-rose-900';
                          } else {
                            cls = 'border-slate-200 bg-white text-slate-400';
                          }
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={answered}
                            onClick={() =>
                              handleSelectGrammarOption(
                                q.id,
                                optIdx,
                                q.correctIndex
                              )
                            }
                            className={`rounded-2xl border border-b-[3px] px-3.5 py-2 text-left text-sm font-bold transition-all ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`flex items-start gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm ${
                          isCorrect
                            ? 'bg-emerald-100/70 text-emerald-900'
                            : 'bg-amber-100/70 text-amber-900'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <span>{q.explanationVi}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MÀN HÌNH 1 (MẶC ĐỊNH): CHỌN ĐỀ THI ĐỂ VÀO KIỂM TRA
  if (!activeExam) {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Luyện đề kiểm tra
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Chọn một đề thi bên dưới để bắt đầu làm bài, chấm điểm tự động và xem giải thích chi tiết.
            </p>
          </div>

          <div className="inline-flex max-w-full overflow-x-auto no-scrollbar snap-x touch-pan-x rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: `Tất cả (${ALL_EXAMS.length})` },
                { id: 'thpt11', label: `Lớp 11 · TA0145 (${thpt11Count})` },
                { id: 'general', label: `Cơ bản (${generalCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setExamFilter(tab.id)}
                className={`snap-start rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all shrink-0 ${
                  examFilter === tab.id
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredExams.map((exam) => {
            const record = bestScores[exam.id];
            return (
              <div
                key={exam.id}
                className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="text-indigo-700">
                      {exam.sourceLabel ?? 'Bộ đề luyện tập'} · {exam.level}
                    </span>
                    {record && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 tabular-nums">
                        <Trophy className="h-3.5 w-3.5" />
                        Cao nhất: {record.bestCorrect}/{record.total}
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-extrabold text-slate-900">
                    {exam.title}
                  </h2>

                  {exam.subtitle && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {exam.subtitle}
                    </p>
                  )}

                  <div className="flex items-center gap-3 text-xs sm:text-sm font-bold text-slate-500 pt-0.5 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-slate-400" />
                      {exam.questions.length} câu hỏi
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-slate-400" />
                      {exam.durationMinutes} phút
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenExam(exam.id)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
                >
                  Vào làm bài
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // MÀN HÌNH 2: PHÒNG LÀM BÀI THI
  const scoreSummary = gradeExamSubmission(activeExam, examAnswers);
  const blocks = groupExamQuestionsIntoBlocks(activeExam.questions);

  const visibleBlocks =
    examSubmitted && reviewFilter === 'wrong'
      ? blocks
          .map((block) => ({
            ...block,
            items: block.items.filter(
              ({ question }) => examAnswers[question.id] !== question.correctIndex
            ),
          }))
          .filter((block) => block.items.length > 0)
      : blocks;

  return (
    <div className="space-y-4">
      {/* Thanh điều hướng đề thi */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
        <button
          type="button"
          onClick={handleBackToExamList}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-700 hover:bg-slate-50 active:translate-y-0.5 transition-all"
        >
          <ArrowLeft className="h-4 w-4" />
          Chọn đề khác
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs sm:text-sm font-extrabold text-slate-700 tabular-nums">
            Đã chọn: {scoreSummary.answeredCount}/{scoreSummary.totalCount} câu
          </span>
          {!examSubmitted && (
            <button
              type="button"
              onClick={handleSubmitExam}
              className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
            >
              <ClipboardCheck className="h-4 w-4" />
              Nộp bài
            </button>
          )}
        </div>
      </div>

      {/* Tiêu đề đề thi & Kết quả sau khi nộp */}
      <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-extrabold text-indigo-700">
              {activeExam.sourceLabel ?? 'Bộ đề luyện tập'} · {activeExam.level} ·{' '}
              {activeExam.durationMinutes} phút
            </p>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
              {activeExam.title}
            </h1>
          </div>

          {examSubmitted && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-right tabular-nums">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Đúng {scoreSummary.correctCount}/{scoreSummary.totalCount} câu ({scoreSummary.accuracyPct}%)
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-emerald-700 mt-0.5">
                Điểm quy đổi: {scoreSummary.scoreOutOf10.toFixed(1)} / 10
              </p>
            </div>
          )}
        </div>

        {examSubmitted && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
            <div className="inline-flex flex-wrap max-w-full rounded-2xl border border-slate-200 bg-white p-1 gap-1">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold transition-all ${
                  reviewFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tất cả câu ({scoreSummary.totalCount})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold transition-all ${
                  reviewFilter === 'wrong'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Câu sai / trống ({scoreSummary.totalCount - scoreSummary.correctCount})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setExamAnswers({});
                setExamSubmitted(false);
                setReviewFilter('all');
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-700 hover:bg-slate-50 transition-all"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại đề này
            </button>
          </div>
        )}
      </div>

      {/* Danh sách khối câu hỏi (gom đoạn văn theo passageId) */}
      {visibleBlocks.length === 0 ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-7 text-center space-y-2">
          <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
          <p className="text-base font-extrabold text-emerald-900">
            Tuyệt vời! Bạn trả lời đúng toàn bộ câu hỏi trong đề này.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBlocks.map((block) => (
            <div
              key={block.blockId}
              className={
                block.passage
                  ? 'rounded-3xl border border-indigo-200 bg-indigo-50/30 p-3.5 sm:p-4 space-y-3.5'
                  : 'space-y-3.5'
              }
            >
              {block.passage && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2 shadow-sm">
                  {block.passageTitle && (
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-indigo-700">
                      <BookOpen className="h-4 w-4 shrink-0" />
                      <span>{block.passageTitle}</span>
                    </div>
                  )}
                  <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    <FormattedExamText text={block.passage} />
                  </div>
                </div>
              )}

              <div className="space-y-3.5">
                {block.items.map(({ question: q, questionNumber }) => {
                  const picked = examAnswers[q.id];
                  const isCorrect = picked === q.correctIndex;
                  const optionLetters = ['A', 'B', 'C', 'D'];
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-indigo-700">
                        <span>{q.section}</span>
                        {examSubmitted && (
                          <span
                            className={
                              isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }
                          >
                            {isCorrect ? 'Đúng' : 'Chưa đúng'}
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-bold text-slate-900 whitespace-pre-line leading-relaxed">
                        <span className="font-extrabold">
                          Câu {questionNumber}:{' '}
                        </span>
                        <FormattedExamText text={q.prompt} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const chosen = picked === optIdx;
                          const rightOpt = optIdx === q.correctIndex;
                          let cls =
                            'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50';
                          if (examSubmitted) {
                            if (rightOpt) {
                              cls =
                                'border-emerald-500 bg-emerald-50 text-emerald-950';
                            } else if (chosen) {
                              cls = 'border-rose-400 bg-rose-50 text-rose-950';
                            } else {
                              cls = 'border-slate-200 bg-white text-slate-400';
                            }
                          } else if (chosen) {
                            cls =
                              'border-indigo-600 bg-indigo-50 text-indigo-950';
                          }

                          return (
                            <button
                              key={`${q.id}-${optIdx}`}
                              type="button"
                              disabled={examSubmitted}
                              onClick={() =>
                                setExamAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: optIdx,
                                }))
                              }
                              className={`rounded-2xl border border-b-[3px] px-3.5 py-2.5 text-left text-sm font-bold transition-all flex items-start gap-2 ${cls}`}
                            >
                              <span className="font-extrabold shrink-0">
                                {optionLetters[optIdx] ?? optIdx + 1}.
                              </span>
                              <span>
                                <FormattedExamText text={opt} />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {examSubmitted && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                          <strong className="text-indigo-700">Giải thích: </strong>
                          {q.explanationVi}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Nút Nộp bài / Làm lại cuối trang */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        {!examSubmitted ? (
          <button
            type="button"
            onClick={handleSubmitExam}
            className="inline-flex items-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
          >
            <ClipboardCheck className="h-4 w-4" />
            Nộp bài &amp; Xem đáp án
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setExamAnswers({});
                setExamSubmitted(false);
                setReviewFilter('all');
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 transition-all"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại đề này
            </button>
            <button
              type="button"
              onClick={handleBackToExamList}
              className="inline-flex items-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700 transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              Chọn đề thi khác
            </button>
          </>
        )}
      </div>
    </div>
  );
}
