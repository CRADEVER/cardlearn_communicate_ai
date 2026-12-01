'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  History,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  lookupWordOffline,
  SHADOWING_PASSAGES,
  type CefrLevel,
  type DictionaryEntry,
  type ShadowingPassage,
} from '@/src/data/learningContent';
import {
  assessPronunciation,
  getPhonemeArticulatoryTips,
  type PracticeHistoryEntry,
  type PronunciationAssessmentResult,
  type WeakWordStat,
} from '@/src/services/learningEngine';
import {
  createSpeechRecognizer,
  speakPracticePhrase,
  stopSpeaking,
  type SpeechRecognizerController,
} from '@/src/services/speechService';

interface PronunciationLabViewProps {
  initialCustomText?: string | null;
  weakWords: Record<string, WeakWordStat>;
  savedWords: Set<string>;
  mySentences?: string[];
  practiceHistory?: PracticeHistoryEntry[];
  onRecordAssessment: (result: PronunciationAssessmentResult) => void;
  onSaveWordToDeck: (entry: DictionaryEntry) => void;
  onSaveMySentence?: (sentence: string) => void;
  onDeleteMySentence?: (sentence: string) => void;
}

const SPEED_OPTIONS = [0.75, 0.85, 1.0, 1.15] as const;

export default function PronunciationLabView({
  initialCustomText,
  weakWords,
  savedWords,
  mySentences = [],
  practiceHistory = [],
  onRecordAssessment,
  onSaveWordToDeck,
  onSaveMySentence,
  onDeleteMySentence,
}: PronunciationLabViewProps) {
  const [passages, setPassages] = useState<ShadowingPassage[]>(SHADOWING_PASSAGES);
  const [selectedPassageId, setSelectedPassageId] = useState<string>(
    SHADOWING_PASSAGES[0].id
  );
  const [selectedSentenceIdx, setSelectedSentenceIdx] = useState(0);
  const [accent, setAccent] = useState<'US' | 'UK'>('US');
  const [speed, setSpeed] = useState<number>(0.85);
  const [showIpa, setShowIpa] = useState(true);

  const [customDraft, setCustomDraft] = useState('');
  const [drillTopic, setDrillTopic] = useState('');
  const [drillLevel, setDrillLevel] = useState<CefrLevel>('B1');
  const [isGeneratingDrill, setIsGeneratingDrill] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [manualSpokenInput, setManualSpokenInput] = useState('');
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<PronunciationAssessmentResult | null>(
    null
  );

  const recognizerRef = useRef<SpeechRecognizerController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Allow Writing Coach or other modules to push a sentence straight into Pronounce Lab
  useEffect(() => {
    if (!initialCustomText || !initialCustomText.trim()) return;
    const cleaned = initialCustomText.trim();
    const customPassage: ShadowingPassage = {
      id: 'custom-imported',
      title: 'Imported Writing Drill',
      level: 'B1',
      focusTag: 'Custom sentence from Writing / Roleplay',
      sentences: cleaned
        .split(/(?<=[.!?])\s+/)
        .filter(Boolean)
        .slice(0, 4)
        .map((s, idx) => ({
          id: `imp-${idx}`,
          text: s,
          ipaHint: s
            .split(/\s+/)
            .map((w) => lookupWordOffline(w).ipa.replace(/\//g, ''))
            .join(' '),
          viMeaning: 'Câu tự chọn được đưa từ Writing Coach hoặc danh sách My Sentences.',
          phoneticFocus: 'Đọc chậm 0.85x trước, bật rõ phụ âm cuối và từ khóa chính.',
        })),
    };
    if (customPassage.sentences.length === 0) return;
    setPassages((prev) => [
      customPassage,
      ...prev.filter((p) => p.id !== 'custom-imported'),
    ]);
    setSelectedPassageId('custom-imported');
    setSelectedSentenceIdx(0);
    setAssessment(null);
  }, [initialCustomText]);

  const stopWaveform = () => {
    if (waveRafRef.current !== null) {
      cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      recognizerRef.current?.abort();
      stopSpeaking();
      stopWaveform();
      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
    };
  }, [userAudioUrl]);

  const activePassage =
    passages.find((p) => p.id === selectedPassageId) ?? passages[0];
  const activeSentence =
    activePassage.sentences[selectedSentenceIdx] ?? activePassage.sentences[0];

  const phonemeTips = useMemo(
    () => getPhonemeArticulatoryTips(activeSentence?.text ?? ''),
    [activeSentence?.text]
  );

  const loadSingleSentenceDrill = (sentenceText: string, label = 'Saved Practice Sentence') => {
    const cleaned = sentenceText.trim();
    if (!cleaned) return;
    const customPassage: ShadowingPassage = {
      id: 'custom-saved-sentence',
      title: label,
      level: 'B1',
      focusTag: 'EchoTalk My Sentences drill',
      sentences: [
        {
          id: `saved-${Date.now()}`,
          text: cleaned,
          ipaHint: cleaned
            .split(/\s+/)
            .map((w) => lookupWordOffline(w).ipa.replace(/\//g, ''))
            .join(' '),
          viMeaning: 'Câu thực hành cá nhân đã lưu.',
          phoneticFocus: 'Chú ý bật phụ âm cuối và nhấn trọng âm tự nhiên.',
        },
      ],
    };
    setPassages((prev) => [
      customPassage,
      ...prev.filter((p) => p.id !== 'custom-saved-sentence'),
    ]);
    setSelectedPassageId('custom-saved-sentence');
    setSelectedSentenceIdx(0);
    setAssessment(null);
  };

  const evaluateTranscript = (
    spoken: string,
    alternatives: Array<{ transcript: string; confidence?: number }> = []
  ) => {
    if (!activeSentence || !spoken.trim()) return;
    const res = assessPronunciation(activeSentence.text, spoken, alternatives);
    setAssessment(res);
    setManualSpokenInput(spoken);
    onRecordAssessment(res);
  };

  const handleAddCustomSentence = () => {
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    const customPassage: ShadowingPassage = {
      id: 'custom-user-drill',
      title: 'My Custom Shadowing Text',
      level: drillLevel,
      focusTag: 'Mimora-style bring-your-own-text drill',
      sentences: trimmed
        .split(/(?<=[.!?])\s+/)
        .filter(Boolean)
        .slice(0, 5)
        .map((s, idx) => ({
          id: `cust-${idx}`,
          text: s,
          ipaHint: s
            .split(/\s+/)
            .map((w) => lookupWordOffline(w).ipa.replace(/\//g, ''))
            .join(' '),
          viMeaning: 'Văn bản tự nhập để luyện đọc đuổi và chấm âm từng từ.',
          phoneticFocus: 'Chú ý nhịp ngắt câu và phụ âm cuối /t, d, s, z/.',
        })),
    };
    setPassages((prev) => [
      customPassage,
      ...prev.filter((p) => p.id !== 'custom-user-drill'),
    ]);
    setSelectedPassageId('custom-user-drill');
    setSelectedSentenceIdx(0);
    setAssessment(null);
    setCustomDraft('');
  };

  const handleGenerateAiDrill = async () => {
    const topic = drillTopic.trim() || 'daily English conversation';
    setIsGeneratingDrill(true);
    try {
      const res = await fetch('/api/learning-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_drills', topic, level: drillLevel }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        drills?: {
          sentences?: Array<{
            text: string;
            ipaHint?: string;
            viMeaning?: string;
            phoneticFocus?: string;
          }>;
        };
      };
      const generated =
        res.ok && !data.fallback && data.drills?.sentences?.length
          ? data.drills.sentences
          : [
              {
                text: `I really appreciate your clear explanation about ${topic}.`,
                ipaHint: '/aɪ ˈrɪə.li əˈpriː.ʃi.eɪt jʊər klɪər ˌek.spləˈneɪ.ʃən/',
                viMeaning: `Tôi rất trân trọng lời giải thích rõ ràng của bạn về ${topic}.`,
                phoneticFocus: 'Nhấn trọng âm từ "appreciate" và "explanation".',
              },
              {
                text: `Could we practice ${topic} together at a slower pace first?`,
                ipaHint: '/kʊd wiː ˈpræk.tɪs təˈɡeð.ər æt ə ˈsləʊ.ər peɪs fɜːst/',
                viMeaning: `Chúng ta có thể luyện ${topic} cùng nhau ở tốc độ chậm trước không?`,
                phoneticFocus: 'Bật rõ âm cuối /t/ trong "first" và /s/ trong "practice".',
              },
            ];

      const aiPassage: ShadowingPassage = {
        id: `ai-drill-${Date.now()}`,
        title: `Topic Drill: ${topic}`,
        level: drillLevel,
        focusTag: 'Custom topic shadowing',
        sentences: generated.map((s, idx) => ({
          id: `aid-${idx}`,
          text: s.text,
          ipaHint: s.ipaHint ?? '',
          viMeaning: s.viMeaning ?? '',
          phoneticFocus: s.phoneticFocus ?? 'Giữ nhịp tự nhiên và phát âm rõ âm cuối.',
        })),
      };
      setPassages((prev) => [aiPassage, ...prev]);
      setSelectedPassageId(aiPassage.id);
      setSelectedSentenceIdx(0);
      setAssessment(null);
    } finally {
      setIsGeneratingDrill(false);
    }
  };

  const stopMicAndRecorder = () => {
    recognizerRef.current?.stop();
    stopWaveform();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setIsRecording(false);
  };

  const startWaveformVisualization = (stream: MediaStream) => {
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextCtor) return;
      const ctx = new AudioContextCtor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const draw = () => {
        const canvas = waveCanvasRef.current;
        if (!canvas) {
          waveRafRef.current = requestAnimationFrame(draw);
          return;
        }
        const g = canvas.getContext('2d');
        if (!g) return;
        analyser.getByteFrequencyData(dataArray);
        g.clearRect(0, 0, canvas.width, canvas.height);
        const barCount = 24;
        const step = Math.max(1, Math.floor(dataArray.length / barCount));
        const barW = Math.max(3, Math.floor(canvas.width / barCount) - 3);
        for (let i = 0; i < barCount; i++) {
          const v = dataArray[i * step] / 255;
          const h = Math.max(4, v * (canvas.height - 4));
          const x = i * (barW + 3);
          const y = (canvas.height - h) / 2;
          g.fillStyle = v > 0.45 ? '#EC4899' : '#9333EA';
          g.fillRect(x, y, barW, h);
        }
        waveRafRef.current = requestAnimationFrame(draw);
      };
      waveRafRef.current = requestAnimationFrame(draw);
    } catch {
      // Optional waveform gracefully degrades if Web Audio API is blocked
    }
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      stopMicAndRecorder();
      return;
    }
    stopSpeaking();
    setInterimText('');

    // Start optional MediaRecorder + Web Audio waveform visualizer for A/B self-replay
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        startWaveformVisualization(stream);
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (audioChunksRef.current.length > 0) {
            const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
            setUserAudioUrl(URL.createObjectURL(blob));
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      } catch {
        // Microphone blob capture optional; speech recognition still proceeds or falls back gracefully
      }
    }

    const recognizer = createSpeechRecognizer({
      lang: accent === 'UK' ? 'en-GB' : 'en-US',
      maxAlternatives: 5,
      continuous: false,
      onInterimTranscript: (interim, finalSoFar) => {
        setInterimText([finalSoFar, interim].filter(Boolean).join(' '));
      },
      onFinalResult: ({ transcript, alternatives }) => {
        setInterimText('');
        stopMicAndRecorder();
        evaluateTranscript(transcript, alternatives);
      },
      onError: () => {
        setInterimText('');
        stopMicAndRecorder();
      },
      onEnd: () => {
        stopWaveform();
        setIsRecording(false);
      },
    });
    recognizerRef.current = recognizer;
    if (recognizer.start()) {
      setIsRecording(true);
    }
  };

  const handlePlayUserAudio = () => {
    if (!userAudioUrl) return;
    const audio = new Audio(userAudioUrl);
    void audio.play();
  };

  const topWeakWords = Object.values(weakWords)
    .sort((a, b) => a.lastScore - b.lastScore || b.attempts - a.attempts)
    .slice(0, 8);

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
      {/* Left Column: Passage Selector & Bring-Your-Own-Text Generator */}
      <aside className="lg:col-span-4 min-h-0 flex flex-col rounded-3xl border border-purple-500/30 bg-charcoal-900 text-charcoal-50 overflow-hidden shadow-xl">
        <div className="px-4 py-3 border-b border-charcoal-700 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Shadowing & Phonetics Lab</h2>
            <p className="text-[11px] text-charcoal-400">
              Echoic speed control · OpenPronounce 4-pillar score · Mimora custom text
            </p>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 space-y-4">
          {/* Passage List */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
              Practice Passages
            </p>
            {passages.map((p) => {
              const active = p.id === activePassage.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPassageId(p.id);
                    setSelectedSentenceIdx(0);
                    setAssessment(null);
                  }}
                  className={`w-full text-left rounded-2xl border px-3.5 py-2.5 transition-colors ${
                    active
                      ? 'border-pink-400/70 bg-purple-950/60 text-white'
                      : 'border-charcoal-700 bg-charcoal-800/70 text-charcoal-200 hover:border-purple-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{p.title}</span>
                    <span className="text-[11px] font-semibold text-pink-300 shrink-0">
                      {p.level}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-charcoal-400 truncate">
                    {p.focusTag}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Mimora Custom Text Drill */}
          <div className="rounded-2xl border border-charcoal-700 bg-charcoal-950/60 p-3 space-y-2.5">
            <p className="text-xs font-semibold text-white">
              Custom Text Drill
            </p>
            <textarea
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              rows={2}
              placeholder="Paste any English sentence to practice shadowing..."
              className="w-full rounded-xl border border-charcoal-700 bg-charcoal-900 px-3 py-2 text-xs text-white placeholder:text-charcoal-500 focus:border-purple-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustomSentence}
              disabled={!customDraft.trim()}
              className="w-full h-8 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-40 transition-colors"
            >
              Load Custom Text
            </button>

            <div className="pt-2 border-t border-charcoal-800 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={drillTopic}
                  onChange={(e) => setDrillTopic(e.target.value)}
                  placeholder="Topic (e.g. job interview)"
                  className="flex-1 min-w-0 h-8 rounded-xl border border-charcoal-700 bg-charcoal-900 px-2.5 text-xs text-white placeholder:text-charcoal-500 focus:border-purple-400 focus:outline-none"
                />
                <select
                  value={drillLevel}
                  onChange={(e) => setDrillLevel(e.target.value as CefrLevel)}
                  aria-label="Target CEFR level"
                  className="h-8 rounded-xl border border-charcoal-700 bg-charcoal-900 px-2 text-xs text-white"
                >
                  <option value="A2">A2</option>
                  <option value="B1">B1</option>
                  <option value="B2">B2</option>
                  <option value="C1">C1</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateAiDrill()}
                disabled={isGeneratingDrill}
                className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-xl border border-pink-400/40 bg-charcoal-800 text-xs font-semibold text-pink-200 hover:bg-pink-600 hover:text-white transition-colors disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isGeneratingDrill ? 'Generating…' : 'Generate Topic Drill'}</span>
              </button>
            </div>
          </div>

          {/* Aggregated Weak Words across sessions (Echoic pattern) */}
          {topWeakWords.length > 0 && (
            <div className="rounded-2xl border border-charcoal-700 bg-charcoal-800/50 p-3 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-300">
                Recurring Weak Words
              </p>
              <div className="space-y-1.5">
                {topWeakWords.map((item) => {
                  const isSaved = savedWords.has(item.word.toLowerCase());
                  return (
                    <div
                      key={item.word}
                      className="flex items-center justify-between gap-2 text-xs rounded-xl bg-charcoal-900/90 px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-white">{item.word}</span>
                        <span className="ml-2 ipa text-[11px] text-charcoal-400">
                          {item.ipa}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-pink-300 tabular-nums">
                          {item.lastScore}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakPracticePhrase(item.word, { accent, speed: 0.85 })
                          }
                          title={`Hear ${item.word}`}
                          className="rounded-lg p-1 text-purple-300 hover:bg-charcoal-800 hover:text-white"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        {!isSaved && (
                          <button
                            type="button"
                            onClick={() => onSaveWordToDeck(lookupWordOffline(item.word))}
                            title={`Save ${item.word} to SM-2 deck`}
                            className="rounded-lg p-1 text-pink-300 hover:bg-charcoal-800 hover:text-white"
                          >
                            <BookmarkPlus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EchoTalk-style My Sentences Personal List */}
          {mySentences.length > 0 && (
            <div className="rounded-2xl border border-charcoal-700 bg-charcoal-900/80 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                  My Sentences
                </p>
                <span className="text-[11px] text-charcoal-400 tabular-nums">
                  {mySentences.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {mySentences.slice(0, 6).map((sentence) => (
                  <div
                    key={sentence}
                    className="flex items-center justify-between gap-2 rounded-xl bg-charcoal-800/80 px-2.5 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => loadSingleSentenceDrill(sentence, 'My Saved Sentence')}
                      className="min-w-0 flex-1 text-left text-charcoal-100 hover:text-pink-200 truncate"
                    >
                      {sentence}
                    </button>
                    {onDeleteMySentence && (
                      <button
                        type="button"
                        onClick={() => onDeleteMySentence(sentence)}
                        title="Remove saved sentence"
                        className="rounded-lg p-1 text-charcoal-400 hover:bg-charcoal-700 hover:text-pink-300 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EchoTalk Practice History */}
          {practiceHistory.length > 0 && (
            <div className="rounded-2xl border border-charcoal-700 bg-charcoal-950/60 p-3 space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-charcoal-300">
                <History className="h-3.5 w-3.5 text-purple-400" />
                <span>Recent Practice Log</span>
              </p>
              <div className="space-y-1.5">
                {practiceHistory.slice(0, 4).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => loadSingleSentenceDrill(entry.sentence, 'History Replay')}
                    className="w-full flex items-center justify-between gap-2 rounded-xl bg-charcoal-900/90 px-2.5 py-1.5 text-left text-xs hover:bg-charcoal-800"
                  >
                    <span className="truncate text-charcoal-200">{entry.sentence}</span>
                    <span className="text-[11px] font-bold text-purple-300 tabular-nums shrink-0">
                      {entry.overallScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Right Stage: Active Shadowing Sentence + Rubric + Word Alignment */}
      <section className="lg:col-span-8 min-h-0 flex flex-col rounded-3xl border border-purple-300/40 bg-charcoal-50 overflow-hidden shadow-xl">
        {/* Top Controls Bar */}
        <div className="px-4 py-2.5 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-charcoal-700">
            <span className="font-semibold text-charcoal-900">{activePassage.title}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Sentence {selectedSentenceIdx + 1}/{activePassage.sentences.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Accent Toggle */}
            <div className="inline-flex rounded-xl border border-charcoal-200 bg-charcoal-100 p-0.5 text-[11px] font-semibold">
              {(['US', 'UK'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAccent(a)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    accent === a
                      ? 'bg-purple-600 text-white'
                      : 'text-charcoal-700 hover:text-charcoal-950'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            {/* Speed Selector */}
            <div className="inline-flex rounded-xl border border-charcoal-200 bg-charcoal-100 p-0.5 text-[11px] font-semibold">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`px-2 py-1 rounded-lg tabular-nums transition-colors ${
                    speed === sp
                      ? 'bg-charcoal-900 text-white'
                      : 'text-charcoal-700 hover:text-charcoal-950'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowIpa((v) => !v)}
              className={`h-7 px-2.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                showIpa
                  ? 'border-purple-300 bg-purple-50 text-purple-800'
                  : 'border-charcoal-200 bg-white text-charcoal-600'
              }`}
            >
              IPA
            </button>
          </div>
        </div>

        {/* Main Scrollable Stage */}
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-5 space-y-4">
          {/* Sentence Stepper Tabs */}
          <div className="flex flex-wrap gap-2">
            {activePassage.sentences.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedSentenceIdx(idx);
                  setAssessment(null);
                  setManualSpokenInput('');
                }}
                className={`px-3 py-1 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                  idx === selectedSentenceIdx
                    ? 'bg-purple-600 text-white'
                    : 'bg-white border border-charcoal-200 text-charcoal-700 hover:border-purple-300'
                }`}
              >
                Sentence {idx + 1}
              </button>
            ))}
          </div>

          {/* Prompt Card */}
          <div className="rounded-2xl border border-purple-200 bg-white p-5 shadow-sm space-y-3">
            <p className="text-lg sm:text-xl font-semibold text-charcoal-950 leading-relaxed">
              {activeSentence.text}
            </p>
            {showIpa && activeSentence.ipaHint && (
              <p className="ipa text-xs sm:text-sm text-purple-700">
                {activeSentence.ipaHint}
              </p>
            )}
            <p className="text-xs text-charcoal-600">{activeSentence.viMeaning}</p>
            <div className="rounded-xl bg-purple-50 border border-purple-200/80 px-3 py-2 text-xs text-purple-900">
              <span className="font-semibold">Mẹo phát âm:</span>{' '}
              {activeSentence.phoneticFocus}
            </div>

            {/* PronunciationCoach Mouth & Tongue Tips */}
            {phonemeTips.length > 0 && (
              <div className="rounded-xl border border-charcoal-200 bg-charcoal-50 px-3 py-2.5 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-700">
                  Khẩu hình &amp; mẹo đặt lưỡi (PronunciationCoach)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {phonemeTips.map((tip) => (
                    <div
                      key={tip.symbol}
                      className="rounded-lg bg-white border border-charcoal-200 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-bold text-purple-800 ipa">{tip.symbol}</span>{' '}
                      <span className="text-charcoal-500">({tip.exampleWord}):</span>{' '}
                      <span className="text-charcoal-700">{tip.mouthTipVi}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Controls: Reference Audio, Mic Record, A/B Replay, Save Sentence */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(activeSentence.text, {
                    accent,
                    speed,
                    messageId: activeSentence.id,
                  })
                }
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-charcoal-900 px-4 text-xs font-semibold text-white hover:bg-purple-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-4 w-4" />
                <span>Hear Reference ({accent} · {speed}x)</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleRecording()}
                className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isRecording
                    ? 'bg-pink-600 text-white hover:bg-pink-700'
                    : 'bg-purple-600 text-white hover:bg-purple-700'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop &amp; Score</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>Record My Voice</span>
                  </>
                )}
              </button>

              {userAudioUrl && (
                <button
                  type="button"
                  onClick={handlePlayUserAudio}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 text-xs font-semibold text-pink-800 hover:bg-pink-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Replay My Voice (A/B)</span>
                </button>
              )}

              {onSaveMySentence && (
                <button
                  type="button"
                  onClick={() => onSaveMySentence(activeSentence.text)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-charcoal-200 bg-white px-3.5 text-xs font-semibold text-charcoal-800 hover:border-purple-400 hover:text-purple-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {mySentences.some(
                    (s) => s.toLowerCase() === activeSentence.text.trim().toLowerCase()
                  ) ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5 text-purple-600" />
                      <span>Saved to My Sentences</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5 text-pink-600" />
                      <span>Save Sentence</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {isRecording && (
              <div className="rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-pink-800">
                  Listening… {interimText || 'Speak the sentence clearly now.'}
                </p>
                <canvas
                  ref={waveCanvasRef}
                  width={180}
                  height={28}
                  className="rounded-lg bg-white/80 px-1"
                  aria-label="Live microphone level waveform"
                />
              </div>
            )}
          </div>

          {/* Fallback / Quick Evaluation Strip (for keyboard/no-mic practice or diagnostic demo) */}
          <div className="rounded-2xl border border-charcoal-200 bg-white p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-charcoal-800">
                Instant Transcript Check (No-mic practice or quick diagnostic)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const tokens = activeSentence.text.split(/\s+/);
                    const simulatedDrop = tokens
                      .map((w, idx) =>
                        idx === tokens.length - 1
                          ? ''
                          : w.replace(/ed([,.!?]*)$/i, '$1')
                      )
                      .filter(Boolean)
                      .join(' ');
                    evaluateTranscript(simulatedDrop);
                  }}
                  className="rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-800 hover:bg-pink-100 transition-colors"
                >
                  Simulate Ending-Sound Drop
                </button>
                <button
                  type="button"
                  onClick={() => evaluateTranscript(activeSentence.text)}
                  className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-800 hover:bg-purple-100 transition-colors"
                >
                  Simulate Clean Reading
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                evaluateTranscript(manualSpokenInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualSpokenInput}
                onChange={(e) => setManualSpokenInput(e.target.value)}
                placeholder="Or type what you pronounced / ASR heard to inspect phoneme & word alignment..."
                className="flex-1 min-w-0 h-9 rounded-xl border border-charcoal-200 bg-charcoal-50 px-3 text-xs text-charcoal-900 placeholder:text-charcoal-400 focus:border-purple-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!manualSpokenInput.trim()}
                className="h-9 px-4 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors shrink-0"
              >
                Score
              </button>
            </form>
          </div>

          {/* 4-Pillar Assessment Scorecard + Word Breakdown */}
          {assessment && (
            <div className="rounded-2xl border border-purple-300 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-bold text-charcoal-950">
                      4-Pillar Pronunciation Scorecard
                    </h3>
                    <span
                      className={`text-[11px] font-bold ${
                        assessment.overallScore >= 85
                          ? 'text-purple-700'
                          : assessment.overallScore >= 65
                            ? 'text-amber-700'
                            : 'text-pink-700'
                      }`}
                    >
                      {assessment.overallScore >= 85
                        ? 'Clear · Tự nhiên'
                        : assessment.overallScore >= 65
                          ? 'Almost · Gần chuẩn'
                          : 'Work on this · Cần luyện thêm'}
                    </span>
                  </div>
                  <p className="text-xs text-charcoal-600 mt-0.5">
                    {assessment.vietnameseCoachSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssessment(null)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-charcoal-500 hover:text-charcoal-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              {/* 4 Horizontal Bars */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Overall', value: assessment.overallScore, accentBar: 'bg-purple-600' },
                  { label: 'Accuracy', value: assessment.accuracyScore, accentBar: 'bg-pink-500' },
                  { label: 'Fluency', value: assessment.fluencyScore, accentBar: 'bg-purple-500' },
                  { label: 'Completeness', value: assessment.completenessScore, accentBar: 'bg-charcoal-800' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-charcoal-200 bg-charcoal-50 p-3 space-y-1.5"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] font-semibold text-charcoal-600">
                        {metric.label}
                      </span>
                      <span className="text-base font-bold text-charcoal-950 tabular-nums">
                        {metric.value}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-charcoal-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${metric.accentBar}`}
                        style={{ width: `${metric.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Word-by-word Diff Grid */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-charcoal-700">
                  Word-by-Word Alignment (click any word to hear model pronunciation)
                </p>
                <div className="flex flex-wrap gap-2">
                  {assessment.words.map((w, idx) => {
                    const cardStyle =
                      w.status === 'correct'
                        ? 'border-purple-200 bg-purple-50 text-purple-950'
                        : w.status === 'close'
                          ? 'border-amber-300 bg-amber-50 text-amber-950'
                          : 'border-pink-300 bg-pink-50 text-pink-950';
                    return (
                      <button
                        key={`${w.expected}-${idx}`}
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(w.expected, { accent, speed: 0.85 })
                        }
                        className={`rounded-xl border px-3 py-1.5 text-left transition-colors hover:brightness-95 ${cardStyle}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold">{w.expected}</span>
                          <span className="text-[11px] tabular-nums opacity-75">
                            {w.score}%
                          </span>
                        </div>
                        <div className="ipa text-[10px] opacity-80">{w.ipa}</div>
                        {w.status !== 'correct' && (
                          <div className="text-[10px] font-medium mt-0.5">
                            {w.heard ? `Heard: "${w.heard}"` : 'Omitted'}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Phonetic Tips for Weak Words */}
              {assessment.words.some((w) => w.tip) ? (
                <div className="rounded-xl border border-pink-200 bg-pink-50/70 p-3 space-y-1">
                  <p className="text-xs font-semibold text-pink-900">
                    Mẹo sửa âm cho người Việt
                  </p>
                  {assessment.words
                    .filter((w) => w.tip)
                    .slice(0, 4)
                    .map((w, i) => (
                      <p key={`${w.expected}-tip-${i}`} className="text-xs text-pink-900">
                        • {w.tip}
                      </p>
                    ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-medium text-purple-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Không phát hiện từ bị nuốt âm hoặc lệch rõ rệt!</span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
