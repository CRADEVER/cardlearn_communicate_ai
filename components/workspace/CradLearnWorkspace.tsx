'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_SCENARIOS,
  getScenarioById,
  type CurriculumScenario,
} from '@/src/data/curriculum';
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
    category: 'Article Omission (a / an / the)',
    count: 1,
    example: '"I want iced latte" → "I\'d like an iced latte"',
  },
  {
    category: 'Tense / Aspect Drop',
    count: 1,
    example: '"Yesterday I go there" → "Yesterday I went there"',
  },
  {
    category: 'Preposition Interference',
    count: 0,
    example: 'No occurrences in this session yet',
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
      text: 'Hi! I want order one iced latte with oat milk please.',
      timestamp: '09:01',
      inputMode: 'Voice',
      a2Analysis: {
        hasErrors: true,
        shouldPause: false,
        errorTags: [
          {
            category: 'Missing "to" Infinitive',
            original: 'want order',
            suggestion: 'want to order / would like to order',
          },
          {
            category: 'Article Omission',
            original: 'one iced latte',
            suggestion: 'an iced latte',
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

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsSpeed, setTtsSpeed] = useState(1.0);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearPendingTimers(), [clearPendingTimers]);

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
      setIsRecording(false);
      setActiveScenario(next);
      setMessages(createInitialMessages(next));
      setIntervention(null);
      setSessionState('IDLE');
    },
    [clearPendingTimers]
  );

  const handleResetSession = useCallback(() => {
    clearPendingTimers();
    setIsRecording(false);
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

  const simulateTurn = useCallback(
    (text: string, mode: InputMode) => {
      clearPendingTimers();
      const now = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const userMsgId = `msg-user-${Date.now()}`;

      const looksLikeError =
        /\b(want order|yesterday i go|very like|i am agree)\b/i.test(text);

      const userMsg: ChatMessage = {
        id: userMsgId,
        sender: 'user',
        text,
        timestamp: now,
        inputMode: mode,
        a2Analysis: looksLikeError
          ? {
              hasErrors: true,
              shouldPause: true,
              errorTags: [
                {
                  category: 'VN-L1 Verb / Structure',
                  original: text,
                  suggestion: 'Use standard English verb + preposition framing.',
                },
              ],
              correctedSentence:
                "I'd like to try that—let's keep practicing this structure!",
            }
          : {
              hasErrors: false,
              shouldPause: false,
              errorTags: [],
              correctedSentence: text,
            },
      };

      setMessages((prev) => [...prev, userMsg]);
      setSessionState('ANALYZING');

      const t1 = setTimeout(() => {
        if (looksLikeError) {
          setIntervention({
            messageId: userMsgId,
            userText: text,
            correctedText:
              userMsg.a2Analysis?.correctedSentence ??
              'Use standard English verb framing.',
            explanation:
              'Vietnamese speakers often translate verb-to-verb or omit linking particles ("to", "with", "that"). Pausing briefly to fix this pattern builds automatic fluency.',
            errorCategories: ['VN-L1 Structure Transfer', 'Verb Pattern'],
            vietnameseTip:
              'Mẹo nhanh: Sau "want / would like", luôn dùng "to + V" (ví dụ: "want to order") thay vì ghép trực tiếp hai động từ.',
          });
          setSessionState('PAUSED_BY_A3');
          return;
        }

        setSessionState('A1_SPEAKING');
        const t2 = setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-a1-${Date.now()}`,
              sender: 'a1',
              text: `Got it! That sounds great in "${activeScenario.title}". Could you tell me a bit more about your preference?`,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ]);
          setSessionState('IDLE');
        }, 700);
        timersRef.current.push(t2);
      }, 500);

      timersRef.current.push(t1);
    },
    [activeScenario.title, clearPendingTimers]
  );

  const handleToggleMic = useCallback(() => {
    if (isRecording) {
      setIsRecording(false);
      simulateTurn(
        'Yesterday I go to the café and I want order a coffee.',
        'Voice'
      );
    } else {
      setIsRecording(true);
      setSessionState('LISTENING');
    }
  }, [isRecording, simulateTurn]);

  const handleExplainError = useCallback((message: ChatMessage) => {
    setIntervention({
      messageId: message.id,
      userText: message.text,
      correctedText:
        message.a2Analysis?.correctedSentence ?? message.text,
      explanation:
        'In English, verbs like "want" require "to + base verb", and countable singular drinks like "iced latte" require an article ("an").',
      errorCategories:
        message.a2Analysis?.errorTags.map((t) => t.category) ?? [
          'Grammar Review',
        ],
      vietnameseTip:
        'Trong tiếng Việt ta nói "muốn gọi một ly", nhưng tiếng Anh cần "want to order an..." (có "to" và mạo từ "an").',
    });
    setSessionState('PAUSED_BY_A3');
  }, []);

  const handleResumeWithA1 = useCallback(() => {
    setIntervention(null);
    setSessionState('IDLE');
  }, []);

  const handlePracticeRetry = useCallback(() => {
    setIntervention(null);
    setSessionState('LISTENING');
    setIsRecording(true);
  }, []);

  const handleCycleTtsSpeed = useCallback(() => {
    setTtsSpeed((prev) => (prev === 1.0 ? 1.15 : prev === 1.15 ? 0.85 : 1.0));
  }, []);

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
        <Stage3DColumn scenario={activeScenario} sessionState={sessionState} />

        {/* Middle (40%) + Right (28%) + Shared Bottom Bar (68%) */}
        <div className="w-full lg:w-[68%] flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 flex flex-col md:flex-row">
            {/* Middle Column (40% of viewport = 58.8235% of 68%) */}
            <ChatStreamColumn
              messages={messages}
              characterName={activeScenario.modelConfig.characterName}
              onExplainError={handleExplainError}
            />

            {/* Right Column (28% of viewport = 41.1765% of 68%) */}
            <A3TutorColumn
              sessionState={sessionState}
              intervention={intervention}
              errorStats={errorStats}
              onPracticeRetry={handlePracticeRetry}
              onResumeWithA1={handleResumeWithA1}
            />
          </div>

          {/* Bottom Input Bar spanning Middle + Right columns */}
          <BottomInputBar
            sessionState={sessionState}
            isRecording={isRecording}
            recordingSeconds={recordingSeconds}
            ttsEnabled={ttsEnabled}
            ttsSpeed={ttsSpeed}
            onSendText={(text) => simulateTurn(text, 'Text')}
            onToggleMic={handleToggleMic}
            onToggleTts={() => setTtsEnabled((prev) => !prev)}
            onCycleTtsSpeed={handleCycleTtsSpeed}
          />
        </div>
      </main>
    </div>
  );
}
