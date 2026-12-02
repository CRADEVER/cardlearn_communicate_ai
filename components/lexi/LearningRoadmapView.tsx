'use client';

import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { ALL_SCENARIOS } from '@/src/data/curriculum';
import { LEXI_COURSES } from '@/src/data/lexiCoursesData';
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

export default function LearningRoadmapView({
  completedScenarioIds,
  onLaunchScenario,
  onNavigatePractice,
}: LearningRoadmapViewProps) {
  const completedCount = useMemo(
    () =>
      ALL_SCENARIOS.filter((s) =>
        completedScenarioIds.includes(s.scenarioId)
      ).length,
    [completedScenarioIds]
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Khóa học tổng hợp theo chuẩn LexiLingo */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Khóa học tiếng Anh
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Chọn khóa học phù hợp để luyện giao tiếp ngữ cảnh, ngữ pháp và phát âm.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 border border-indigo-100 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
              Đã hoàn thành {completedCount}/{ALL_SCENARIOS.length} bài nhập vai
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {LEXI_COURSES.map((course) => (
              <div
                key={course.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${course.colorClass} px-3 py-1 text-xs font-bold text-white`}
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      {course.level}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {course.lessonsCount} bài · {course.durationLabel}
                    </span>
                  </div>

                  <h2 className="text-lg font-extrabold text-slate-900">
                    {course.title}
                  </h2>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {course.description}
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      if (course.targetType === 'roleplay' && course.scenarioId) {
                        onLaunchScenario(course.scenarioId);
                      } else if (course.targetType === 'grammar') {
                        onNavigatePractice('grammar');
                      } else {
                        onNavigatePractice('vocab');
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
                  >
                    Vào học ngay
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Danh sách các bài Nhập vai Ngữ cảnh 3D */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Bài học Ngữ cảnh &amp; Nhập vai 3D
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Thực hành các tình huống đời sống thật cùng nhân vật 3D và nhận chấm điểm phát âm.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ALL_SCENARIOS.map((scenario, idx) => {
              const done = completedScenarioIds.includes(scenario.scenarioId);
              return (
                <div
                  key={scenario.scenarioId}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                        Bài {idx + 1} · {scenario.level}
                      </span>
                      {done && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Đã xong
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">
                      {scenario.title}
                    </h3>

                    <p className="text-sm text-slate-600 line-clamp-2">
                      Nhân vật: <strong>{scenario.modelConfig.characterName}</strong> — {scenario.objective}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLaunchScenario(scenario.scenarioId)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-800 transition-all"
                  >
                    <Box className="h-4 w-4" />
                    Mở Nhập vai 3D
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Lối tắt nhanh sang Ngữ pháp & Luyện đề */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900">
              Muốn củng cố Ngữ pháp hoặc làm Đề thử?
            </h3>
            <p className="text-sm text-slate-600">
              Chuyển nhanh sang khu vực Luyện tập với giao diện riêng, không rối mắt.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigatePractice('grammar')}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 border-b-[3px] bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
            >
              <BookOpen className="h-4 w-4" />
              Luyện Ngữ pháp
            </button>
            <button
              type="button"
              onClick={() => onNavigatePractice('exam')}
              className="inline-flex items-center gap-2 rounded-2xl border border-purple-200 border-b-[3px] bg-purple-50 px-4 py-2.5 text-sm font-bold text-purple-800 hover:bg-purple-100 transition-all"
            >
              <GraduationCap className="h-4 w-4" />
              Luyện đề tổng hợp
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
