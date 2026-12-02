'use client';

import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  LayoutGrid,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  ALL_SCENARIOS,
  CURRICULUM_FOLDERS,
  type CurriculumScenario,
} from '@/src/data/curriculum';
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

const ROLEPLAY_STATUS_LABELS: Record<SessionState, string> = {
  IDLE: 'Sẵn sàng',
  LISTENING: 'Đang nghe...',
  A2_ANALYZING: 'Đang kiểm tra câu...',
  A1_SPEAKING: 'Nhân vật đang nói',
  PAUSED_BY_A3: 'Tạm dừng để hướng dẫn',
  A3_EXPLAINING: 'Đang giải thích',
  RESUMING: 'Đang quay lại hội thoại',
};

export interface RoleplayPronunciationSummary {
  score: number;
  transcript: string;
  tips: string[];
  words: Array<{ target: string; status: 'correct' | 'close' | 'omitted' }>;
}

interface LexiTutorHubViewProps {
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

export default function LexiTutorHubView({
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
}: LexiTutorHubViewProps) {
  const [hubMode, setHubMode] = useState<'studio' | 'topics'>('studio');
  const [topicSearch, setTopicSearch] = useState('');
  const [topicLevelFilter, setTopicLevelFilter] = useState<
    'all' | 'beginner' | 'intermediate' | 'advanced'
  >('all');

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

  const isCompleted = completedScenarioIds.includes(activeScenario.scenarioId);
  const userTurnsCount = messages.filter((m) => m.sender === 'user').length;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 p-2 sm:p-3">
      {/* Thanh công cụ chọn ngữ cảnh - Nền trắng, nút bo tròn nổi */}
      <div className="min-h-[48px] shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-2 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1 text-sm font-bold">
            <button
              type="button"
              onClick={() => setHubMode('studio')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition-all whitespace-nowrap ${
                hubMode === 'studio'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Box className="h-4 w-4" />
              <span>Phòng 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setHubMode('topics')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition-all whitespace-nowrap ${
                hubMode === 'topics'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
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
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none truncate max-w-[240px] sm:max-w-md"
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

        <div className="flex items-center gap-3 shrink-0">
          {!isCompleted && userTurnsCount > 0 && (
            <button
              type="button"
              onClick={() => onCompleteScenario(activeScenario.scenarioId)}
              className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-b-[3px] border-emerald-800 bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm hover:-translate-y-0.5 hover:bg-emerald-700 active:translate-y-0 transition-all whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Hoàn thành (+30 điểm)</span>
            </button>
          )}
          {isCompleted && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 whitespace-nowrap">
              <CheckCircle2 className="h-4 w-4" />
              Đã hoàn thành
            </span>
          )}
          <span
            className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 whitespace-nowrap"
            aria-live="polite"
          >
            {ROLEPLAY_STATUS_LABELS[sessionState]}
          </span>
        </div>
      </div>

      {/* Kho chủ đề ngữ cảnh kiểu LexiLingo trên nền trắng */}
      {hubMode === 'topics' && (
        <div className="flex-1 min-h-0 rounded-3xl border border-slate-200 bg-white text-slate-900 overflow-y-auto scrollbar-thin p-5 sm:p-7 space-y-5 shadow-sm">
          {/* Thanh tìm kiếm & lọc Sơ cấp / Trung cấp / Nâng cao */}
          <div className="space-y-3 max-w-4xl mx-auto">
            <div className="relative">
              <Search className="h-5 w-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Tìm chủ đề..."
                className="w-full h-12 rounded-2xl border border-slate-200 bg-slate-50 pl-12 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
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
                    className={`rounded-full px-5 py-2 text-sm font-bold transition-all border ${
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

          <div className="max-w-4xl mx-auto space-y-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Tình huống phổ biến
              </h2>
              <p className="text-sm text-slate-500">
                {filteredScenarios.length} chủ đề có sẵn
              </p>
            </div>

            <div className="space-y-2.5">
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
                    className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-4 transition-all hover:-translate-y-0.5 ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/60 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-300 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shrink-0">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900 truncate">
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
                          {scenario.topicGroup && (
                            <span className="text-slate-400">
                              • {scenario.topicGroup}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <ChevronRight className="h-5 w-5 text-indigo-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3-COLUMN 3D ROLEPLAY WORKSPACE */}
      {hubMode === 'studio' && (
        <main
          ref={mainContainerRef}
          className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 lg:gap-0"
        >
          <Stage3DColumn
            scenario={activeScenario}
            sessionState={sessionState}
            isAiSpeaking={ttsPlayback.isSpeaking && ttsPlayback.activeRole === 'a1'}
            widthPercent={stageWidthPct}
            isResizing={draggingHandle !== null}
            practicedVocabulary={practicedVocabulary}
          />

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize 3D stage and chat workspace"
            aria-valuenow={Math.round(stageWidthPct)}
            aria-valuemin={20}
            aria-valuemax={52}
            tabIndex={0}
            onPointerDown={onStageHandleDown}
            onPointerMove={onStageHandleMove}
            onPointerUp={onHandleUp}
            onPointerCancel={onHandleUp}
            onDoubleClick={onResetStageWidth}
            onKeyDown={onStageKeyDown}
            title="Drag to resize panels (double-click to reset)"
            className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group focus:outline-none"
          >
            <div
              className={`h-14 w-1 rounded-full transition-colors ${
                draggingHandle === 'stage'
                  ? 'bg-pink-400'
                  : 'bg-charcoal-700 group-hover:bg-purple-400 group-focus-visible:bg-pink-400'
              }`}
            />
          </div>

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

              {/* Thẻ chấm điểm Phát âm tích hợp ngay trong Nhập vai 3D */}
              {latestPronunciation && (
                <div className="shrink-0 rounded-2xl border border-indigo-200 bg-white px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-800">
                      Phát âm: {latestPronunciation.score}%
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {latestPronunciation.words.slice(0, 8).map((w, idx) => (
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
                  </div>
                  {latestPronunciation.tips[0] && (
                    <span className="text-xs font-medium text-slate-600 truncate max-w-md">
                      Mẹo: {latestPronunciation.tips[0]}
                    </span>
                  )}
                </div>
              )}

              {/* Nút gợi ý nhanh kiểu LexiLingo ngay trên thanh nhập liệu */}
              <div className="shrink-0 flex flex-wrap items-center gap-2">
                {[
                  { label: 'Cho mình ví dụ', prompt: 'Can you give me a quick example?' },
                  { label: 'Nói chậm lại nhé', prompt: 'Could you say that a bit more simply?' },
                  { label: 'Gợi ý cách trả lời', prompt: 'What should I say next in this situation?' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => onSendText(chip.prompt)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-all"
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
                aria-label="Resize chat panel and Agent A3 tutor panel"
                aria-valuenow={Math.round(a3WidthPct)}
                aria-valuemin={24}
                aria-valuemax={56}
                tabIndex={0}
                onPointerDown={onA3HandleDown}
                onPointerMove={onA3HandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                onDoubleClick={onResetA3Width}
                onKeyDown={onA3KeyDown}
                title="Drag to resize panels (double-click to reset)"
                className="hidden md:flex w-3 shrink-0 cursor-col-resize items-center justify-center group focus:outline-none"
              >
                <div
                  className={`h-14 w-1 rounded-full transition-colors ${
                    draggingHandle === 'a3'
                      ? 'bg-pink-400'
                      : 'bg-charcoal-700 group-hover:bg-purple-400 group-focus-visible:bg-pink-400'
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
