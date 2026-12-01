'use client';

import { useMemo } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpenCheck,
  BookmarkCheck,
  BookmarkPlus,
  Box,
  CheckCircle2,
  Compass,
  Flame,
  Gamepad2,
  Layers,
  Map as MapIcon,
  Mic,
  NotebookPen,
  PenLine,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ALL_SCENARIOS, type CurriculumScenario } from '@/src/data/curriculum';
import {
  DICTIONARY_ENTRIES,
  GUIDED_READING_PASSAGES,
  type DictionaryEntry,
} from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  getLearnerRank,
  getTodayXp,
  getWeeklyActivityStrip,
  type LearningProgressState,
} from '@/src/services/learningEngine';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { WordAnchorRect } from '../workspace/ChatStreamColumn';
import type { LexiMainTab } from './LexiNavShell';
import type { PracticeSubTab } from './PracticeLabHubView';

interface HomeDashboardViewProps {
  progress: LearningProgressState;
  activeScenario: CurriculumScenario;
  savedWords: Set<string>;
  onNavigateMain: (tab: LexiMainTab) => void;
  onLaunchScenario: (scenarioId: string) => void;
  onNavigatePractice: (subTab: PracticeSubTab, subGame?: 'writing' | 'detective') => void;
  onSaveWordToDeck: (entry: DictionaryEntry) => void;
  onLookupWord: (word: string, contextSentence: string, rect: WordAnchorRect) => void;
}

export default function HomeDashboardView({
  progress,
  activeScenario,
  savedWords,
  onNavigateMain,
  onLaunchScenario,
  onNavigatePractice,
  onSaveWordToDeck,
  onLookupWord,
}: HomeDashboardViewProps) {
  const dueCardsCount = useMemo(
    () => getDueSm2Cards(progress.cards).length,
    [progress.cards]
  );
  const unreviewedMistakes = useMemo(
    () => progress.mistakes.filter((m) => !m.reviewed),
    [progress.mistakes]
  );
  const todayXp = useMemo(() => getTodayXp(progress.xpByDate), [progress.xpByDate]);
  const weeklyStrip = useMemo(
    () => getWeeklyActivityStrip(progress.activityByDate),
    [progress.activityByDate]
  );
  const rankInfo = useMemo(() => getLearnerRank(progress.xp), [progress.xp]);

  const nextScenario = useMemo(() => {
    return (
      ALL_SCENARIOS.find((s) => !progress.completedScenarioIds.includes(s.scenarioId)) ??
      activeScenario
    );
  }, [activeScenario, progress.completedScenarioIds]);

  const wordOfDay = useMemo(() => {
    const dayIndex = new Date().getUTCDate() % DICTIONARY_ENTRIES.length;
    return DICTIONARY_ENTRIES[dayIndex] ?? DICTIONARY_ENTRIES[0];
  }, []);

  const featuredReading = GUIDED_READING_PASSAGES[0];
  const goalPct = Math.min(
    100,
    Math.round((todayXp / Math.max(10, progress.dailyGoalXp)) * 100)
  );
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - goalPct / 100);

  const quickActions: Array<{
    title: string;
    subtitle: string;
    icon: typeof MapIcon;
    accentClass: string;
    onClick: () => void;
  }> = [
    {
      title: 'Roadmap',
      subtitle: 'Zigzag CEFR path',
      icon: MapIcon,
      accentClass: 'text-purple-600 bg-purple-50',
      onClick: () => onNavigateMain('roadmap'),
    },
    {
      title: '3D Roleplay',
      subtitle: 'Speak with A1/A2/A3',
      icon: Box,
      accentClass: 'text-pink-600 bg-pink-50',
      onClick: () => onNavigateMain('tutor'),
    },
    {
      title: 'Pronounce Lab',
      subtitle: 'IPA & mouth tips',
      icon: Mic,
      accentClass: 'text-purple-700 bg-purple-50',
      onClick: () => onNavigatePractice('pronounce'),
    },
    {
      title: 'SM-2 Vocab',
      subtitle: `${dueCardsCount} due today`,
      icon: Layers,
      accentClass: 'text-pink-700 bg-pink-50',
      onClick: () => onNavigatePractice('vocab'),
    },
    {
      title: 'Mistake Notes',
      subtitle: `${unreviewedMistakes.length} unreviewed`,
      icon: NotebookPen,
      accentClass: 'text-purple-600 bg-purple-50',
      onClick: () => onNavigatePractice('mistakes'),
    },
    {
      title: 'Games Hub',
      subtitle: '5 interactive drills',
      icon: Gamepad2,
      accentClass: 'text-pink-600 bg-pink-50',
      onClick: () => onNavigatePractice('games', 'detective'),
    },
    {
      title: 'Guided Reading',
      subtitle: 'Tap any word IPA',
      icon: BookOpenCheck,
      accentClass: 'text-purple-700 bg-purple-50',
      onClick: () => onNavigatePractice('reading'),
    },
    {
      title: 'Writing Coach',
      subtitle: 'IELTS & VN-trap fix',
      icon: PenLine,
      accentClass: 'text-pink-700 bg-pink-50',
      onClick: () => onNavigatePractice('games', 'writing'),
    },
  ];

  return (
    <div className="flex-1 min-h-0 rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-y-auto scrollbar-thin shadow-xl">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Personalized Greeting Banner (LexiLingo HomeHeader) */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-charcoal-200 bg-white px-5 py-4 shadow-sm">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
              {rankInfo.rank} Rank · CEFR {progress.cefrLevel}
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-charcoal-950 tracking-tight">
              Sẵn sàng bứt phá tiếng Anh hôm nay!
            </h1>
            <p className="text-xs text-charcoal-600">
              Hoàn thành {progress.completedScenarioIds.length}/{ALL_SCENARIOS.length} kịch bản 3D ·{' '}
              {dueCardsCount} thẻ SM-2 chờ ôn · {unreviewedMistakes.length} lỗi cần xem lại
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateMain('progress')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>CEFR Diagnostic</span>
          </button>
        </section>

        {/* Top Grid: NextUpHero (Left 7 cols) + StreakGoalStrip & Word of Day (Right 5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LexiLingo NextUpHero Card */}
          <section className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-gradient-to-br from-purple-700 via-purple-600 to-pink-600 p-5 sm:p-6 text-white shadow-lg space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-purple-100">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Continue Learning · {nextScenario.level}
                </span>
                <span className="tabular-nums">+30 XP</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                {nextScenario.title}
              </h2>
              <p className="text-xs sm:text-sm text-purple-100/95 leading-relaxed">
                Thực hành hội thoại 3D cùng {nextScenario.aiRole} với Agent A2 bắt lỗi
                ngữ pháp chuẩn xác và Agent A3 giải thích tiếng Việt ngay lập tức.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchScenario(nextScenario.scenarioId)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-purple-900 hover:bg-purple-50 transition-colors shadow-sm whitespace-nowrap shrink-0"
              >
                <Box className="h-4 w-4 text-pink-600" />
                <span>Start 3D Roleplay</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateMain('roadmap')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>View Roadmap</span>
              </button>
            </div>

            {/* Today's Plan 2 Compact Rows (LexiLingo HomePageNew) */}
            <div className="pt-3 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigatePractice('vocab')}
                className="flex items-center justify-between gap-2 rounded-2xl bg-charcoal-950/30 px-3.5 py-2.5 text-left hover:bg-charcoal-950/45 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">SM-2 Flashcards</p>
                  <p className="text-[11px] text-purple-100 tabular-nums">
                    {dueCardsCount} cards ready today
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-pink-200" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onNavigatePractice(
                    unreviewedMistakes.length > 0 ? 'mistakes' : 'pronounce'
                  )
                }
                className="flex items-center justify-between gap-2 rounded-2xl bg-charcoal-950/30 px-3.5 py-2.5 text-left hover:bg-charcoal-950/45 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    {unreviewedMistakes.length > 0
                      ? 'Mistake Notebook'
                      : 'Ending-Sound Shadowing'}
                  </p>
                  <p className="text-[11px] text-purple-100 tabular-nums">
                    {unreviewedMistakes.length > 0
                      ? `${unreviewedMistakes.length} items to review`
                      : 'EchoTalk speed + phoneme tips'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-pink-200" />
              </button>
            </div>
          </section>

          {/* Right Column: LexiLingo StreakGoalStrip + Word of the Day */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* StreakGoalStrip Card */}
            <section className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
              <div className="space-y-3 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-pink-500 shrink-0" />
                  <span className="text-sm font-bold text-charcoal-950 tabular-nums">
                    {progress.streakDays}-Day Streak
                  </span>
                </div>

                {/* Mon–Sun 7-day dot strip */}
                <div className="grid grid-cols-7 gap-1.5">
                  {weeklyStrip.map((day) => (
                    <div
                      key={day.dateKey}
                      className="flex flex-col items-center gap-1"
                      title={`${day.dateKey}: ${day.count} activities`}
                    >
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                          day.active
                            ? 'bg-gradient-to-br from-purple-600 to-pink-500 text-white'
                            : day.isToday
                              ? 'border-2 border-purple-500 bg-purple-50 text-purple-700'
                              : 'bg-charcoal-100 text-charcoal-400'
                        }`}
                      >
                        {day.active ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <span aria-hidden="true">•</span>
                        )}
                      </span>
                      <span className="text-[10px] font-medium text-charcoal-500">
                        {day.dayLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* SVG Daily Goal Circular Ring */}
              <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke="#E5E4EC"
                    strokeWidth="6"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#cradlearnRingGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                  <defs>
                    <linearGradient id="cradlearnRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#9333EA" />
                      <stop offset="100%" stopColor="#EC4899" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-bold text-charcoal-950 tabular-nums leading-none">
                    {todayXp}
                  </span>
                  <span className="text-[9px] font-medium text-charcoal-500 tabular-nums">
                    /{progress.dailyGoalXp} XP
                  </span>
                </div>
              </div>
            </section>

            {/* LexiLingo WordOfDayCard */}
            <section className="flex-1 rounded-3xl border border-purple-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-600">
                    Word of the Day · {wordOfDay.level}
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        onLookupWord(wordOfDay.word, wordOfDay.exampleEn, {
                          top: rect.top,
                          bottom: rect.bottom,
                          left: rect.left,
                        });
                      }}
                      className="text-xl font-bold text-charcoal-950 hover:text-purple-700 transition-colors"
                    >
                      {wordOfDay.word}
                    </button>
                    <span className="ipa text-xs text-purple-700">{wordOfDay.ipa}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakPracticePhrase(wordOfDay.word, { accent: 'US' })}
                    title="Hear pronunciation"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-xl border border-charcoal-200 text-purple-700 hover:bg-purple-50"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveWordToDeck(wordOfDay)}
                    disabled={savedWords.has(wordOfDay.word.toLowerCase())}
                    title={
                      savedWords.has(wordOfDay.word.toLowerCase())
                        ? 'Already saved in SM-2 Flashcards'
                        : 'Save to SM-2 Flashcards'
                    }
                    className={`h-8 w-8 inline-flex items-center justify-center rounded-xl border transition-colors ${
                      savedWords.has(wordOfDay.word.toLowerCase())
                        ? 'border-purple-200 bg-purple-50 text-purple-600 cursor-default'
                        : 'border-charcoal-200 text-pink-600 hover:bg-pink-50'
                    }`}
                  >
                    {savedWords.has(wordOfDay.word.toLowerCase()) ? (
                      <BookmarkCheck className="h-4 w-4" />
                    ) : (
                      <BookmarkPlus className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <p className="font-semibold text-charcoal-900">{wordOfDay.meaningVi}</p>
                <p className="text-charcoal-600 italic">&ldquo;{wordOfDay.exampleEn}&rdquo;</p>
              </div>
            </section>
          </div>
        </div>

        {/* LexiLingo QuickActionsGrid (8 Tactile Modules) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-charcoal-950">Quick Actions</h2>
            <span className="text-xs text-charcoal-500">
              8 integrated learning modules
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.title}
                  type="button"
                  onClick={action.onClick}
                  className="group rounded-2xl border border-charcoal-200 bg-white p-3.5 text-left shadow-sm hover:border-purple-400 hover:shadow-md transition-all"
                >
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${action.accentClass}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <p className="mt-2.5 text-xs font-bold text-charcoal-950 group-hover:text-purple-700">
                    {action.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-charcoal-500 truncate">
                    {action.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* LexiLingo DiscoverSection */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-purple-600">
                <BookMarked className="h-3.5 w-3.5" />
                <span>Guided Reading · {featuredReading.level}</span>
              </div>
              <h3 className="text-sm font-bold text-charcoal-950">
                {featuredReading.title}
              </h3>
              <p className="text-xs text-charcoal-600 line-clamp-2">
                {featuredReading.paragraphs[0]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePractice('reading')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-pink-600"
            >
              <span>Read &amp; Tap Words for IPA</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-3xl border border-charcoal-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-pink-600">
                <Sparkles className="h-3.5 w-3.5" />
                <span>3D Topic Spotlight · {ALL_SCENARIOS[2].level}</span>
              </div>
              <h3 className="text-sm font-bold text-charcoal-950">
                {ALL_SCENARIOS[2].title}
              </h3>
              <p className="text-xs text-charcoal-600 line-clamp-2">
                Luyện thuyết trình đề tài KHKT cùng mentor 3D Carter, tập trung chia thì quá
                khứ (-ed) và từ vựng học thuật.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchScenario(ALL_SCENARIOS[2].scenarioId)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-600 hover:text-purple-700"
            >
              <span>Enter 3D Science Fair Stage</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
