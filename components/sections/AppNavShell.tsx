'use client';

import type { ReactNode } from 'react';
import {
  Award,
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

export type MainTab =
  | 'home'
  | 'tutor'
  | 'grammar'
  | 'vocabulary'
  | 'exam'
  | 'mistakes'
  | 'progress';

interface AppNavShellProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  dueCardsCount: number;
  unreviewedMistakesCount: number;
  activeScenarioTitle?: string;
  onResetSession?: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Khám phá', shortLabel: 'Khám phá', icon: Home },
  { id: 'tutor', label: 'Nhập vai', shortLabel: 'Nhập vai', icon: Box },
  { id: 'grammar', label: 'Ngữ pháp', shortLabel: 'Ngữ pháp', icon: GraduationCap },
  { id: 'vocabulary', label: 'Từ vựng', shortLabel: 'Từ vựng', icon: Layers },
  { id: 'exam', label: 'Luyện đề', shortLabel: 'Luyện đề', icon: ClipboardCheck },
  { id: 'mistakes', label: 'Sổ lỗi sai', shortLabel: 'Lỗi sai', icon: NotebookPen },
  { id: 'progress', label: 'Tài khoản', shortLabel: 'Tài khoản', icon: Award },
];

export default function AppNavShell({
  activeTab,
  onSelectTab,
  cefrLevel,
  xp,
  streakDays,
  dueCardsCount,
  unreviewedMistakesCount,
  children,
}: AppNavShellProps) {
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const isRoleplayFocus = activeTab === 'tutor';

  return (
    <div className="h-app w-full flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Thanh trên cùng: Khi vào Nhập vai, dồn toàn bộ các nút điều hướng lên đây để tối đa không gian */}
      <header
        className={`shrink-0 border-b border-slate-200 bg-white shadow-sm ${
          isRoleplayFocus
            ? 'px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2'
            : 'h-14 px-3 sm:px-5 flex items-center justify-between gap-3'
        }`}
      >
        {/* Thương hiệu CradLearn AI */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2 text-left shrink-0 rounded-xl py-1 pr-1 hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <span className="inline-flex h-8 px-2.5 items-center justify-center gap-1 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-sm text-xs font-extrabold tracking-tight">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>CradLearn AI</span>
          </span>
        </button>

        {/* Khi vào Nhập vai: toàn bộ các nút tab khác được dồn gọn lên thanh trên cùng, lướt ngang được trên mobile */}
        {isRoleplayFocus ? (
          <nav
            aria-label="Điều hướng nhanh"
            className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar snap-x touch-pan-x px-1"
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
                  className={`snap-start inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm border-b-2 border-indigo-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:flex items-center min-w-0">
            <span className="text-sm font-extrabold text-slate-800 whitespace-nowrap">
              {activeNav.label}
            </span>
          </div>
        )}

        {/* Chỉ số học tập */}
        <div className="flex items-center shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 sm:px-3 py-1 text-xs font-extrabold tabular-nums whitespace-nowrap">
            <span className="text-indigo-700">{cefrLevel}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-purple-700">{xp}đ</span>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-amber-600">
              <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {streakDays}
            </span>
          </div>
        </div>
      </header>

      {/* Thân trang: Thanh điều hướng bên trái (ẩn khi vào Nhập vai để tiết kiệm tối đa không gian) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!isRoleplayFocus && (
          <aside
            aria-label="Điều hướng chính"
            className="hidden md:flex flex-col justify-between shrink-0 w-20 xl:w-56 border-r border-slate-200 bg-white p-2.5 gap-1.5"
          >
            <nav className="flex flex-col gap-1.5">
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
                    className={`group relative flex items-center justify-center xl:justify-start gap-2.5 rounded-2xl px-2.5 xl:px-3 py-2.5 text-left transition-all ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm border-b-[3px] border-indigo-800'
                        : 'text-slate-700 hover:bg-slate-100 active:translate-y-0'
                    }`}
                  >
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-xl shrink-0 transition-colors ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-indigo-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="hidden xl:block min-w-0 flex-1">
                      <span className="block text-[13px] font-bold leading-tight truncate">
                        {item.label}
                      </span>
                    </div>
                    {badgeCount > 0 && (
                      <span
                        className={`hidden xl:inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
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
        )}

        {/* Nội dung chính */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-slate-50">
          {children}
        </div>
      </div>

      {/* Thanh điều hướng dưới cùng trên Mobile (ẩn khi vào Nhập vai vì đã dồn lên thanh trên cùng) */}
      {!isRoleplayFocus && (
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden shrink-0 border-t border-slate-200 bg-white px-2 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar snap-x touch-pan-x pb-safe shadow-sm"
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
                className={`snap-start flex min-w-[68px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-2 text-[11px] font-bold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
