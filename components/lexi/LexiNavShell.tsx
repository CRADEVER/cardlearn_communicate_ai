'use client';

import type { ReactNode } from 'react';
import {
  Award,
  BookOpen,
  Box,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Home,
  Layers,
  NotebookPen,
  Sparkles,
} from 'lucide-react';
import type { CefrLevel } from '@/src/data/learningContent';

export type LexiMainTab =
  | 'home'
  | 'tutor'
  | 'grammar'
  | 'vocabulary'
  | 'exam'
  | 'mistakes'
  | 'progress';

interface LexiNavShellProps {
  activeTab: LexiMainTab;
  onSelectTab: (tab: LexiMainTab) => void;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  dueCardsCount: number;
  unreviewedMistakesCount: number;
  activeScenarioTitle: string;
  onResetSession?: () => void;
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
    id: 'tutor',
    label: 'Nhập vai',
    shortLabel: 'Nhập vai',
    subtitle: 'Hội thoại 3D & Phát âm',
    icon: Box,
  },
  {
    id: 'grammar',
    label: 'Ngữ pháp',
    shortLabel: 'Ngữ pháp',
    subtitle: 'Bài học & Quy tắc trọng tâm',
    icon: GraduationCap,
  },
  {
    id: 'vocabulary',
    label: 'Từ vựng',
    shortLabel: 'Từ vựng',
    subtitle: 'Gói Oxford 3000 & Shadowing',
    icon: Layers,
  },
  {
    id: 'exam',
    label: 'Luyện đề',
    shortLabel: 'Luyện đề',
    subtitle: 'Bộ đề theo trình độ',
    icon: ClipboardCheck,
  },
  {
    id: 'mistakes',
    label: 'Sổ lỗi sai',
    shortLabel: 'Lỗi sai',
    subtitle: 'Tổng hợp lỗi cần ôn lại',
    icon: NotebookPen,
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
  children,
}: LexiNavShellProps) {
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="h-app w-full flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Thanh tiêu đề trên cùng - Gọn, chỉ giữ chữ in đậm */}
      <header className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
        {/* Thương hiệu ATEA */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 text-left shrink-0 rounded-2xl py-1.5 pr-2 hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <span className="inline-flex h-10 px-2.5 items-center justify-center gap-1 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-md text-xs font-extrabold tracking-wide">
            <Sparkles className="h-4 w-4 shrink-0" />
            ATEA
          </span>
          <span className="hidden sm:block text-base font-extrabold tracking-tight text-slate-900">
            All Things English with AI
          </span>
        </button>

        {/* Tiêu đề trang hiện tại (chỉ in đậm, bỏ dòng chữ thường) */}
        <div className="hidden md:flex items-center min-w-0">
          <span className="text-base font-extrabold text-slate-900 whitespace-nowrap">
            {activeNav.label}
          </span>
        </div>

        {/* Chỉ số học tập */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-sm font-extrabold tabular-nums whitespace-nowrap">
            <span className="text-indigo-700">{cefrLevel}</span>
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
                item.id === 'vocabulary'
                  ? dueCardsCount
                  : item.id === 'mistakes'
                    ? unreviewedMistakesCount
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
                    <span className="block text-sm font-extrabold leading-tight truncate">
                      {item.label}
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
