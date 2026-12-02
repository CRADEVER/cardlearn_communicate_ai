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
import { LEXI_COURSES, type LexiCourseItem } from '@/src/data/lexiCoursesData';
import { getLessonForCourse } from '@/src/data/lexiLessonsPack';
import type { CefrLevel } from '@/src/data/learningContent';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { PracticeSubTab } from './PracticeLabHubView';

interface LearningRoadmapViewProps {
  completedScenarioIds: string[];
  gamesCompleted: number;
  pronunciationCount: number;
  onLaunchScenario: (scenarioId: string) => void;
  onNavigatePractice: (
    subTab: PracticeSubTab,
    subGame?: 'writing' | 'detective'
  ) => void;
}

const LEVEL_FILTERS: Array<{ id: 'all' | CefrLevel; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'A1', label: 'A1 · Người mới' },
  { id: 'A2', label: 'A2 · Sơ cấp' },
  { id: 'B1', label: 'B1 · Trung cấp' },
  { id: 'B2', label: 'B2 · Trung cấp cao' },
  { id: 'C1', label: 'C1 · Nâng cao' },
];

export default function LearningRoadmapView({
  onLaunchScenario,
}: LearningRoadmapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'all' | CefrLevel>('all');
  const [activeLessonCourse, setActiveLessonCourse] =
    useState<LexiCourseItem | null>(null);
  const [lessonAnswers, setLessonAnswers] = useState<Record<string, number>>({});

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LEXI_COURSES.filter((course) => {
      if (selectedLevel !== 'all' && course.cefr !== selectedLevel) return false;
      if (
        q &&
        !course.title.toLowerCase().includes(q) &&
        !course.description.toLowerCase().includes(q) &&
        !course.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [searchQuery, selectedLevel]);

  const activeLesson = activeLessonCourse
    ? getLessonForCourse(activeLessonCourse.id)
    : undefined;

  if (activeLessonCourse && activeLesson) {
    const answeredCount = activeLesson.questions.filter(
      (q) => lessonAnswers[q.id] !== undefined
    ).length;
    const correctCount = activeLesson.questions.filter(
      (q) => lessonAnswers[q.id] === q.correctIndex
    ).length;

    return (
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveLessonCourse(null);
                setLessonAnswers({});
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-4 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-50 transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại Khóa học
            </button>

            <div className="rounded-full bg-indigo-50 border border-indigo-200 px-4 py-1.5 text-sm font-extrabold text-indigo-800 tabular-nums">
              Đã làm: {answeredCount}/{activeLesson.questions.length} · Đúng: {correctCount}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                {activeLessonCourse.level}
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
                {activeLesson.title}
              </h1>
            </div>

            <div className="space-y-4">
              {activeLesson.questions.map((q, idx) => {
                const picked = lessonAnswers[q.id];
                const answered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-base font-extrabold text-slate-900">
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
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-50"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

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
                              setLessonAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={`rounded-2xl border border-b-[3px] px-4 py-2.5 text-left text-sm font-extrabold transition-all ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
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

  // Chỉ giữ 2 nhóm: Ngữ pháp & Giao tiếp 3D (đã bỏ Tiếng Anh tổng quát và danh sách thừa bên dưới)
  const categories = ['Ngữ pháp', 'Giao tiếp 3D'] as const;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="space-y-4">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Khám phá khóa học
          </h1>

          <div className="relative">
            <Search className="h-5 w-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm khóa học..."
              className="w-full h-12 rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-sm font-bold text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin pb-1">
            {LEVEL_FILTERS.map((lv) => {
              const active = selectedLevel === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setSelectedLevel(lv.id)}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-all border ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lv.label}
                </button>
              );
            })}
          </div>
        </div>

        {categories.map((cat) => {
          const items = filteredCourses.filter((c) => c.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <BookOpen className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">{cat}</h2>
                <span className="text-xs font-extrabold text-slate-500">
                  ({items.length} khóa học)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((course) => (
                  <div
                    key={course.id}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
                  >
                    <div className="space-y-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${course.colorClass} px-3 py-1 text-xs font-extrabold text-white`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        {course.level}
                      </span>

                      <h3 className="text-base font-extrabold text-slate-900">
                        {course.title}
                      </h3>

                      <div className="flex items-center gap-3 text-xs font-extrabold text-slate-500 pt-1">
                        <span>{course.lessonsCount} câu / bài</span>
                        <span>•</span>
                        <span className="text-amber-600 inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          +{course.xpReward} điểm
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          course.targetType === 'roleplay' &&
                          course.scenarioId
                        ) {
                          onLaunchScenario(course.scenarioId);
                        } else {
                          setActiveLessonCourse(course);
                          setLessonAnswers({});
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
                    >
                      Bắt đầu học
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
