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
  IDLE: 'Ready',
  LISTENING: 'Listening',
  A2_ANALYZING: 'Analyzing',
  A1_SPEAKING: 'A1 Speaking',
  PAUSED_BY_A3: 'Paused for A3',
  A3_EXPLAINING: 'A3 Explaining',
  RESUMING: 'Resuming',
};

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
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Compact LexiHub Scenario & Mode Toolbar */}
      <div className="min-h-[42px] shrink-0 rounded-2xl border border-purple-500/25 bg-charcoal-900/95 px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* Studio vs Topic Gallery Switcher (LexiLingo LexiHub + StorySelection) */}
          <div className="inline-flex rounded-xl border border-charcoal-700 bg-charcoal-950 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setHubMode('studio')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors whitespace-nowrap ${
                hubMode === 'studio'
                  ? 'bg-purple-600 text-white'
                  : 'text-charcoal-300 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D Stage</span>
            </button>
            <button
              type="button"
              onClick={() => setHubMode('topics')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors whitespace-nowrap ${
                hubMode === 'topics'
                  ? 'bg-pink-600 text-white'
                  : 'text-charcoal-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Topics (6)</span>
            </button>
          </div>

          <label htmlFor="scenario-selector" className="sr-only">
            Scenario
          </label>
          <select
            id="scenario-selector"
            value={activeScenario.scenarioId}
            onChange={(e) => {
              onSelectScenario(e.target.value);
              setHubMode('studio');
            }}
            className="h-8 rounded-xl border border-purple-400/35 bg-charcoal-800 px-2.5 text-xs font-medium text-charcoal-50 focus:border-pink-400 focus:outline-none truncate max-w-[230px] sm:max-w-md"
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
              className="inline-flex h-7 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-2.5 text-[11px] font-bold text-white hover:brightness-110 transition-all whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Finish (+30 XP)</span>
            </button>
          )}
          {isCompleted && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-300 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5 text-pink-400" />
              Completed
            </span>
          )}
          <span
            className="text-xs font-medium text-purple-200 whitespace-nowrap"
            aria-live="polite"
          >
            {ROLEPLAY_STATUS_LABELS[sessionState]}
          </span>
        </div>
      </div>

      {/* TOPIC GALLERY VIEW (LexiLingo StorySelectionPage) */}
      {hubMode === 'topics' && (
        <div className="flex-1 min-h-0 rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-charcoal-950">
                3D Roleplay Scenario Gallery
              </h2>
              <p className="text-xs text-charcoal-600">
                Chọn bối cảnh giao tiếp thực tế hoặc IELTS Speaking để luyện phản xạ 3D cùng
                Agent A1/A2/A3.
              </p>
            </div>
            <span className="text-xs font-semibold text-purple-700 tabular-nums">
              {completedScenarioIds.length}/6 completed
            </span>
          </div>

          {CURRICULUM_FOLDERS.map((folder) => (
            <section key={folder.id} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-700">
                {folder.label}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {folder.scenarios.map((scenario) => {
                  const active = scenario.scenarioId === activeScenario.scenarioId;
                  const done = completedScenarioIds.includes(scenario.scenarioId);
                  return (
                    <div
                      key={scenario.scenarioId}
                      className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                        active
                          ? 'border-purple-500 bg-purple-50/70 shadow-md'
                          : 'border-charcoal-200 bg-white shadow-sm hover:border-purple-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-pink-600">
                            CEFR {scenario.level}
                          </span>
                          {done ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-purple-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Done
                            </span>
                          ) : active ? (
                            <span className="font-semibold text-purple-700">Active</span>
                          ) : null}
                        </div>

                        <h4 className="text-base font-bold text-charcoal-950">
                          {scenario.title}
                        </h4>

                        <p className="text-xs text-charcoal-600 inline-flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                          <span>{scenario.aiRole}</span>
                        </p>

                        <p className="text-xs text-charcoal-700 italic">
                          &ldquo;{scenario.initialGreeting}&rdquo;
                        </p>

                        <p className="text-[11px] text-charcoal-500">
                          Target words: {scenario.targetVocabulary.slice(0, 4).join(', ')}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectScenario(scenario.scenarioId);
                          setHubMode('studio');
                        }}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 text-xs font-bold text-white hover:brightness-110 transition-all"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Launch 3D Scene</span>
                        <ArrowRight className="h-3.5 w-3.5" />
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
