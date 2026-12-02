'use client';

import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react';
import { useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  LayoutGrid,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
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
              <span>Chủ đề (6)</span>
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

      {/* Kho chủ đề ngữ cảnh - Nền trắng */}
      {hubMode === 'topics' && (
        <div className="flex-1 min-h-0 rounded-3xl border border-slate-200 bg-white text-slate-900 overflow-y-auto scrollbar-thin p-5 sm:p-7 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Kho Tình huống Nhập vai 3D
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Chọn bối cảnh giao tiếp thực tế để luyện phản xạ và phát âm cùng nhân vật 3D.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 tabular-nums">
              Đã xong {completedScenarioIds.length}/6 tình huống
            </span>
          </div>

          {CURRICULUM_FOLDERS.map((folder) => (
            <section key={folder.id} className="space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-indigo-700">
                {folder.label}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {folder.scenarios.map((scenario) => {
                  const active = scenario.scenarioId === activeScenario.scenarioId;
                  const done = completedScenarioIds.includes(scenario.scenarioId);
                  return (
                    <div
                      key={scenario.scenarioId}
                      className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                        active
                          ? 'border-indigo-500 bg-indigo-50/50 shadow-sm'
                          : 'border-slate-200 bg-white shadow-sm hover:border-indigo-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-indigo-700">
                            Trình độ {scenario.level}
                          </span>
                          {done ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              Đã xong
                            </span>
                          ) : active ? (
                            <span className="font-bold text-indigo-700">Đang chọn</span>
                          ) : null}
                        </div>

                        <h4 className="text-lg font-extrabold text-slate-900">
                          {scenario.title}
                        </h4>

                        <p className="text-sm text-slate-600 inline-flex items-center gap-1.5">
                          <UserCheck className="h-4 w-4 text-indigo-600 shrink-0" />
                          <span>{scenario.aiRole}</span>
                        </p>

                        <p className="text-sm text-slate-700 italic">
                          &ldquo;{scenario.initialGreeting}&rdquo;
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectScenario(scenario.scenarioId);
                          setHubMode('studio');
                        }}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border-b-4 border-indigo-800 bg-indigo-600 px-4 text-sm font-bold text-white shadow-sm hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 transition-all"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Mở cảnh 3D này</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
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
