'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ALL_SCENARIOS,
  getScenarioById,
  type CurriculumScenario,
} from '@/src/data/curriculum';
import {
  createAgentA2State,
  type SpeechRecognitionAlternative,
} from '@/src/services/agentA2';
import {
  chatMessagesToHistory,
  explainMessageError,
  orchestrateUserTurn,
  resumeConversationWithA1,
} from '@/src/services/orchestrator';
import {
  createSpeechRecognizer,
  replayMessageTts,
  setTtsMuted,
  speakAsA1,
  stopSpeaking,
  subscribeTtsState,
  type SpeechRecognizerController,
  type TtsPlaybackState,
} from '@/src/services/speechService';
import type {
  A3Intervention,
  ChatMessage,
  InputMode,
  SessionState,
  VietnameseErrorStat,
} from '@/types/workspace';
import TopHeader from './TopHeader';
import Stage3DColumn from './Stage3DColumn';
import ChatStreamColumn from './ChatStreamColumn';
import A3TutorColumn from './A3TutorColumn';
import BottomInputBar from './BottomInputBar';

const INITIAL_STATS: VietnameseErrorStat[] = [];
const DEFAULT_STAGE_WIDTH_PCT = 32;
const DEFAULT_A3_WIDTH_PCT = 38;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function createInitialMessages(scenario: CurriculumScenario): ChatMessage[] {
  return [
    {
      id: `msg-a1-init-${scenario.scenarioId}`,
      sender: 'a1',
      text: scenario.initialGreeting,
      timestamp: '09:00',
    },
  ];
}

export default function CradLearnWorkspace() {
  const [activeScenario, setActiveScenario] = useState<CurriculumScenario>(
    ALL_SCENARIOS[0]
  );
  const [sessionState, setSessionState] = useState<SessionState>('IDLE');
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    createInitialMessages(ALL_SCENARIOS[0])
  );
  const [intervention, setIntervention] = useState<A3Intervention | null>(null);
  const [errorStats, setErrorStats] =
    useState<VietnameseErrorStat[]>(INITIAL_STATS);
  const [isA3Collapsed, setIsA3Collapsed] = useState(false);

  const [stageWidthPct, setStageWidthPct] = useState(DEFAULT_STAGE_WIDTH_PCT);
  const [a3WidthPct, setA3WidthPct] = useState(DEFAULT_A3_WIDTH_PCT);
  const [draggingHandle, setDraggingHandle] = useState<'stage' | 'a3' | null>(
    null
  );

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsPlayback, setTtsPlayback] = useState<TtsPlaybackState>({
    isSpeaking: false,
    isMuted: false,
    activeMessageId: null,
    activeRole: null,
  });

  const mainContainerRef = useRef<HTMLElement>(null);
  const rightAreaRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const a2StateRef = useRef(createAgentA2State());
  const recognizerRef = useRef<SpeechRecognizerController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeTtsState((state) => {
      setTtsPlayback(state);
      setTtsEnabled(!state.isMuted);
      if (!state.isSpeaking || state.activeRole !== 'a1') {
        setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev));
      }
    });
    return () => {
      unsubscribe();
      recognizerRef.current?.abort();
      stopSpeaking();
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  // Auto-expand A3 panel whenever Agent A3 pauses or explains
  useEffect(() => {
    if (
      sessionState === 'PAUSED_BY_A3' ||
      sessionState === 'A3_EXPLAINING'
    ) {
      setIsA3Collapsed(false);
    }
  }, [sessionState]);

  // Live recording timer while microphone is active
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRecording]);

  const speakA1Reply = useCallback(
    (messageId: string, text: string, characterName: string) => {
      const started = speakAsA1(text, {
        messageId,
        characterName,
        speedMultiplier: ttsSpeed,
        onStart: () => setSessionState('A1_SPEAKING'),
        onEnd: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
        onError: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
      });
      if (!started) {
        setSessionState((prev) =>
          prev === 'A2_ANALYZING' || prev === 'RESUMING' || prev === 'A1_SPEAKING'
            ? 'IDLE'
            : prev
        );
      }
    },
    [ttsSpeed]
  );

  const handleSelectScenario = useCallback(
    (scenarioId: string) => {
      const next = getScenarioById(scenarioId);
      if (!next) return;
      clearPendingTimers();
      recognizerRef.current?.abort();
      stopSpeaking();
      a2StateRef.current = createAgentA2State();
      setIsRecording(false);
      setInterimTranscript('');
      setActiveScenario(next);
      const initialMsgs = createInitialMessages(next);
      setMessages(initialMsgs);
      setIntervention(null);
      setErrorStats(INITIAL_STATS);
      setSessionState('IDLE');
      speakA1Reply(
        initialMsgs[0].id,
        next.initialGreeting,
        next.modelConfig.characterName
      );
    },
    [clearPendingTimers, speakA1Reply]
  );

  const handleResetSession = useCallback(() => {
    clearPendingTimers();
    recognizerRef.current?.abort();
    stopSpeaking();
    a2StateRef.current = createAgentA2State();
    setIsRecording(false);
    setInterimTranscript('');
    const initId = `msg-a1-reset-${Date.now()}`;
    setMessages([
      {
        id: initId,
        sender: 'a1',
        text: activeScenario.initialGreeting,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
    setIntervention(null);
    setErrorStats(INITIAL_STATS);
    setSessionState('IDLE');
    speakA1Reply(
      initId,
      activeScenario.initialGreeting,
      activeScenario.modelConfig.characterName
    );
  }, [activeScenario, clearPendingTimers, speakA1Reply]);

  const submitUserTurn = useCallback(
    async (
      text: string,
      mode: InputMode,
      alternatives: Array<string | SpeechRecognitionAlternative> = []
    ) => {
      clearPendingTimers();
      const now = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const userMsgId = `msg-user-${Date.now()}`;

      const userMsg: ChatMessage = {
        id: userMsgId,
        sender: 'user',
        text,
        timestamp: now,
        inputMode: mode,
      };

      const historySnapshot = chatMessagesToHistory(messagesRef.current);
      setMessages((prev) => [...prev, userMsg]);

      await orchestrateUserTurn({
        messageId: userMsgId,
        userTranscript: text,
        speechRecognitionAlternatives: alternatives,
        scenario: activeScenario,
        history: historySnapshot,
        a2State: a2StateRef.current,
        callbacks: {
          onStateChange: (nextState) => setSessionState(nextState),
          onA2Analyzed: (a2Result, workspaceA2) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === userMsgId ? { ...m, a2Analysis: workspaceA2 } : m
              )
            );
            if (a2Result.errorsInline.length > 0) {
              setErrorStats((prev) => {
                const updated = [...prev];
                for (const err of a2Result.errorsInline) {
                  const existing = updated.find(
                    (s) => s.category.toLowerCase() === err.category.toLowerCase()
                  );
                  const example = `"${err.span}" → "${err.correction}"`;
                  if (existing) {
                    existing.count += 1;
                    existing.example = example;
                  } else {
                    updated.push({ category: err.category, count: 1, example });
                  }
                }
                return updated;
              });
            }
          },
          onA3Explanation: (_a3Result, nextIntervention) => {
            setIntervention(nextIntervention);
          },
          onA1Reply: (reply) => {
            const a1MsgId = `msg-a1-${Date.now()}`;
            setMessages((prev) => [
              ...prev,
              {
                id: a1MsgId,
                sender: 'a1',
                text: reply,
                timestamp: new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              },
            ]);
            speakA1Reply(
              a1MsgId,
              reply,
              activeScenario.modelConfig.characterName
            );
          },
        },
      });
    },
    [activeScenario, clearPendingTimers, speakA1Reply]
  );

  const handleToggleMic = useCallback(() => {
    if (isRecording) {
      recognizerRef.current?.stop();
      setIsRecording(false);
      return;
    }

    stopSpeaking();
    setInterimTranscript('');
    const recognizer = createSpeechRecognizer({
      lang: 'en-US',
      maxAlternatives: 5,
      onInterimTranscript: (interim, finalSoFar) => {
        const combined = [finalSoFar, interim].filter(Boolean).join(' ').trim();
        setInterimTranscript(combined);
      },
      onFinalResult: ({ transcript, alternatives }) => {
        setInterimTranscript('');
        setIsRecording(false);
        void submitUserTurn(transcript, 'Voice', alternatives);
      },
      onError: (code) => {
        setIsRecording(false);
        setInterimTranscript('');
        if (code === 'unsupported') {
          void submitUserTurn(
            'Yesterday I go to the café and I want order a coffee.',
            'Voice'
          );
        } else {
          setSessionState('IDLE');
        }
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });

    recognizerRef.current = recognizer;
    const started = recognizer.start();
    if (started) {
      setIsRecording(true);
      setSessionState('LISTENING');
    }
  }, [isRecording, submitUserTurn]);

  const handleExplainError = useCallback(
    (message: ChatMessage) => {
      const tags = message.a2Analysis?.errorTags ?? [];
      void explainMessageError({
        messageId: message.id,
        userTranscript: message.text,
        a2Result: {
          errorsInline: tags.map((t) => ({
            category: t.category,
            span: t.original,
            correction: t.suggestion,
            reasonShort: `${t.original} → ${t.suggestion}`,
          })),
          toA3: {
            errorCount: tags.length,
            errorTypes: Array.from(new Set(tags.map((t) => t.category))),
            severity: tags.length > 1 ? 'medium' : tags.length === 1 ? 'low' : 'none',
            repeatedPattern: false,
            shouldPause: true,
            pauseReason: 'Manual explanation requested.',
          },
        },
        scenario: activeScenario,
        callbacks: {
          onStateChange: (s) => setSessionState(s),
          onA3Explanation: (_res, nextIntervention) => {
            setIntervention(nextIntervention);
          },
        },
      });
    },
    [activeScenario]
  );

  const handleResumeWithA1 = useCallback(() => {
    stopSpeaking();
    setIntervention(null);
    const historySnapshot = chatMessagesToHistory(messagesRef.current);
    void resumeConversationWithA1({
      scenario: activeScenario,
      history: historySnapshot,
      callbacks: {
        onStateChange: (s) => setSessionState(s),
        onA1Reply: (reply) => {
          const a1MsgId = `msg-a1-${Date.now()}`;
          setMessages((prev) => [
            ...prev,
            {
              id: a1MsgId,
              sender: 'a1',
              text: reply,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ]);
          speakA1Reply(
            a1MsgId,
            reply,
            activeScenario.modelConfig.characterName
          );
        },
      },
    });
  }, [activeScenario, speakA1Reply]);

  const handleReplayMessage = useCallback(
    (message: ChatMessage) => {
      replayMessageTts(message.id, message.text, 'a1', {
        characterName: activeScenario.modelConfig.characterName,
        speedMultiplier: ttsSpeed,
        onStart: () => setSessionState('A1_SPEAKING'),
        onEnd: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
        onError: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
      });
    },
    [activeScenario.modelConfig.characterName, ttsSpeed]
  );

  const handleToggleTts = useCallback(() => {
    setTtsMuted(ttsEnabled);
  }, [ttsEnabled]);

  const handlePracticeRetry = useCallback(() => {
    stopSpeaking();
    setIntervention(null);
    setSessionState('IDLE');
    if (!isRecording) {
      handleToggleMic();
    }
  }, [handleToggleMic, isRecording]);

  const handleCycleTtsSpeed = useCallback(() => {
    setTtsSpeed((prev) => (prev === 1.0 ? 1.15 : prev === 1.15 ? 0.85 : 1.0));
  }, []);

  const handleStageHandleDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingHandle('stage');
    },
    []
  );

  const handleStageHandleMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (draggingHandle !== 'stage' || !mainContainerRef.current) return;
      const rect = mainContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setStageWidthPct(clamp(pct, 20, 52));
    },
    [draggingHandle]
  );

  const handleA3HandleDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingHandle('a3');
    },
    []
  );

  const handleA3HandleMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (draggingHandle !== 'a3' || !rightAreaRef.current) return;
      const rect = rightAreaRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((rect.right - e.clientX) / rect.width) * 100;
      setA3WidthPct(clamp(pct, 24, 56));
    },
    [draggingHandle]
  );

  const handleHandleUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDraggingHandle(null);
    },
    []
  );

  const handleStageKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStageWidthPct((prev) => clamp(prev - 2, 20, 52));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStageWidthPct((prev) => clamp(prev + 2, 20, 52));
      }
    },
    []
  );

  const handleA3KeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setA3WidthPct((prev) => clamp(prev + 2, 24, 56));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setA3WidthPct((prev) => clamp(prev - 2, 24, 56));
      }
    },
    []
  );

  const isA3Expanded =
    !isA3Collapsed ||
    ((sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING') &&
      intervention !== null);

  return (
    <div
      className={`h-app w-full flex flex-col overflow-hidden bg-charcoal-950 p-2 sm:p-3 gap-2 sm:gap-3 ${
        draggingHandle ? 'select-none' : ''
      }`}
    >
      {/* Top Slim Header */}
      <TopHeader
        activeScenario={activeScenario}
        onSelectScenario={handleSelectScenario}
        sessionState={sessionState}
        onResetSession={handleResetSession}
      />

      {/* Main Content Area filling remaining viewport height without page scroll */}
      <main
        ref={mainContainerRef}
        className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 lg:gap-0"
      >
        {/* Left Column: Resizable 3D Stage + Overlay HUD */}
        <Stage3DColumn
          scenario={activeScenario}
          sessionState={sessionState}
          isAiSpeaking={ttsPlayback.isSpeaking && ttsPlayback.activeRole === 'a1'}
          widthPercent={stageWidthPct}
          isResizing={draggingHandle !== null}
        />

        {/* Drag Handle: 3D Stage <-> Chat & Tutor */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize 3D stage and chat workspace"
          aria-valuenow={Math.round(stageWidthPct)}
          aria-valuemin={20}
          aria-valuemax={52}
          tabIndex={0}
          onPointerDown={handleStageHandleDown}
          onPointerMove={handleStageHandleMove}
          onPointerUp={handleHandleUp}
          onPointerCancel={handleHandleUp}
          onDoubleClick={() => setStageWidthPct(DEFAULT_STAGE_WIDTH_PCT)}
          onKeyDown={handleStageKeyDown}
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

        {/* Right Workspace: Resizable Chat Panel (with fitted input bar) + A3 Tutor Panel */}
        <div
          ref={rightAreaRef}
          className="flex-1 min-w-0 min-h-0 flex flex-col md:flex-row gap-2 md:gap-0 overflow-hidden"
        >
          {/* Middle Chat Panel Column: Chat Stream + Compact Input Bar matched to Chat width */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
            <ChatStreamColumn
              messages={messages}
              characterName={activeScenario.modelConfig.characterName}
              activeTtsMessageId={ttsPlayback.activeMessageId}
              ttsMuted={ttsPlayback.isMuted}
              onExplainError={handleExplainError}
              onReplayMessage={handleReplayMessage}
              onToggleMute={handleToggleTts}
            />

            <BottomInputBar
              sessionState={sessionState}
              isRecording={isRecording}
              recordingSeconds={recordingSeconds}
              interimTranscript={interimTranscript}
              ttsEnabled={ttsEnabled}
              ttsSpeed={ttsSpeed}
              onSendText={(text) => void submitUserTurn(text, 'Text')}
              onToggleMic={handleToggleMic}
              onToggleTts={handleToggleTts}
              onCycleTtsSpeed={handleCycleTtsSpeed}
            />
          </div>

          {/* Drag Handle: Chat Panel <-> Agent A3 Tutor */}
          {isA3Expanded && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize chat panel and Agent A3 tutor panel"
              aria-valuenow={Math.round(a3WidthPct)}
              aria-valuemin={24}
              aria-valuemax={56}
              tabIndex={0}
              onPointerDown={handleA3HandleDown}
              onPointerMove={handleA3HandleMove}
              onPointerUp={handleHandleUp}
              onPointerCancel={handleHandleUp}
              onDoubleClick={() => setA3WidthPct(DEFAULT_A3_WIDTH_PCT)}
              onKeyDown={handleA3KeyDown}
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

          {/* Right Column: Resizable Agent A3 Tutor Panel */}
          <A3TutorColumn
            sessionState={sessionState}
            intervention={intervention}
            errorStats={errorStats}
            isCollapsed={isA3Collapsed}
            widthPercent={a3WidthPct}
            onToggleCollapse={() => setIsA3Collapsed((prev) => !prev)}
            onPracticeRetry={handlePracticeRetry}
            onResumeWithA1={handleResumeWithA1}
          />
        </div>
      </main>
    </div>
  );
}
