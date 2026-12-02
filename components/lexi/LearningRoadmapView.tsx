'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  GraduationCap,
  Search,
  Sparkles,
} from 'lucide-react';
import { ALL_SCENARIOS } from '@/src/data/curriculum';
import { LEXI_COURSES } from '@/src/data/lexiCoursesData';
import type { CefrLevel } from '@/src/data/learningContent';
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
  completedScenarioIds,
  onLaunchScenario,
  onNavigatePractice,
}: LearningRoadmapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'all' | CefrLevel>('all');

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

  const categories = ['Ngữ pháp', 'Tiếng Anh tổng quát', 'Giao tiếp 3D'] as const;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Tiêu đề + Thanh tìm kiếm khóa học (theo ảnh 2 LexiLingo) */}
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Khám phá khóa học
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Học tiếng Anh từng bước qua ngữ pháp, hội thoại đời sống và nhập vai 3D.
            </p>
          </div>

          <div className="relative">
            <Search className="h-5 w-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm khóa học..."
              className="w-full h-12 rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Bộ lọc trình độ CEFR */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin pb-1">
            {LEVEL_FILTERS.map((lv) => {
              const active = selectedLevel === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setSelectedLevel(lv.id)}
                  className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-all border ${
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

        {/* Các nhóm khóa học */}
        {categories.map((cat) => {
          const items = filteredCourses.filter((c) => c.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {cat}
                  </h2>
                  <span className="text-xs font-semibold text-slate-400">
                    ({items.length} khóa học)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((course) => (
                  <div
                    key={course.id}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
                  >
                    <div className="space-y-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${course.colorClass} px-3 py-1 text-xs font-bold text-white`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        {course.level}
                      </span>

                      <h3 className="text-base font-extrabold text-slate-900">
                        {course.title}
                      </h3>

                      <p className="text-sm text-slate-600 line-clamp-2">
                        {course.description}
                      </p>

                      <div className="flex items-center gap-3 text-xs font-bold text-slate-500 pt-1">
                        <span>{course.lessonsCount} bài học</span>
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
                        } else if (course.targetType === 'grammar') {
                          onNavigatePractice('grammar');
                        } else {
                          onNavigatePractice('vocab');
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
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

        {/* Danh sách các bài Nhập vai Ngữ cảnh 3D */}
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            Tất cả Tình huống Nhập vai 3D
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ALL_SCENARIOS.map((scenario, idx) => {
              const done = completedScenarioIds.includes(scenario.scenarioId);
              return (
                <div
                  key={scenario.scenarioId}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3 hover:border-indigo-300 transition-all"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                        Tình huống {idx + 1} · {scenario.level}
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
                    <p className="text-xs text-slate-600 line-clamp-2">
                      Nhân vật: <strong>{scenario.modelConfig.characterName}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLaunchScenario(scenario.scenarioId)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-800 transition-all"
                  >
                    <Box className="h-4 w-4" />
                    Mở Nhập vai 3D
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
