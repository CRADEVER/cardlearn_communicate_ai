'use client';

import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  DICTIONARY_ENTRIES,
  SHADOWING_PASSAGES,
  type DictionaryEntry,
} from '@/src/data/learningContent';
import {
  assessPronunciation,
  type PronunciationAssessmentResult,
  type Sm2Card,
  type Sm2Rating,
} from '@/src/services/learningEngine';
import {
  createSpeechRecognizer,
  speakPracticePhrase,
  type SpeechRecognizerController,
} from '@/src/services/speechService';

interface VocabularyShadowingViewProps {
  cards: Sm2Card[];
  dueCards: Sm2Card[];
  onReviewCard: (cardId: string, rating: Sm2Rating) => void;
  onSaveWordToDeck: (entry: DictionaryEntry) => void;
  onRecordShadowing: (result: PronunciationAssessmentResult) => void;
}

const SHADOW_SPEEDS = [0.8, 1.0] as const;

export default function VocabularyShadowingView({
  cards,
  dueCards,
  onReviewCard,
  onRecordShadowing,
}: VocabularyShadowingViewProps) {
  const [subMode, setSubMode] = useState<'flashcards' | 'shadowing'>('flashcards');

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Shadowing state
  const [selectedPassageId, setSelectedPassageId] = useState(
    SHADOWING_PASSAGES[0].id
  );
  const [shadowSpeed, setShadowSpeed] = useState<number>(1.0);
  const [isListening, setIsListening] = useState(false);
  const [liveSpeech, setLiveSpeech] = useState('');
  const [shadowResult, setShadowResult] =
    useState<PronunciationAssessmentResult | null>(null);
  const recognizerRef = useRef<SpeechRecognizerController | null>(null);

  const activeDeck = dueCards.length > 0 ? dueCards : cards;
  const currentCard = activeDeck[cardIndex % Math.max(1, activeDeck.length)];

  const activePassage = useMemo(
    () =>
      SHADOWING_PASSAGES.find((p) => p.id === selectedPassageId) ??
      SHADOWING_PASSAGES[0],
    [selectedPassageId]
  );
  const activeSentence = activePassage.sentences[0] ?? {
    id: 'default',
    text: activePassage.title,
    ipaHint: '',
    viMeaning: activePassage.focusTag,
    phoneticFocus: '',
  };

  const handleRateCard = (rating: Sm2Rating) => {
    if (!currentCard) return;
    onReviewCard(currentCard.id, rating);
    setIsFlipped(false);
    setCardIndex((prev) => prev + 1);
  };

  const handleToggleShadowMic = () => {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }

    setLiveSpeech('');
    setShadowResult(null);

    const recognizer = createSpeechRecognizer({
      lang: 'en-US',
      maxAlternatives: 3,
      onInterimTranscript: (interim, finalSoFar) => {
        setLiveSpeech([finalSoFar, interim].filter(Boolean).join(' ').trim());
      },
      onFinalResult: ({ transcript, alternatives }) => {
        setIsListening(false);
        setLiveSpeech(transcript);
        const assessed = assessPronunciation(
          activeSentence.text,
          transcript,
          alternatives
        );
        setShadowResult(assessed);
        onRecordShadowing(assessed);
      },
      onError: () => {
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    recognizerRef.current = recognizer;
    if (recognizer.start()) {
      setIsListening(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Thanh chuyển đổi giữa Thẻ Từ Vựng & Shadowing Từ Vựng */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Từ vựng &amp; Shadowing
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Học từ mới theo ngữ cảnh và luyện đọc nhại lại để nhớ lâu.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubMode('flashcards')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              subMode === 'flashcards'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-4 w-4" />
            Thẻ từ vựng ({dueCards.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('shadowing')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              subMode === 'shadowing'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            Shadowing từ vựng
          </button>
        </div>
      </div>

      {subMode === 'flashcards' ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {currentCard ? (
            <>
              <div className="flex items-center justify-between text-sm font-semibold text-slate-500">
                <span>
                  {dueCards.length > 0
                    ? `Cần ôn hôm nay: ${dueCards.length} thẻ`
                    : `Đang xem lại kho từ (${cards.length} thẻ)`}
                </span>
                <span>
                  Thẻ {(cardIndex % activeDeck.length) + 1} / {activeDeck.length}
                </span>
              </div>

              {/* Thẻ lật lớn, nền trắng, chữ to */}
              <div
                onClick={() => setIsFlipped((prev) => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }}
                className="cursor-pointer rounded-3xl border-2 border-slate-200 bg-white p-8 text-center shadow-md hover:border-indigo-300 transition-all space-y-4"
              >
                <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  {isFlipped ? 'Nghĩa tiếng Việt & Ví dụ' : 'Bấm vào thẻ để xem nghĩa'}
                </span>

                <h3 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {currentCard.word}
                </h3>

                {currentCard.ipa && (
                  <p className="text-base font-medium text-slate-500">
                    {currentCard.ipa}
                  </p>
                )}

                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakPracticePhrase(currentCard.word, { speed: 0.95 });
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 active:translate-y-0.5 transition-all"
                  >
                    <Volume2 className="h-4 w-4" />
                    Nghe phát âm
                  </button>
                </div>

                {isFlipped && (
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-left">
                    <p className="text-lg font-bold text-emerald-700">
                      {currentCard.meaningVi}
                    </p>
                    <p className="text-sm text-slate-600 italic">
                      Ví dụ: &ldquo;{currentCard.exampleEn}&rdquo;
                    </p>
                  </div>
                )}
              </div>

              {/* 4 nút đánh giá trí nhớ nổi khối */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => handleRateCard(1)}
                  className="rounded-2xl border border-rose-200 border-b-4 bg-rose-50 py-3 px-4 text-sm font-bold text-rose-700 hover:-translate-y-0.5 hover:bg-rose-100 active:translate-y-0 transition-all"
                >
                  Chưa nhớ
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(2)}
                  className="rounded-2xl border border-amber-200 border-b-4 bg-amber-50 py-3 px-4 text-sm font-bold text-amber-800 hover:-translate-y-0.5 hover:bg-amber-100 active:translate-y-0 transition-all"
                >
                  Hơi khó
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(3)}
                  className="rounded-2xl border border-indigo-200 border-b-4 bg-indigo-50 py-3 px-4 text-sm font-bold text-indigo-700 hover:-translate-y-0.5 hover:bg-indigo-100 active:translate-y-0 transition-all"
                >
                  Đã nhớ
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(4)}
                  className="rounded-2xl border border-emerald-200 border-b-4 bg-emerald-50 py-3 px-4 text-sm font-bold text-emerald-700 hover:-translate-y-0.5 hover:bg-emerald-100 active:translate-y-0 transition-all"
                >
                  Rất dễ
                </button>
              </div>
            </>
          ) : (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-base text-slate-600">
              Bạn đã hoàn thành tất cả thẻ từ vựng hôm nay!
            </div>
          )}

          {/* Từ vựng nhanh theo chủ đề */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h4 className="text-base font-bold text-slate-900">
              Từ vựng giao tiếp hay dùng
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DICTIONARY_ENTRIES.slice(0, 4).map((entry) => (
                <div
                  key={entry.word}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {entry.word}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {entry.meaningVi}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPracticePhrase(entry.word, { speed: 0.95 })}
                    title="Nghe từ này"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 hover:bg-indigo-50 transition-colors"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Chế độ Shadowing Từ vựng: Nghe mẫu -> Đọc nhại lại -> Chấm độ khớp */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Chọn câu mẫu theo chủ đề
            </h3>
            {SHADOWING_PASSAGES.map((passage) => {
              const active = passage.id === activePassage.id;
              return (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => {
                    setSelectedPassageId(passage.id);
                    setShadowResult(null);
                    setLiveSpeech('');
                  }}
                  className={`w-full text-left rounded-2xl border p-4 transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {passage.title}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-100">
                      {passage.level}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {passage.focusTag}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-bold text-purple-700">
                Bước 1: Nghe mẫu · Bước 2: Đọc nhại lại
              </span>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
                {SHADOW_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setShadowSpeed(spd)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      shadowSpeed === spd
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2">
              <p className="text-xl font-bold text-slate-900 leading-relaxed">
                {activeSentence.text}
              </p>
              <p className="text-sm text-slate-600">
                Nghĩa gợi ý: {activeSentence.viMeaning}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => speakPracticePhrase(activeSentence.text, { speed: shadowSpeed })}
                className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 border-b-4 bg-indigo-50 px-5 py-3 text-sm font-bold text-indigo-700 hover:-translate-y-0.5 hover:bg-indigo-100 active:translate-y-0 transition-all"
              >
                <Volume2 className="h-5 w-5" />
                Nghe câu mẫu
              </button>

              <button
                type="button"
                onClick={handleToggleShadowMic}
                className={`inline-flex items-center gap-2 rounded-2xl border-b-4 px-6 py-3 text-sm font-bold text-white shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all ${
                  isListening
                    ? 'bg-rose-600 border-rose-800 animate-pulse'
                    : 'bg-indigo-600 border-indigo-800 hover:bg-indigo-700'
                }`}
              >
                {isListening ? (
                  <>
                    <Square className="h-4 w-4 fill-current" />
                    Dừng ghi âm
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" />
                    Đọc nhại lại ngay
                  </>
                )}
              </button>

              {shadowResult && (
                <button
                  type="button"
                  onClick={() => {
                    setShadowResult(null);
                    setLiveSpeech('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Thử lại
                </button>
              )}
            </div>

            {liveSpeech && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <span className="font-bold text-slate-900">Bạn vừa đọc: </span>
                {liveSpeech}
              </div>
            )}

            {shadowResult && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-extrabold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Độ khớp từ vựng: {shadowResult.overallScore}%
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    +15 điểm
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {shadowResult.words.map((w, i) => (
                    <span
                      key={`${w.expected}-${i}`}
                      className={`rounded-xl px-3 py-1.5 text-sm font-bold border ${
                        w.status === 'correct'
                          ? 'bg-white border-emerald-300 text-emerald-800'
                          : w.status === 'close'
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-rose-50 border-rose-300 text-rose-700 line-through'
                      }`}
                    >
                      {w.expected}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
