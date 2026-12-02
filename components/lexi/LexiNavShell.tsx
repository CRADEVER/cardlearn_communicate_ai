'use client';

import type { ReactNode } from 'react';
import {
  Award,
  BookOpen,
  Box,
  Flame,
  GraduationCap,
  Home,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { CefrLevel } from '@/src/data/learningContent';

export type LexiMainTab = 'home' | 'roadmap' | 'tutor' | 'practice' | 'progress';

interface LexiNavShellProps {
  activeTab: LexiMainTab;
  onSelectTab: (tab: LexiMainTab) => void;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  dueCardsCount: number;
  unreviewedMistakesCount: number;
  activeScenarioTitle: string;
  onResetSession: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: LexiMainTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: typeof Home;
}> = [
  {
    id: 'home',
    label: 'Khám phá',
    shortLabel: 'Khám phá',
    subtitle: 'Sách · Podcast · Gợi ý hôm nay',
    icon: Home,
  },
  {
    id: 'roadmap',
    label: 'Học tập',
    shortLabel: 'Học tập',
    subtitle: 'Khám phá khóa học & Ngữ cảnh',
    icon: GraduationCap,
  },
  {
    id: 'tutor',
    label: 'Nhập vai 3D',
    shortLabel: 'Nhập vai 3D',
    subtitle: 'Hội thoại 3D & Phát âm',
    icon: Box,
  },
  {
    id: 'practice',
    label: 'Luyện tập',
    shortLabel: 'Luyện tập',
    subtitle: 'Từ vựng · Ngữ pháp · Luyện đề',
    icon: BookOpen,
  },
  {
    id: 'progress',
    label: 'Tài khoản',
    shortLabel: 'Tài khoản',
    subtitle: 'Tiến độ & Kiểm tra trình độ',
    icon: Award,
  },
];

export default function LexiNavShell({
  activeTab,
  onSelectTab,
  cefrLevel,
  xp,
  streakDays,
  dueCardsCount,
  unreviewedMistakesCount,
  activeScenarioTitle,
  onResetSession,
  children,
}: LexiNavShellProps) {
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="h-app w-full flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Thanh tiêu đề trên cùng - Nền trắng sạch, chữ rõ */}
      <header className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
        {/* Thương hiệu */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 text-left shrink-0 rounded-2xl py-1.5 pr-2 hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-md">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-slate-900">
              CradLearn AI
            </span>
            <span className="hidden sm:block text-xs font-medium text-slate-500">
              Học tiếng Anh giao tiếp thông minh
            </span>
          </div>
        </button>

        {/* Ngữ cảnh trang hiện tại */}
        <div className="hidden md:flex items-center gap-2 min-w-0 text-sm text-slate-500">
          <span className="font-bold text-slate-900 whitespace-nowrap">
            {activeNav.label}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            •
          </span>
          <span className="truncate font-medium text-slate-600">
            {activeTab === 'tutor' ? activeScenarioTitle : activeNav.subtitle}
          </span>
        </div>

        {/* Chỉ số học tập & Nút làm mới */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-sm font-bold tabular-nums whitespace-nowrap">
            <span className="text-indigo-700">Trình độ {cefrLevel}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-purple-700">{xp} điểm</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600">
              <Flame className="h-4 w-4 fill-amber-500 text-amber-500" />
              {streakDays} ngày
            </span>
          </div>

          <button
            type="button"
            onClick={onResetSession}
            title="Làm mới buổi hội thoại hiện tại"
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-4 text-sm font-bold text-slate-700 shadow-sm hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 active:translate-y-0 transition-all whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
        </div>
      </header>

      {/* Thân trang: Thanh điều hướng bên trái (Desktop) + Nội dung chính */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside
          aria-label="Điều hướng chính"
          className="hidden md:flex flex-col justify-between shrink-0 w-24 xl:w-64 border-r border-slate-200 bg-white p-3 gap-2"
        >
          <nav className="flex flex-col gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const badgeCount =
                item.id === 'practice'
                  ? dueCardsCount + unreviewedMistakesCount
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-all ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md border-b-[3px] border-indigo-800'
                      : 'text-slate-700 hover:bg-slate-100 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 transition-colors ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-indigo-600'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="hidden xl:block min-w-0 flex-1">
                    <span className="block text-sm font-bold leading-tight truncate">
                      {item.label}
                    </span>
                    <span
                      className={`block text-xs truncate mt-0.5 ${
                        active ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  </div>
                  {badgeCount > 0 && (
                    <span
                      className={`hidden xl:inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                        active
                          ? 'bg-white text-indigo-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Gợi ý nhanh gọn ở chân thanh điều hướng */}
          <div className="hidden xl:block rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs text-slate-700 space-y-1">
            <p className="font-bold text-indigo-900">Mẹo học hiệu quả</p>
            <p className="leading-relaxed text-slate-600">
              Luyện nói 5 phút mỗi ngày ở mục <strong>Nhập vai 3D</strong> và ôn từ vựng theo ngữ cảnh.
            </p>
          </div>
        </aside>

        {/* Nội dung chính */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-slate-50">
          {children}
        </div>
      </div>

      {/* Thanh điều hướng dưới cùng trên Mobile */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden shrink-0 border-t border-slate-200 bg-white px-2 py-1.5 flex items-center justify-around gap-1 pb-safe shadow-sm"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1 text-xs font-bold transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
