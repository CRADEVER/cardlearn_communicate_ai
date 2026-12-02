'use client';

import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  LayoutGrid,
  MessageCircle,
  PanelLeft,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ALL_SCENARIOS,
  CURRICULUM_FOLDERS,
  type CurriculumScenario,
} from '@/src/data/curriculum';
import { useHorizontalSwipe } from '@/hooks/useHorizontalSwipe';
import type {
  A3Intervention,
  ChatMessage,
  SessionState,
  VietnameseErrorStat,
} from '@/types/workspace';
import type { TtsPlaybackState } from '@/src/services/speechService';
import Stage3DColumn from '../workspace/Stage3DColumn';
import ChatStreamColumn, { type WordAnchorRect } from '../workspace/ChatStreamColumn';
import A3TutorColumn from '../workspace/A3TutorColumn';
import BottomInputBar from '../workspace/BottomInputBar';

export interface RoleplayPronunciationSummary {
  score: number;
  transcript: string;
  tips: string[];
  words: Array<{ target: string; status: 'correct' | 'close' | 'omitted' }>;
}

interface RoleplayTutorViewProps {
  activeScenario: CurriculumScenario;
  completedScenarioIds: string[];
  sessionState: SessionState;
  messages: ChatMessage[];
  intervention: A3Intervention | null;
  errorStats: VietnameseErrorStat[];
  isA3Collapsed: boolean;
  isA3Expanded: boolean;
  stageWidthPct: number;
  a3WidthPct: number;
  draggingHandle: 'stage' | 'a3' | null;
  practicedVocabulary: string[];
  ttsPlayback: TtsPlaybackState;
  ttsEnabled: boolean;
  ttsSpeed: number;
  isRecording: boolean;
  recordingSeconds: number;
  interimTranscript: string;
  latestPronunciation?: RoleplayPronunciationSummary | null;
  mainContainerRef: RefObject<HTMLElement>;
  rightAreaRef: RefObject<HTMLDivElement>;
  onSelectScenario: (scenarioId: string) => void;
  onCompleteScenario: (scenarioId: string) => void;
  onResetSession: () => void;
  onExplainError: (message: ChatMessage) => void;
  onReplayMessage: (message: ChatMessage) => void;
  onToggleTts: () => void;
  onLookupWord: (word: string, contextSentence: string, rect: WordAnchorRect) => void;
  onSendText: (text: string) => void;
  onToggleMic: () => void;
  onCycleTtsSpeed: () => void;
  onToggleA3Collapse: () => void;
  onPracticeRetry: () => void;
  onResumeWithA1: () => void;
  onStageHandleDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onStageHandleMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onA3HandleDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onA3HandleMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onHandleUp: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onResetStageWidth: () => void;
  onResetA3Width: () => void;
  onStageKeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  onA3KeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
}

export default function RoleplayTutorView({
  activeScenario,
  completedScenarioIds,
  sessionState,
  messages,
  intervention,
  errorStats,
  isA3Collapsed,
  isA3Expanded,
  stageWidthPct,
  a3WidthPct,
  draggingHandle,
  practicedVocabulary,
  ttsPlayback,
  ttsEnabled,
  ttsSpeed,
  isRecording,
  recordingSeconds,
  interimTranscript,
  latestPronunciation,
  mainContainerRef,
  rightAreaRef,
  onSelectScenario,
  onCompleteScenario,
  onResetSession,
  onExplainError,
  onReplayMessage,
  onToggleTts,
  onLookupWord,
  onSendText,
  onToggleMic,
  onCycleTtsSpeed,
  onToggleA3Collapse,
  onPracticeRetry,
  onResumeWithA1,
  onStageHandleDown,
  onStageHandleMove,
  onA3HandleDown,
  onA3HandleMove,
  onHandleUp,
  onResetStageWidth,
  onResetA3Width,
  onStageKeyDown,
  onA3KeyDown,
}: RoleplayTutorViewProps) {
  const [hubMode, setHubMode] = useState<'studio' | 'topics'>('studio');
  const [topicSearch, setTopicSearch] = useState('');
  const [leftSearch, setLeftSearch] = useState('');
  const [topicLevelFilter, setTopicLevelFilter] = useState<
    'all' | 'beginner' | 'intermediate' | 'advanced'
  >('all');

  // Nút gạt ẩn/hiện cột bên trái & mô hình 3D (mặc định mở cột trái trên desktop, thu gọn trên mobile)
  const [showLeftColumn, setShowLeftColumn] = useState(false);
  const [show3DModel, setShow3DModel] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setShowLeftColumn(true);
    }
  }, []);

  const leftSwipe = useHorizontalSwipe({
    onNext: () => setShowLeftColumn(false),
    onPrev: () => {},
    thresholdPx: 45,
  });

  const filteredScenarios = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return ALL_SCENARIOS.filter((s) => {
      const lvl = s.level.toUpperCase();
      if (topicLevelFilter === 'beginner' && !/A1|A2/.test(lvl)) return false;
      if (topicLevelFilter === 'intermediate' && !/\bB1\b/.test(lvl)) return false;
      if (topicLevelFilter === 'advanced' && !/B2|C1|C2/.test(lvl)) return false;
      if (
        q &&
        !s.title.toLowerCase().includes(q) &&
        !(s.topicGroup ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [topicLevelFilter, topicSearch]);

  const leftScenarios = useMemo(() => {
    const q = leftSearch.trim().toLowerCase();
    if (!q) return ALL_SCENARIOS;
    return ALL_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.level.toLowerCase().includes(q)
    );
  }, [leftSearch]);

  const isCompleted = completedScenarioIds.includes(activeScenario.scenarioId);
  const userTurnsCount = messages.filter((m) => m.sender === 'user').length;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 p-2 sm:p-2.5 overflow-hidden">
      {/* Thanh điều khiển dồn trên cùng: Chỉ giữ các nút bấm & nút gạt chức năng */}
      <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-2.5 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shadow-sm">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setHubMode('studio')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 transition-all whitespace-nowrap ${
                hubMode === 'studio'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>Phòng 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setHubMode('topics')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 transition-all whitespace-nowrap ${
                hubMode === 'topics'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Chủ đề ({ALL_SCENARIOS.length})</span>
            </button>
          </div>

          <label htmlFor="scenario-selector" className="sr-only">
            Chọn ngữ cảnh
          </label>
          <select
            id="scenario-selector"
            value={activeScenario.scenarioId}
            onChange={(e) => {
              onSelectScenario(e.target.value);
              setHubMode('studio');
            }}
            className="h-8 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none truncate max-w-[125px] sm:max-w-[220px]"
          >
            {CURRICULUM_FOLDERS.map((folder) => (
              <optgroup key={folder.id} label={folder.label}>
                {folder.scenarios.map((scenario) => (
                  <option key={scenario.scenarioId} value={scenario.scenarioId}>
                    {scenario.title} ({scenario.level})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hubMode === 'studio' && (
            <>
              {/* Nút gạt ẩn/hiện cột chủ đề bên trái */}
              <button
                type="button"
                role="switch"
                aria-checked={showLeftColumn}
                aria-label="Gạt ẩn hoặc hiện cột bên trái"
                onClick={() => setShowLeftColumn((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <PanelLeft className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                <span>Cột trái</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    showLeftColumn ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 rounded-full bg-white shadow transition-transform ${
                      showLeftColumn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              {/* Nút gạt ẩn/hiện mô hình 3D */}
              <button
                type="button"
                role="switch"
                aria-checked={show3DModel}
                aria-label="Gạt ẩn hoặc hiện mô hình 3D"
                onClick={() => setShow3DModel((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <Box className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                <span>3D</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    show3DModel ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 rounded-full bg-white shadow transition-transform ${
                      show3DModel ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            </>
          )}

          {!isCompleted && userTurnsCount > 0 && (
            <button
              type="button"
              onClick={() => onCompleteScenario(activeScenario.scenarioId)}
              className="inline-flex h-8 items-center gap-1 rounded-xl border-b-2 border-emerald-800 bg-emerald-600 px-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-all whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>+30đ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onResetSession}
            title="Bắt đầu lại cuộc hội thoại"
            aria-label="Bắt đầu lại"
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
        </div>
      </div>

      {/* Kho chủ đề toàn màn hình khi bấm Chủ đề */}
      {hubMode === 'topics' && (
        <div className="flex-1 min-h-0 rounded-3xl border border-slate-200 bg-white text-slate-900 overflow-y-auto scrollbar-thin touch-pan-y p-4 sm:p-6 space-y-4 shadow-sm">
          <div className="space-y-2.5 max-w-4xl mx-auto">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Tìm chủ đề..."
                className="w-full h-11 rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center sm:justify-center gap-2 overflow-x-auto no-scrollbar snap-x touch-pan-x pb-1">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'beginner', label: 'Sơ cấp' },
                  { id: 'intermediate', label: 'Trung cấp' },
                  { id: 'advanced', label: 'Nâng cao' },
                ] as const
              ).map((pill) => {
                const active = topicLevelFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setTopicLevelFilter(pill.id)}
                    className={`snap-start rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold transition-all border whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-w-4xl mx-auto space-y-2.5">
            {filteredScenarios.map((scenario) => {
              const active = scenario.scenarioId === activeScenario.scenarioId;
              const done = completedScenarioIds.includes(scenario.scenarioId);
              return (
                <button
                  key={scenario.scenarioId}
                  type="button"
                  onClick={() => {
                    onSelectScenario(scenario.scenarioId);
                    setHubMode('studio');
                  }}
                  className={`w-full text-left rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all hover:-translate-y-0.5 ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/60 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shrink-0">
                      <MessageCircle className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                          {scenario.title}
                        </h3>
                        {done && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                          {scenario.level}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {scenario.durationMinutes ?? 15} phút
                        </span>
                      </div>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 text-indigo-500 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* KHÔNG GIAN NHẬP VAI: Cột trái thu gọn (có thể ẩn) + Mô hình 3D (có thể ẩn) + Khung chat + Khung lỗi */}
      {hubMode === 'studio' && (
        <main
          ref={mainContainerRef}
          className="relative flex-1 min-h-0 flex flex-col lg:flex-row gap-2 lg:gap-0 overflow-hidden"
        >
          {/* Cột bên trái thu gọn (Desktop: cột cố định hẹp bên trái; Mobile: ngăn kéo trượt có thể vuốt để ẩn) */}
          {showLeftColumn && (
            <>
              <div
                onClick={() => setShowLeftColumn(false)}
                className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
                aria-hidden="true"
              />
              <aside
                aria-label="Danh sách tình huống"
                {...leftSwipe.swipeHandlers}
                className="fixed inset-y-0 left-0 z-40 w-60 max-w-[78vw] lg:static lg:z-auto lg:w-44 xl:w-48 lg:mr-2 shrink-0 rounded-r-3xl lg:rounded-3xl border border-slate-200 bg-white p-2.5 flex flex-col gap-2 shadow-lg lg:shadow-sm"
              >
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={leftSearch}
                      onChange={(e) => setLeftSearch(e.target.value)}
                      placeholder="Tìm chủ đề..."
                      className="w-full h-8 rounded-xl border border-slate-200 bg-slate-50 pl-7 pr-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLeftColumn(false)}
                    title="Ẩn cột trái"
                    aria-label="Ẩn cột trái"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y space-y-1">
                  {leftScenarios.map((scenario) => {
                    const active =
                      scenario.scenarioId === activeScenario.scenarioId;
                    return (
                      <button
                        key={scenario.scenarioId}
                        type="button"
                        onClick={() => {
                          onSelectScenario(scenario.scenarioId);
                          if (
                            typeof window !== 'undefined' &&
                            window.innerWidth < 1024
                          ) {
                            setShowLeftColumn(false);
                          }
                        }}
                        className={`w-full text-left rounded-xl px-2.5 py-2 transition-all flex items-center justify-between gap-1.5 ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-50/70 text-slate-800 hover:bg-indigo-50'
                        }`}
                      >
                        <span className="text-xs font-bold truncate">
                          {scenario.title}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold shrink-0 rounded px-1.5 py-0.5 ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-white text-indigo-700 border border-slate-200'
                          }`}
                        >
                          {scenario.level}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>
            </>
          )}

          {/* Mô hình 3D (có thể bật/tắt bằng nút gạt trên thanh điều khiển) */}
          {show3DModel && (
            <>
              <Stage3DColumn
                scenario={activeScenario}
                sessionState={sessionState}
                isAiSpeaking={
                  ttsPlayback.isSpeaking && ttsPlayback.activeRole === 'a1'
                }
                widthPercent={stageWidthPct}
                isResizing={draggingHandle !== null}
                practicedVocabulary={practicedVocabulary}
              />

              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Thay đổi độ rộng khung 3D"
                aria-valuenow={Math.round(stageWidthPct)}
                aria-valuemin={20}
                aria-valuemax={48}
                tabIndex={0}
                onPointerDown={onStageHandleDown}
                onPointerMove={onStageHandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                onDoubleClick={onResetStageWidth}
                onKeyDown={onStageKeyDown}
                className="hidden lg:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center group focus:outline-none"
              >
                <div
                  className={`h-12 w-1 rounded-full transition-colors ${
                    draggingHandle === 'stage'
                      ? 'bg-indigo-500'
                      : 'bg-slate-300 group-hover:bg-indigo-400'
                  }`}
                />
              </div>
            </>
          )}

          <div
            ref={rightAreaRef}
            className="flex-1 min-w-0 min-h-0 flex flex-col md:flex-row gap-2 md:gap-0 overflow-hidden"
          >
            <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
              <ChatStreamColumn
                messages={messages}
                characterName={activeScenario.modelConfig.characterName}
                activeTtsMessageId={ttsPlayback.activeMessageId}
                ttsMuted={ttsPlayback.isMuted}
                onExplainError={onExplainError}
                onReplayMessage={onReplayMessage}
                onToggleMute={onToggleTts}
                onLookupWord={onLookupWord}
              />

              {latestPronunciation && (
                <div className="shrink-0 rounded-2xl border border-indigo-200 bg-white px-3 py-2 shadow-sm flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-extrabold text-indigo-800">
                    {latestPronunciation.score}%
                  </span>
                  {latestPronunciation.words.slice(0, 6).map((w, idx) => (
                    <span
                      key={`${w.target}-${idx}`}
                      className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                        w.status === 'correct'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : w.status === 'close'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {w.target}
                    </span>
                  ))}
                </div>
              )}

              {/* Chỉ giữ nút bấm gợi ý nhanh — đã xóa "Nói chậm lại nhé" */}
              <div className="shrink-0 flex flex-wrap items-center gap-2">
                {[
                  {
                    label: 'Cho mình ví dụ',
                    prompt: 'Can you give me a quick example?',
                  },
                  {
                    label: 'Gợi ý câu trả lời',
                    prompt: 'What should I say next in this situation?',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => onSendText(chip.prompt)}
                    className="rounded-xl border border-slate-200 border-b-2 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-all"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <BottomInputBar
                sessionState={sessionState}
                isRecording={isRecording}
                recordingSeconds={recordingSeconds}
                interimTranscript={interimTranscript}
                ttsEnabled={ttsEnabled}
                ttsSpeed={ttsSpeed}
                onSendText={onSendText}
                onToggleMic={onToggleMic}
                onToggleTts={onToggleTts}
                onCycleTtsSpeed={onCycleTtsSpeed}
              />
            </div>

            {isA3Expanded && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Thay đổi độ rộng khung lỗi"
                aria-valuenow={Math.round(a3WidthPct)}
                aria-valuemin={24}
                aria-valuemax={52}
                tabIndex={0}
                onPointerDown={onA3HandleDown}
                onPointerMove={onA3HandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                onDoubleClick={onResetA3Width}
                onKeyDown={onA3KeyDown}
                className="hidden md:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center group focus:outline-none"
              >
                <div
                  className={`h-12 w-1 rounded-full transition-colors ${
                    draggingHandle === 'a3'
                      ? 'bg-indigo-500'
                      : 'bg-slate-300 group-hover:bg-indigo-400'
                  }`}
                />
              </div>
            )}

            <A3TutorColumn
              sessionState={sessionState}
              intervention={intervention}
              errorStats={errorStats}
              isCollapsed={isA3Collapsed}
              widthPercent={a3WidthPct}
              onToggleCollapse={onToggleA3Collapse}
              onPracticeRetry={onPracticeRetry}
              onResumeWithA1={onResumeWithA1}
            />
          </div>
        </main>
      )}
    </div>
  );
}
