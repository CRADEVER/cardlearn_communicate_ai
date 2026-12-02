'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Search,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  GRAMMAR_TOPICS,
  COURSES_CATALOG,
  type CourseItem,
} from '@/src/data/coursesData';
import { getLessonForCourse } from '@/src/data/grammarLessonsPack';
import type { CefrLevel } from '@/src/data/learningContent';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { PracticeSubTab } from './PracticeLabHubView';

interface LearningRoadmapViewProps {
  completedScenarioIds?: string[];
  gamesCompleted?: number;
  pronunciationCount?: number;
  onLaunchScenario?: (scenarioId: string) => void;
  onNavigatePractice?: (
    subTab: PracticeSubTab,
    subGame?: 'writing' | 'detective'
  ) => void;
}

const LEVEL_FILTERS: Array<{ id: 'all' | CefrLevel; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'A1', label: 'A1 · Cơ bản' },
  { id: 'A2', label: 'A2 · Sơ cấp' },
  { id: 'B1', label: 'B1 · Trung cấp' },
  { id: 'B2', label: 'B2 · Trung cấp cao' },
];

export default function LearningRoadmapView(_props: LearningRoadmapViewProps) {
  const [grammarView, setGrammarView] = useState<'courses' | 'rules'>('courses');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'all' | CefrLevel>('all');
  const [activeLessonCourse, setActiveLessonCourse] =
    useState<CourseItem | null>(null);
  const [lessonAnswers, setLessonAnswers] = useState<Record<string, number>>({});

  // Quick grammar rules state
  const [selectedTopicId, setSelectedTopicId] = useState(GRAMMAR_TOPICS[0].id);
  const [topicAnswers, setTopicAnswers] = useState<Record<string, number>>({});

  const grammarCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COURSES_CATALOG.filter((course) => {
      if (course.category !== 'Ngữ pháp') return false;
      if (selectedLevel !== 'all' && course.cefr !== selectedLevel) return false;
      if (
        q &&
        !course.title.toLowerCase().includes(q) &&
        !course.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [searchQuery, selectedLevel]);

  const activeLesson = activeLessonCourse
    ? getLessonForCourse(activeLessonCourse.id)
    : undefined;

  const activeTopic =
    GRAMMAR_TOPICS.find((t) => t.id === selectedTopicId) ?? GRAMMAR_TOPICS[0];

  if (activeLessonCourse && activeLesson) {
    const answeredCount = activeLesson.questions.filter(
      (q) => lessonAnswers[q.id] !== undefined
    ).length;
    const correctCount = activeLesson.questions.filter(
      (q) => lessonAnswers[q.id] === q.correctIndex
    ).length;

    return (
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y p-3.5 sm:p-5 bg-white">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveLessonCourse(null);
                setLessonAnswers({});
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-700 hover:bg-slate-50 active:translate-y-0.5 transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại Ngữ pháp
            </button>

            <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-indigo-800 tabular-nums">
              Đã làm: {answeredCount}/{activeLesson.questions.length} · Đúng: {correctCount}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-emerald-700">
                {activeLessonCourse.level} · {activeLesson.questions.length} câu thực hành
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {activeLesson.title}
              </h1>
            </div>

            <div className="space-y-3.5">
              {activeLesson.questions.map((q, idx) => {
                const picked = lessonAnswers[q.id];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <p className="text-sm font-extrabold text-slate-900 leading-snug">
                        Câu {idx + 1}: {q.prompt}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(
                            q.prompt.replace(/_+/g, q.options[q.correctIndex] ?? ''),
                            { speed: 0.95 }
                          )
                        }
                        title="Nghe câu mẫu"
                        aria-label={`Nghe câu mẫu câu ${idx + 1}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-50"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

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
                              setLessonAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={`rounded-2xl border border-b-[3px] px-3.5 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold ${
                          isCorrect
                            ? 'bg-emerald-100/80 text-emerald-900'
                            : 'bg-amber-100/80 text-amber-900'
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

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y p-3.5 sm:p-5 bg-slate-50/50">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Ngữ pháp tiếng Anh
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Học các chuyên đề trọng tâm và thực hành câu hỏi trắc nghiệm có giải thích chi tiết.
            </p>
          </div>

          <div className="inline-flex flex-wrap max-w-full rounded-2xl border border-slate-200 bg-white p-1 gap-1 shadow-sm shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setGrammarView('courses')}
              className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all ${
                grammarView === 'courses'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Chuyên đề ({COURSES_CATALOG.filter((c) => c.category === 'Ngữ pháp').length})
            </button>
            <button
              type="button"
              onClick={() => setGrammarView('rules')}
              className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all ${
                grammarView === 'rules'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mẹo sửa lỗi ({GRAMMAR_TOPICS.length})
            </button>
          </div>
        </div>

        {grammarView === 'courses' ? (
          <>
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm bài học ngữ pháp (ví dụ: quá khứ, mạo từ, điều kiện)..."
                  className="w-full h-11 rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x touch-pan-x pb-1">
                {LEVEL_FILTERS.map((lv) => {
                  const active = selectedLevel === lv.id;
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      onClick={() => setSelectedLevel(lv.id)}
                      className={`snap-start rounded-2xl border-b-[3px] px-3.5 py-1.5 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all border shrink-0 ${
                        active
                          ? 'border-indigo-800 bg-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {lv.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {grammarCourses.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
                <BookOpen className="h-7 w-7 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  Không tìm thấy chuyên đề ngữ pháp phù hợp
                </p>
                <p className="text-xs text-slate-500">
                  Hãy thử xóa bộ lọc hoặc tìm bằng từ khóa khác.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {grammarCourses.map((course) => (
                  <div
                    key={course.id}
                    className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3.5 hover:border-indigo-300 transition-all"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-indigo-700">
                        <span className="inline-flex items-center gap-1.5">
                          <GraduationCap className="h-4 w-4" />
                          {course.level}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {course.durationLabel}
                        </span>
                      </div>

                      <h2 className="text-base font-extrabold text-slate-900">
                        {course.title}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {course.description}
                      </p>

                      <div className="flex items-center gap-2.5 text-xs font-extrabold text-slate-500 pt-0.5 tabular-nums">
                        <span>{course.lessonsCount} câu thực hành</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          +{course.xpReward} điểm
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveLessonCourse(course);
                        setLessonAnswers({});
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
                    >
                      Bắt đầu học
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible no-scrollbar snap-x touch-pan-x pb-1 lg:pb-0">
              {GRAMMAR_TOPICS.map((topic) => {
                const active = topic.id === activeTopic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopicId(topic.id)}
                    className={`snap-start min-w-[200px] lg:min-w-0 lg:w-full text-left rounded-2xl border border-b-[3px] p-3.5 transition-all shrink-0 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-900 truncate">
                        {topic.title}
                      </span>
                      <span className="text-xs font-extrabold text-indigo-700 shrink-0">
                        {topic.level}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
              <div className="space-y-2.5">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {activeTopic.title}
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeTopic.summaryVi}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <span className="block text-xs font-extrabold text-rose-700">
                      Hay nói nhầm
                    </span>
                    <p className="mt-1 text-sm font-medium text-rose-900 line-through">
                      {activeTopic.wrongExample}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <span className="block text-xs font-extrabold text-emerald-700">
                      Cách nói chuẩn
                    </span>
                    <p className="mt-1 text-sm font-extrabold text-emerald-900">
                      {activeTopic.rightExample}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2.5 border-t border-slate-100">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Bài tập áp dụng nhanh
                </h3>
                {activeTopic.questions.map((q, idx) => {
                  const picked = topicAnswers[q.id];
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
                                setTopicAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: optIdx,
                                }))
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
                          className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold ${
                            isCorrect
                              ? 'bg-emerald-100/80 text-emerald-900'
                              : 'bg-amber-100/80 text-amber-900'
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
        )}
      </div>
    </div>
  );
}
