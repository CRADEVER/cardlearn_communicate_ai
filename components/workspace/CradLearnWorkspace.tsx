'use client';

import {
  useCallback,
  useEffect,
  useMemo,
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
import type { DictionaryEntry } from '@/src/data/learningContent';
import {
  createAgentA2State,
  type AgentA2InlineError,
  type SpeechRecognitionAlternative,
} from '@/src/services/agentA2';
import {
  addMistakesFromTurn,
  assessPronunciation,
  createInitialProgressState,
  deleteCustomPracticeSentence,
  deleteMistakeEntry,
  getDueSm2Cards,
  getPhonemeArticulatoryTips,
  loadProgressFromStorage,
  markScenarioCompleted,
  recordActivityAndXp,
  reviewSm2Card,
  saveCustomPracticeSentence,
  saveProgressToStorage,
  syncErrorStatsIntoMastery,
  toggleMistakeReviewed,
  upsertCardIntoProgress,
  type LearningProgressState,
  type PlacementResult,
  type PronunciationAssessmentResult,
  type Sm2Rating,
} from '@/src/services/learningEngine';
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
import type { WordAnchorRect } from './ChatStreamColumn';
import WordLookupPopover from '../studio/WordLookupPopover';
import type { WritingAndGamesSubTab } from '../studio/WritingAndGamesView';
import AppNavShell, { type MainTab } from '../sections/AppNavShell';
import HomeDashboardView from '../sections/HomeDashboardView';
import LearningRoadmapView from '../sections/LearningRoadmapView';
import RoleplayTutorView, {
  type RoleplayPronunciationSummary,
} from '../sections/RoleplayTutorView';
import PracticeLabHubView, {
  type PracticeSubTab,
} from '../sections/PracticeLabHubView';
import ProgressProfileView from '../sections/ProgressProfileView';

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
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [practiceSubTab, setPracticeSubTab] = useState<PracticeSubTab>('overview');
  const [gamesSubTab, setGamesSubTab] = useState<WritingAndGamesSubTab>('writing');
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
  const [latestPronunciation, setLatestPronunciation] =
    useState<RoleplayPronunciationSummary | null>(null);

  const [progress, setProgress] = useState<LearningProgressState>(() =>
    createInitialProgressState()
  );
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);

  const [lookupPopover, setLookupPopover] = useState<{
    word: string;
    contextSentence: string;
    anchorRect: WordAnchorRect;
  } | null>(null);
  const [importedPronounceText, setImportedPronounceText] = useState<string | null>(
    null
  );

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
  const errorStatsRef = useRef<VietnameseErrorStat[]>(errorStats);
  errorStatsRef.current = errorStats;

  // Hydrate progress state safely from localStorage on client mount & pre-warm A2 GEC engine
  useEffect(() => {
    setProgress(loadProgressFromStorage());
    setHasLoadedStorage(true);
    if (typeof fetch === 'function') {
      void fetch('/api/agent-a2').catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) return;
    saveProgressToStorage(progress);
  }, [progress, hasLoadedStorage]);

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
      setSessionState((prev) =>
        prev === 'A2_ANALYZING' || prev === 'RESUMING' || prev === 'A1_SPEAKING'
          ? 'IDLE'
          : prev
      );
      speakAsA1(text, {
        messageId,
        characterName,
        speedMultiplier: ttsSpeed,
        onStart: () => setSessionState('A1_SPEAKING'),
        onEnd: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
        onError: () =>
          setSessionState((prev) => (prev === 'A1_SPEAKING' ? 'IDLE' : prev)),
      });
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
      setLookupPopover(null);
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
    setLookupPopover(null);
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
      setProgress((prev) => recordActivityAndXp(prev, 10));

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
            if (mode === 'Voice') {
              const targetSentence = workspaceA2.correctedSentence || text;
              const normalizedAlts = alternatives.map((a) =>
                typeof a === 'string' ? { transcript: a } : a
              );
              const assessed = assessPronunciation(targetSentence, text, normalizedAlts);
              const tips = getPhonemeArticulatoryTips(targetSentence).map(
                (t) => `${t.symbol}: ${t.mouthTipVi}`
              );
              setLatestPronunciation({
                score: assessed.overallScore,
                transcript: text,
                tips,
                words: assessed.words.map((w) => ({
                  target: w.expected,
                  status: w.status,
                })),
              });
            }
            if (a2Result.errorsInline.length > 0) {
              const updatedStats = errorStatsRef.current.map((s) => ({ ...s }));
              for (const err of a2Result.errorsInline) {
                const existing = updatedStats.find(
                  (s) => s.category.toLowerCase() === err.category.toLowerCase()
                );
                const example = `"${err.span}" → "${err.correction}"`;
                if (existing) {
                  existing.count += 1;
                  existing.example = example;
                } else {
                  updatedStats.push({ category: err.category, count: 1, example });
                }
              }
              setErrorStats(updatedStats);
              setProgress((p) =>
                addMistakesFromTurn(
                  syncErrorStatsIntoMastery(p, updatedStats),
                  a2Result.errorsInline,
                  'roleplay'
                )
              );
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

  // Studio callbacks
  const handleSaveEntryToDeck = useCallback((entry: DictionaryEntry) => {
    setProgress((prev) => recordActivityAndXp(upsertCardIntoProgress(prev, entry), 5));
  }, []);

  const handleReviewSm2Card = useCallback((cardId: string, rating: Sm2Rating) => {
    setProgress((prev) => {
      const updatedCards = prev.cards.map((c) =>
        c.id === cardId ? reviewSm2Card(c, rating) : c
      );
      return recordActivityAndXp({ ...prev, cards: updatedCards }, 10);
    });
  }, []);

  const handleRecordPronunciation = useCallback(
    (result: PronunciationAssessmentResult) => {
      setProgress((prev) => {
        const nextWeak = { ...prev.weakWords };
        for (const w of result.words) {
          if (w.score < 85) {
            const key = w.expected.toLowerCase().replace(/[^a-z0-9']/g, '');
            if (!key) continue;
            const prevStat = nextWeak[key];
            nextWeak[key] = {
              word: key,
              attempts: (prevStat?.attempts ?? 0) + 1,
              lastScore: w.score,
              ipa: w.ipa,
            };
          }
        }
        const history = [
          {
            id: `pron-${Date.now()}`,
            sentence: result.expectedText,
            overallScore: result.overallScore,
            timestamp: Date.now(),
          },
          ...prev.pronunciationHistory,
        ].slice(0, 30);

        return recordActivityAndXp(
          {
            ...prev,
            weakWords: nextWeak,
            pronunciationHistory: history,
          },
          15
        );
      });
    },
    []
  );

  const handleRewardGameXp = useCallback(
    (xpDelta: number, practicedCategory?: string) => {
      setProgress((prev) => {
        const nextMastery = { ...prev.errorMastery };
        if (practicedCategory) {
          const cur = nextMastery[practicedCategory] ?? {
            encounters: 1,
            practiced: 0,
          };
          nextMastery[practicedCategory] = {
            encounters: cur.encounters,
            practiced: cur.practiced + 1,
          };
        }
        return recordActivityAndXp(
          {
            ...prev,
            gamesCompleted: prev.gamesCompleted + 1,
            errorMastery: nextMastery,
          },
          xpDelta
        );
      });
    },
    []
  );

  const handleCompletePlacement = useCallback((result: PlacementResult) => {
    setProgress((prev) =>
      recordActivityAndXp(
        {
          ...prev,
          cefrLevel: result.level,
          placementScorePct: result.scorePct,
        },
        25
      )
    );
  }, []);

  const handleCompleteScenario = useCallback((scenarioId: string) => {
    setProgress((prev) => {
      const already = prev.completedScenarioIds.includes(scenarioId);
      const next = markScenarioCompleted(prev, scenarioId);
      return already ? next : recordActivityAndXp(next, 30);
    });
  }, []);

  const handleWritingAnalyzed = useCallback((inlineErrors: AgentA2InlineError[]) => {
    const nextStats = errorStatsRef.current.map((s) => ({ ...s }));
    for (const err of inlineErrors) {
      const existing = nextStats.find(
        (s) => s.category.toLowerCase() === err.category.toLowerCase()
      );
      const example = `"${err.span}" → "${err.correction}"`;
      if (existing) {
        existing.count += 1;
        existing.example = example;
      } else {
        nextStats.push({ category: err.category, count: 1, example });
      }
    }
    if (inlineErrors.length > 0) setErrorStats(nextStats);
    setProgress((prev) => {
      const withMistakes = addMistakesFromTurn(
        syncErrorStatsIntoMastery(prev, nextStats),
        inlineErrors,
        'writing'
      );
      return {
        ...withMistakes,
        writingReviewsCompleted: withMistakes.writingReviewsCompleted + 1,
      };
    });
  }, []);

  // Resizer handlers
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

  const savedWordSet = useMemo(
    () => new Set(progress.cards.map((c) => c.word.toLowerCase())),
    [progress.cards]
  );
  const dueCardsCount = useMemo(
    () => getDueSm2Cards(progress.cards).length,
    [progress.cards]
  );

  const unreviewedMistakesCount = useMemo(
    () => progress.mistakes.filter((m) => !m.reviewed).length,
    [progress.mistakes]
  );

  const practicedVocabulary = useMemo(() => {
    const userCorpus = messages
      .filter((m) => m.sender === 'user')
      .map((m) => m.text.toLowerCase())
      .join(' ');
    return activeScenario.targetVocabulary.filter((phrase) =>
      userCorpus.includes(phrase.toLowerCase())
    );
  }, [activeScenario.targetVocabulary, messages]);

  const isA3Expanded =
    !isA3Collapsed ||
    ((sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING') &&
      intervention !== null);

  return (
    <div className={draggingHandle ? 'select-none' : ''}>
      <AppNavShell
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setLookupPopover(null);
          setActiveTab(tab);
        }}
        cefrLevel={progress.cefrLevel}
        xp={progress.xp}
        streakDays={progress.streakDays}
        dueCardsCount={dueCardsCount}
        unreviewedMistakesCount={unreviewedMistakesCount}
        activeScenarioTitle={activeScenario.title}
        onResetSession={handleResetSession}
      >
        {/* 1. KHÁM PHÁ */}
        {activeTab === 'home' && (
          <HomeDashboardView
            progress={progress}
            activeScenario={activeScenario}
            savedWords={savedWordSet}
            onNavigateMain={(tab) => setActiveTab(tab)}
            onLaunchScenario={(scenarioId) => {
              handleSelectScenario(scenarioId);
              setActiveTab('tutor');
            }}
            onNavigatePractice={(subTab, subGame) => {
              setPracticeSubTab(subTab);
              if (subGame) setGamesSubTab(subGame);
              if (subTab === 'vocab' || subTab === 'pronounce') {
                setActiveTab('vocabulary');
              } else if (subTab === 'grammar') {
                setActiveTab('grammar');
              } else if (subTab === 'mistakes') {
                setActiveTab('mistakes');
              } else {
                setActiveTab('exam');
              }
            }}
            onSaveWordToDeck={handleSaveEntryToDeck}
            onLookupWord={(word, contextSentence, anchorRect) =>
              setLookupPopover({ word, contextSentence, anchorRect })
            }
          />
        )}

        {/* 2. NGỮ PHÁP & LỘ TRÌNH HỌC */}
        {activeTab === 'grammar' && (
          <LearningRoadmapView
            completedScenarioIds={progress.completedScenarioIds}
            gamesCompleted={progress.gamesCompleted}
            pronunciationCount={progress.pronunciationHistory.length}
            onLaunchScenario={(scenarioId) => {
              handleSelectScenario(scenarioId);
              setActiveTab('tutor');
            }}
            onNavigatePractice={(subTab, subGame) => {
              setPracticeSubTab(subTab);
              if (subGame) setGamesSubTab(subGame);
              if (subTab === 'vocab' || subTab === 'pronounce') {
                setActiveTab('vocabulary');
              } else if (subTab === 'mistakes') {
                setActiveTab('mistakes');
              } else if (subTab === 'grammar') {
                setActiveTab('grammar');
              } else {
                setActiveTab('exam');
              }
            }}
          />
        )}

        {/* 3. NHẬP VAI 3D */}
        {activeTab === 'tutor' && (
          <RoleplayTutorView
            activeScenario={activeScenario}
            completedScenarioIds={progress.completedScenarioIds}
            sessionState={sessionState}
            messages={messages}
            intervention={intervention}
            errorStats={errorStats}
            isA3Collapsed={isA3Collapsed}
            isA3Expanded={isA3Expanded}
            stageWidthPct={stageWidthPct}
            a3WidthPct={a3WidthPct}
            draggingHandle={draggingHandle}
            practicedVocabulary={practicedVocabulary}
            ttsPlayback={ttsPlayback}
            ttsEnabled={ttsEnabled}
            ttsSpeed={ttsSpeed}
            isRecording={isRecording}
            recordingSeconds={recordingSeconds}
            interimTranscript={interimTranscript}
            latestPronunciation={latestPronunciation}
            mainContainerRef={mainContainerRef}
            rightAreaRef={rightAreaRef}
            onSelectScenario={handleSelectScenario}
            onCompleteScenario={handleCompleteScenario}
            onResetSession={handleResetSession}
            onExplainError={handleExplainError}
            onReplayMessage={handleReplayMessage}
            onToggleTts={handleToggleTts}
            onLookupWord={(word, contextSentence, anchorRect) =>
              setLookupPopover({ word, contextSentence, anchorRect })
            }
            onSendText={(text) => void submitUserTurn(text, 'Text')}
            onToggleMic={handleToggleMic}
            onCycleTtsSpeed={handleCycleTtsSpeed}
            onToggleA3Collapse={() => setIsA3Collapsed((prev) => !prev)}
            onPracticeRetry={handlePracticeRetry}
            onResumeWithA1={handleResumeWithA1}
            onStageHandleDown={handleStageHandleDown}
            onStageHandleMove={handleStageHandleMove}
            onA3HandleDown={handleA3HandleDown}
            onA3HandleMove={handleA3HandleMove}
            onHandleUp={handleHandleUp}
            onResetStageWidth={() => setStageWidthPct(DEFAULT_STAGE_WIDTH_PCT)}
            onResetA3Width={() => setA3WidthPct(DEFAULT_A3_WIDTH_PCT)}
            onStageKeyDown={handleStageKeyDown}
            onA3KeyDown={handleA3KeyDown}
          />
        )}

        {/* 4. TỪ VỰNG, LUYỆN ĐỀ & SỔ LỖI SAI */}
        {(activeTab === 'vocabulary' ||
          activeTab === 'exam' ||
          activeTab === 'mistakes') && (
          <PracticeLabHubView
            activeSubTab={
              activeTab === 'vocabulary'
                ? 'vocab'
                : activeTab === 'exam'
                  ? 'exam'
                  : 'mistakes'
            }
            hideSubNav
            gamesSubTab={gamesSubTab}
            onSelectSubTab={(sub) => {
              setLookupPopover(null);
              setPracticeSubTab(sub);
            }}
            onSelectGamesSubTab={setGamesSubTab}
            progress={progress}
            errorStats={errorStats}
            savedWords={savedWordSet}
            importedPronounceText={importedPronounceText}
            onSendToPronounceLab={(sentence) => setImportedPronounceText(sentence)}
            onRecordAssessment={handleRecordPronunciation}
            onSaveWordToDeck={handleSaveEntryToDeck}
            onReviewSm2Card={handleReviewSm2Card}
            onSaveMySentence={(sentence) =>
              setProgress((prev) => saveCustomPracticeSentence(prev, sentence))
            }
            onDeleteMySentence={(sentence) =>
              setProgress((prev) => deleteCustomPracticeSentence(prev, sentence))
            }
            onToggleMistakeReviewed={(mistakeId) =>
              setProgress((prev) => toggleMistakeReviewed(prev, mistakeId))
            }
            onDeleteMistake={(mistakeId) =>
              setProgress((prev) => deleteMistakeEntry(prev, mistakeId))
            }
            onRewardXp={handleRewardGameXp}
            onWritingAnalyzed={handleWritingAnalyzed}
            onLookupWord={(word, contextSentence, anchorRect) =>
              setLookupPopover({ word, contextSentence, anchorRect })
            }
          />
        )}

        {/* 5. MY PROGRESS, RANK PODIUM & CEFR PLACEMENT */}
        {activeTab === 'progress' && (
          <ProgressProfileView
            progress={progress}
            onUpdateDailyGoalXp={(goalXp) =>
              setProgress((prev) => ({ ...prev, dailyGoalXp: goalXp }))
            }
            onCompletePlacement={handleCompletePlacement}
            onJumpToScenario={(scenarioId) => {
              handleSelectScenario(scenarioId);
              setActiveTab('tutor');
            }}
            onJumpToMistakeNotebook={() => {
              setPracticeSubTab('mistakes');
              setActiveTab('mistakes');
            }}
          />
        )}
      </AppNavShell>

      {/* FLOATING WORD LOOKUP POPOVER (Available in Roleplay, Home Word of Day & Guided Reading) */}
      {lookupPopover && (
        <WordLookupPopover
          word={lookupPopover.word}
          contextSentence={lookupPopover.contextSentence}
          anchorRect={lookupPopover.anchorRect}
          savedWords={savedWordSet}
          onSaveToDeck={handleSaveEntryToDeck}
          onClose={() => setLookupPopover(null)}
        />
      )}
    </div>
  );
}
