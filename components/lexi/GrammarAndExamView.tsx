'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  EXAM_PRACTICE_SETS,
  GRAMMAR_TOPICS,
} from '@/src/data/lexiCoursesData';

interface GrammarAndExamViewProps {
  mode: 'grammar' | 'exam';
  onRewardXp: (xpDelta: number, practicedCategory?: string) => void;
}

export default function GrammarAndExamView({
  mode,
  onRewardXp,
}: GrammarAndExamViewProps) {
  // Grammar state
  const [selectedTopicId, setSelectedTopicId] = useState(GRAMMAR_TOPICS[0].id);
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, number>>({});
  const [rewardedTopics, setRewardedTopics] = useState<Set<string>>(new Set());

  // Exam state
  const [selectedExamId, setSelectedExamId] = useState(EXAM_PRACTICE_SETS[0].id);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);

  const activeTopic =
    GRAMMAR_TOPICS.find((t) => t.id === selectedTopicId) ?? GRAMMAR_TOPICS[0];
  const activeExam =
    EXAM_PRACTICE_SETS.find((e) => e.id === selectedExamId) ??
    EXAM_PRACTICE_SETS[0];

  const handleSelectGrammarOption = (questionId: string, optionIdx: number, correctIdx: number) => {
    if (grammarAnswers[questionId] !== undefined) return;
    setGrammarAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (optionIdx === correctIdx && !rewardedTopics.has(questionId)) {
      setRewardedTopics((prev) => new Set(prev).add(questionId));
      onRewardXp(10, 'Ngữ pháp');
    }
  };

  const handleSubmitExam = () => {
    setExamSubmitted(true);
    const correctCount = activeExam.questions.filter(
      (q) => examAnswers[q.id] === q.correctIndex
    ).length;
    if (correctCount > 0) {
      onRewardXp(correctCount * 15, 'Luyện đề');
    }
  };

  if (mode === 'grammar') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Luyện tập Ngữ pháp
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Chọn chuyên đề để xem mẹo ngắn gọn và làm bài tập nhanh.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Danh sách chuyên đề */}
          <div className="lg:col-span-4 space-y-2.5">
            {GRAMMAR_TOPICS.map((topic) => {
              const active = topic.id === activeTopic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopicId(topic.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {topic.title}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-100">
                      {topic.level}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Nội dung chuyên đề + Bài tập */}
          <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="space-y-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                {activeTopic.title}
              </h3>
              <p className="text-base text-slate-700 leading-relaxed">
                {activeTopic.summaryVi}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                  <span className="block text-xs font-bold uppercase text-rose-700">
                    Hay nói nhầm
                  </span>
                  <p className="mt-1 text-sm font-medium text-rose-900 line-through">
                    {activeTopic.wrongExample}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <span className="block text-xs font-bold uppercase text-emerald-700">
                    Cách nói chuẩn
                  </span>
                  <p className="mt-1 text-sm font-bold text-emerald-900">
                    {activeTopic.rightExample}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h4 className="text-base font-bold text-slate-900">
                Bài tập áp dụng nhanh
              </h4>
              {activeTopic.questions.map((q, idx) => {
                const picked = grammarAnswers[q.id];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                  >
                    <p className="text-base font-bold text-slate-900">
                      Câu {idx + 1}: {q.prompt}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                            className={`rounded-2xl border border-b-[3px] px-4 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm ${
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

  // Chế độ Luyện đề
  const correctTotal = activeExam.questions.filter(
    (q) => examAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Luyện đề Tổng hợp
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Kiểm tra nhanh phản xạ giao tiếp, ngữ pháp và đọc hiểu.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAM_PRACTICE_SETS.map((exam) => {
            const active = exam.id === activeExam.id;
            return (
              <button
                key={exam.id}
                type="button"
                onClick={() => {
                  setSelectedExamId(exam.id);
                  setExamAnswers({});
                  setExamSubmitted(false);
                }}
                className={`inline-flex items-center gap-2 rounded-2xl border border-b-[3px] px-4 py-2 text-sm font-bold transition-all ${
                  active
                    ? 'border-indigo-700 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FileText className="h-4 w-4" />
                {exam.title}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              Cấp độ: {activeExam.level}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
              {activeExam.questions.length} câu · ~{activeExam.durationMinutes} phút
            </span>
          </div>

          {examSubmitted && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-sm font-extrabold text-emerald-800">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Kết quả: {correctTotal}/{activeExam.questions.length} câu đúng
            </div>
          )}
        </div>

        <div className="space-y-4">
          {activeExam.questions.map((q, idx) => {
            const picked = examAnswers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    {q.section}
                  </span>
                </div>

                {q.passage && (
                  <p className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-700 leading-relaxed">
                    {q.passage}
                  </p>
                )}

                <p className="text-base font-bold text-slate-900">
                  Câu {idx + 1}: {q.prompt}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const chosen = picked === optIdx;
                    const rightOpt = optIdx === q.correctIndex;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-indigo-300';
                    if (examSubmitted) {
                      if (rightOpt) {
                        cls =
                          'border-emerald-400 bg-emerald-50 text-emerald-900';
                      } else if (chosen) {
                        cls = 'border-rose-400 bg-rose-50 text-rose-900';
                      }
                    } else if (chosen) {
                      cls = 'border-indigo-500 bg-indigo-50 text-indigo-900';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={examSubmitted}
                        onClick={() =>
                          setExamAnswers((prev) => ({
                            ...prev,
                            [q.id]: optIdx,
                          }))
                        }
                        className={`rounded-2xl border border-b-[3px] px-4 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {examSubmitted && (
                  <p className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700">
                    <strong className="text-indigo-700">Giải thích: </strong>
                    {q.explanationVi}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {!examSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitExam}
              className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
            >
              <ClipboardCheck className="h-5 w-5" />
              Nộp bài &amp; Xem đáp án
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setExamAnswers({});
                setExamSubmitted(false);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại đề này
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
