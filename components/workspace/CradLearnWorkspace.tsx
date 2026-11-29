'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  speakAsA3,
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

const INITIAL_STATS: VietnameseErrorStat[] = [
  {
    category: 'Final Consonant',
    count: 1,
    example: '"ice latte" → "iced latte"',
  },
  {
    category: 'Verb Tense',
    count: 1,
    example: '"Yesterday I go" → "Yesterday I went"',
  },
  {
    category: 'Word Choice',
    count: 1,
    example: '"want order one" → "would like to order an"',
  },
];

function createInitialMessages(scenario: CurriculumScenario): ChatMessage[] {
  return [
    {
      id: `msg-a1-init-${scenario.scenarioId}`,
      sender: 'a1',
      text: scenario.initialGreeting,
      timestamp: '09:00',
    },
    {
      id: `msg-user-demo-${scenario.scenarioId}`,
      sender: 'user',
      text: 'Hi! I want order one ice latte with oat milk please.',
      timestamp: '09:01',
      inputMode: 'Voice',
      a2Analysis: {
        hasErrors: true,
        shouldPause: false,
        errorTags: [
          {
            category: 'Word Choice',
            original: 'want order one',
            suggestion: 'would like to order an',
          },
          {
            category: 'Final Consonant',
            original: 'ice latte',
            suggestion: 'iced latte',
          },
        ],
        correctedSentence:
          "Hi! I'd like to order an iced latte with oat milk, please.",
      },
    },
    {
      id: `msg-a1-followup-${scenario.scenarioId}`,
      sender: 'a1',
      text: 'Sure thing! One oat milk iced latte coming up. Would you like that for here or to go?',
      timestamp: '09:01',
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
      setMessages(createInitialMessages(next));
      setIntervention(null);
      setSessionState('IDLE');
    },
    [clearPendingTimers]
  );

  const handleResetSession = useCallback(() => {
    clearPendingTimers();
    recognizerRef.current?.abort();
    stopSpeaking();
    a2StateRef.current = createAgentA2State();
    setIsRecording(false);
    setInterimTranscript('');
    setMessages([
      {
        id: `msg-a1-reset-${Date.now()}`,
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
  }, [activeScenario, clearPendingTimers]);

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
          onPlayA3TTS: (spokenText) => {
            speakAsA3(spokenText, {
              messageId: `a3-${userMsgId}`,
              speedMultiplier: ttsSpeed,
            });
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
            speakAsA1(reply, {
              messageId: a1MsgId,
              characterName: activeScenario.modelConfig.characterName,
              speedMultiplier: ttsSpeed,
            });
          },
        },
      });
    },
    [activeScenario, clearPendingTimers, ttsSpeed]
  );

  const handleToggleMic = useCallback(() => {
    if (isRecording) {
      recognizerRef.current?.stop();
      setIsRecording(false);
      return;
    }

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
          onPlayA3TTS: (spokenText) => {
            speakAsA3(spokenText, {
              messageId: `a3-${message.id}`,
              speedMultiplier: ttsSpeed,
            });
          },
        },
      });
    },
    [activeScenario, ttsSpeed]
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
          speakAsA1(reply, {
            messageId: a1MsgId,
            characterName: activeScenario.modelConfig.characterName,
            speedMultiplier: ttsSpeed,
          });
        },
      },
    });
  }, [activeScenario, ttsSpeed]);

  const handleReplayMessage = useCallback(
    (message: ChatMessage) => {
      replayMessageTts(message.id, message.text, 'a1', {
        characterName: activeScenario.modelConfig.characterName,
        speedMultiplier: ttsSpeed,
      });
    },
    [activeScenario.modelConfig.characterName, ttsSpeed]
  );

  const handleReplayA3 = useCallback(() => {
    if (!intervention) return;
    replayMessageTts(
      `a3-${intervention.messageId}`,
      intervention.explanation,
      'a3',
      { speedMultiplier: ttsSpeed }
    );
  }, [intervention, ttsSpeed]);

  const handleToggleTts = useCallback(() => {
    setTtsMuted(ttsEnabled);
  }, [ttsEnabled]);

  const handlePracticeRetry = useCallback(() => {
    setIntervention(null);
    setSessionState('LISTENING');
    setIsRecording(true);
  }, []);

  const handleCycleTtsSpeed = useCallback(() => {
    setTtsSpeed((prev) => (prev === 1.0 ? 1.15 : prev === 1.15 ? 0.85 : 1.0));
  }, []);

  const handleSelectDemoState = useCallback(
    (nextState: SessionState) => {
      clearPendingTimers();
      setIsRecording(nextState === 'LISTENING');
      if (nextState === 'PAUSED_BY_A3' || nextState === 'A3_EXPLAINING') {
        setIntervention((prev) =>
          prev ?? {
            messageId: 'demo-intervention',
            userText: 'Hi! I want order one ice latte with oat milk please.',
            correctedText:
              "Hi! I'd like to order an iced latte with oat milk, please.",
            explanation:
              'Demo preview of Tutor A3 intervention: watch the 3D character step back and dim while A3 explains the L1 transfer pattern.',
            errorCategories: ['Word Choice', 'Final Consonant'],
            vietnameseTip:
              'Dùng "would like to order an iced latte" và bật rõ âm cuối /t/ ở từ "iced".',
          }
        );
      } else {
        setIntervention(null);
      }
      setSessionState(nextState);
    },
    [clearPendingTimers]
  );

  return (
    <div className="h-app w-full flex flex-col overflow-hidden bg-slate-100">
      {/* Top Slim Header (48px) */}
      <TopHeader
        activeScenario={activeScenario}
        onSelectScenario={handleSelectScenario}
        sessionState={sessionState}
        onResetSession={handleResetSession}
      />

      {/* Main Content Area filling remaining viewport height without page scroll */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left Column (32%): 3D Stage + Overlay Badge */}
        <Stage3DColumn
          scenario={activeScenario}
          sessionState={sessionState}
          onSelectDemoState={handleSelectDemoState}
        />

        {/* Middle (40%+) + Right (28% or collapsed) + Shared Bottom Bar (68%) */}
        <div className="w-full lg:w-[68%] flex-1 min-w-0 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Middle Column: flex-1 expands smoothly when Right Column collapses */}
            <ChatStreamColumn
              messages={messages}
              characterName={activeScenario.modelConfig.characterName}
              activeTtsMessageId={ttsPlayback.activeMessageId}
              ttsMuted={ttsPlayback.isMuted}
              onExplainError={handleExplainError}
              onReplayMessage={handleReplayMessage}
              onToggleMute={handleToggleTts}
            />

            {/* Right Column: 28% of viewport (41.1765% of 68%) or 44px rail when collapsed */}
            <A3TutorColumn
              sessionState={sessionState}
              intervention={intervention}
              errorStats={errorStats}
              isCollapsed={isA3Collapsed}
              isA3Speaking={
                ttsPlayback.isSpeaking && ttsPlayback.activeRole === 'a3'
              }
              ttsMuted={ttsPlayback.isMuted}
              onToggleCollapse={() => setIsA3Collapsed((prev) => !prev)}
              onPracticeRetry={handlePracticeRetry}
              onResumeWithA1={handleResumeWithA1}
              onReplayA3={handleReplayA3}
              onToggleMute={handleToggleTts}
            />
          </div>

          {/* Bottom Input Bar spanning Middle + Right columns */}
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
      </main>
    </div>
  );
}
