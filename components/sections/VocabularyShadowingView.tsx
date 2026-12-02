'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Layers,
  Mic,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { DictionaryEntry } from '@/src/data/learningContent';
import {
  ALL_VOCAB_PACKS,
  FULL_OXFORD_PACK,
  FULL_OXFORD_PDF_WORDS,
  type OxfordVocabEntry,
  type VocabTopicPack,
} from '@/src/data/vocabulary';
import {
  filterOxfordVocab,
  paginateOxfordVocab,
  VOCAB_LETTERS,
  VOCAB_POS_FILTERS,
  type VocabPosFilter,
} from '@/src/utils/vocabHelpers';
import { useHorizontalSwipe } from '@/hooks/useHorizontalSwipe';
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

type VocabStep = 'packs' | 'wordlist' | 'shadowing' | 'mydeck';

const PAGE_SIZE = 30;

export default function VocabularyShadowingView({
  cards,
  dueCards,
  onReviewCard,
  onSaveWordToDeck,
  onRecordShadowing,
}: VocabularyShadowingViewProps) {
  const [step, setStep] = useState<VocabStep>('packs');
  const [selectedPack, setSelectedPack] = useState<VocabTopicPack>(FULL_OXFORD_PACK);
  const [wordIndex, setWordIndex] = useState(0);
  const [speed, setSpeed] = useState<0.8 | 1.0>(0.8);
  const [practiceSentenceMode, setPracticeSentenceMode] = useState(false);

  // Bộ lọc & phân trang danh sách từ (hỗ trợ tìm kiếm mượt 3.396 từ)
  const [searchQuery, setSearchQuery] = useState('');
  const [letterFilter, setLetterFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<VocabPosFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Shadowing recording state
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assessment, setAssessment] =
    useState<PronunciationAssessmentResult | null>(null);
  const recognizerRef = useRef<SpeechRecognizerController | null>(null);

  // Saved SM-2 deck review state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const savedWordSet = useMemo(
    () => new Set(cards.map((c) => c.word.toLowerCase())),
    [cards]
  );

  const filteredPackWords = useMemo(
    () =>
      filterOxfordVocab(selectedPack.words, {
        query: searchQuery,
        letter: letterFilter,
        pos: posFilter,
      }),
    [letterFilter, posFilter, searchQuery, selectedPack.words]
  );

  const paginated = useMemo(
    () => paginateOxfordVocab(filteredPackWords, currentPage, PAGE_SIZE),
    [currentPage, filteredPackWords]
  );

  const activeWordList = filteredPackWords.length > 0 ? filteredPackWords : selectedPack.words;
  const currentWord: OxfordVocabEntry | undefined =
    activeWordList[wordIndex % Math.max(activeWordList.length, 1)] ?? activeWordList[0];

  const activeQueue = dueCards.length > 0 ? dueCards : cards;
  const activeCard = activeQueue[cardIdx % Math.max(activeQueue.length, 1)];

  const handleSaveOxfordWord = (w: OxfordVocabEntry) => {
    onSaveWordToDeck({
      id: `oxford-${w.word.toLowerCase()}`,
      word: w.word,
      ipa: w.ipa,
      pos: w.pos,
      level: w.level,
      meaningVi: w.meaningVi,
      exampleEn: w.exampleEn,
      exampleVi: w.exampleVi,
      collocations: [],
    });
  };

  const hasExample = Boolean(currentWord?.exampleEn?.trim());
  const targetPhrase = currentWord
    ? practiceSentenceMode && hasExample
      ? currentWord.exampleEn
      : currentWord.word
    : '';

  const startShadowingMic = () => {
    if (!targetPhrase) return;
    setTranscript('');
    setAssessment(null);

    const controller = createSpeechRecognizer({
      lang: 'en-US',
      onInterimTranscript: (interimText, finalTextSoFar) => {
        setTranscript((finalTextSoFar || interimText).trim());
      },
      onFinalResult: (payload) => {
        const text = payload.transcript;
        setTranscript(text);
        if (text.trim()) {
          const result = assessPronunciation(targetPhrase, text);
          setAssessment(result);
          onRecordShadowing(result);
          setIsRecording(false);
        }
      },
      onError: () => {
        setIsRecording(false);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });

    if (!controller) return;
    recognizerRef.current = controller;
    setIsRecording(true);
    controller.start();
  };

  const stopShadowingMic = () => {
    recognizerRef.current?.stop();
    setIsRecording(false);
    if (transcript.trim() && targetPhrase) {
      const result = assessPronunciation(targetPhrase, transcript);
      setAssessment(result);
      onRecordShadowing(result);
    }
  };

  const goToWord = (nextIdx: number) => {
    const total = Math.max(1, activeWordList.length);
    const bounded = ((nextIdx % total) + total) % total;
    setWordIndex(bounded);
    setTranscript('');
    setAssessment(null);
    setIsRecording(false);
  };

  const goToDeckCard = (nextIdx: number) => {
    const total = Math.max(1, activeQueue.length);
    setCardIdx(((nextIdx % total) + total) % total);
    setFlipped(false);
  };

  // Vuốt trái/phải mượt trên điện thoại cho thẻ Shadowing & Thẻ SM-2
  const shadowingSwipe = useHorizontalSwipe({
    onNext: () => goToWord(wordIndex + 1),
    onPrev: () => goToWord(wordIndex - 1),
  });

  const deckSwipe = useHorizontalSwipe({
    onNext: () => goToDeckCard(cardIdx + 1),
    onPrev: () => goToDeckCard(cardIdx - 1),
  });

  const openPackWordList = (pack: VocabTopicPack) => {
    setSelectedPack(pack);
    setSearchQuery('');
    setLetterFilter('ALL');
    setPosFilter('all');
    setCurrentPage(1);
    setWordIndex(0);
    setStep('wordlist');
  };

  // BƯỚC 3: Trang học Shadowing từ vựng chuyên biệt (hỗ trợ vuốt trái/phải chuyển từ)
  if (step === 'shadowing' && currentWord) {
    const isSaved = savedWordSet.has(currentWord.word.toLowerCase());

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsRecording(false);
              recognizerRef.current?.stop();
              setStep('wordlist');
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách từ
          </button>

          <span className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 tabular-nums">
            {wordIndex + 1} / {activeWordList.length}
          </span>
        </div>

        <div
          {...shadowingSwipe.swipeHandlers}
          style={{
            transform: shadowingSwipe.dragOffsetX
              ? `translateX(${shadowingSwipe.dragOffsetX}px)`
              : undefined,
          }}
          className="touch-pan-y select-none transition-transform duration-150 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm"
        >
          {/* Chế độ Đọc từ / Đọc câu ví dụ + Tốc độ */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setPracticeSentenceMode(false);
                  setTranscript('');
                  setAssessment(null);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  !practiceSentenceMode || !hasExample
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Đọc từ
              </button>
              {hasExample && (
                <button
                  type="button"
                  onClick={() => {
                    setPracticeSentenceMode(true);
                    setTranscript('');
                    setAssessment(null);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    practiceSentenceMode
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Đọc câu ví dụ
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {([0.8, 1.0] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                    speed === s
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {s === 0.8 ? '0.8x Chậm' : '1.0x Chuẩn'}
                </button>
              ))}
            </div>
          </div>

          {/* Nội dung từ vựng trung tâm */}
          <div className="space-y-2.5 text-center">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {currentWord.no && (
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500 tabular-nums">
                  #{currentWord.no}
                </span>
              )}
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                {currentWord.level}
              </span>
              {currentWord.pos && (
                <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                  {currentWord.pos}
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {currentWord.word}
            </h2>
            {currentWord.ipa && (
              <p className="ipa text-sm sm:text-base font-semibold text-slate-500">
                {currentWord.ipa}
              </p>
            )}
            <p className="text-base sm:text-lg font-extrabold text-emerald-700">
              {currentWord.meaningVi}
            </p>

            {hasExample && (
              <div className="mx-auto mt-3 max-w-xl rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-left">
                <p className="text-sm font-bold text-slate-800">
                  {currentWord.exampleEn}
                </p>
                {currentWord.exampleVi && (
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {currentWord.exampleVi}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Nút Nghe mẫu & Nút Shadowing */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speakPracticePhrase(targetPhrase, { accent: 'US', speed })
              }
              className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100"
            >
              <Volume2 className="h-4 w-4" />
              Nghe mẫu
            </button>

            {!isRecording ? (
              <button
                type="button"
                onClick={startShadowingMic}
                className="inline-flex items-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Mic className="h-4 w-4" />
                Đọc nhại
              </button>
            ) : (
              <button
                type="button"
                onClick={stopShadowingMic}
                className="inline-flex items-center gap-2 rounded-2xl border-b-[3px] border-rose-800 bg-rose-600 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Square className="h-4 w-4" />
                Dừng
              </button>
            )}

            <button
              type="button"
              disabled={isSaved}
              onClick={() => handleSaveOxfordWord(currentWord)}
              className={`inline-flex items-center gap-1.5 rounded-2xl border border-b-[3px] px-4 py-2.5 text-xs sm:text-sm font-extrabold transition ${
                isSaved
                  ? 'border-emerald-200 bg-emerald-100 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" />
                  Đã lưu
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4" />
                  Lưu từ
                </>
              )}
            </button>
          </div>

          {/* Kết quả nhận diện & chấm điểm phát âm */}
          {(transcript || assessment) && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              {transcript && (
                <p className="text-xs sm:text-sm font-bold text-slate-700">
                  Bạn đã đọc:{' '}
                  <span className="text-indigo-700">&ldquo;{transcript}&rdquo;</span>
                </p>
              )}
              {assessment && (
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                      Điểm phát âm
                    </span>
                    <span
                      className={`rounded-xl px-2.5 py-0.5 text-sm font-extrabold ${
                        assessment.overallScore >= 75
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {assessment.overallScore}/100
                    </span>
                  </div>
                  {assessment.vietnameseCoachSummary && (
                    <p className="text-xs font-semibold text-slate-700">
                      {assessment.vietnameseCoachSummary}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Điều hướng từ trước / tiếp theo */}
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => goToWord(wordIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Từ trước
            </button>

            <span className="text-[11px] font-semibold text-slate-400 hidden sm:inline">
              Lướt trái / phải để chuyển từ
            </span>

            <button
              type="button"
              onClick={() => goToWord(wordIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-slate-950 bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800"
            >
              Từ tiếp theo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // BƯỚC 2: Danh sách từ vựng trong gói (hỗ trợ tìm kiếm, lọc A–Z, loại từ & phân trang cho 3.396 từ)
  if (step === 'wordlist') {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setStep('packs')}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Tất cả chủ đề
          </button>

          <button
            type="button"
            disabled={activeWordList.length === 0}
            onClick={() => {
              setWordIndex(0);
              setTranscript('');
              setAssessment(null);
              setPracticeSentenceMode(false);
              setStep('shadowing');
            }}
            className="inline-flex items-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-700 disabled:opacity-40"
          >
            <Play className="h-4 w-4" />
            Đọc nhại ({activeWordList.length} từ)
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className={`inline-block rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold ${selectedPack.colorClass}`}
              >
                {selectedPack.level}
              </span>
              <h2 className="mt-1.5 text-lg sm:text-xl font-extrabold text-slate-900">
                {selectedPack.title}
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {filteredPackWords.length} / {selectedPack.words.length} từ
            </span>
          </div>

          {/* Tìm kiếm & Lọc loại từ */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt..."
                className="w-full h-10 rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="Lọc theo loại từ"
              value={posFilter}
              onChange={(e) => {
                setPosFilter(e.target.value as VocabPosFilter);
                setCurrentPage(1);
              }}
              className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-xs sm:text-sm font-bold text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              {VOCAB_POS_FILTERS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Thanh chữ cái A-Z kéo lướt ngang mượt trên mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x touch-pan-x pb-1">
            {VOCAB_LETTERS.map((letter) => {
              const active = letterFilter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() => {
                    setLetterFilter(letter);
                    setCurrentPage(1);
                  }}
                  className={`snap-start shrink-0 rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {letter === 'ALL' ? 'Tất cả' : letter}
                </button>
              );
            })}
          </div>

          {/* Danh sách từ trang hiện tại */}
          {paginated.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm font-semibold text-slate-500">
              Không tìm thấy từ phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {paginated.items.map((item, localIdx) => {
                const isSaved = savedWordSet.has(item.word.toLowerCase());
                const absoluteIdx = (paginated.page - 1) * PAGE_SIZE + localIdx;
                return (
                  <div
                    key={`${item.no ?? absoluteIdx}-${item.word}`}
                    className="flex items-start justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-indigo-200 hover:bg-white"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.no && (
                          <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                            {item.no}.
                          </span>
                        )}
                        <span className="text-sm sm:text-base font-extrabold text-slate-900">
                          {item.word}
                        </span>
                        {item.ipa && (
                          <span className="ipa text-xs font-semibold text-slate-500">
                            {item.ipa}
                          </span>
                        )}
                        {item.pos && (
                          <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-indigo-700">
                            {item.pos}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-emerald-700 leading-snug">
                        {item.meaningVi}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(item.word, {
                            accent: 'US',
                            speed: 0.9,
                          })
                        }
                        className="rounded-xl border border-slate-200 bg-white p-2 text-indigo-600 hover:bg-indigo-50"
                        title="Nghe phát âm"
                        aria-label={`Nghe phát âm ${item.word}`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={() => handleSaveOxfordWord(item)}
                        className={`rounded-xl border p-2 ${
                          isSaved
                            ? 'border-emerald-200 bg-emerald-100 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                        title={isSaved ? 'Đã lưu' : 'Lưu từ'}
                        aria-label={`Lưu từ ${item.word}`}
                      >
                        {isSaved ? (
                          <BookmarkCheck className="h-3.5 w-3.5" />
                        ) : (
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWordIndex(absoluteIdx);
                          setTranscript('');
                          setAssessment(null);
                          setPracticeSentenceMode(false);
                          setStep('shadowing');
                        }}
                        className="rounded-xl bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        Học
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Phân trang */}
          {paginated.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={paginated.page <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Trang trước
              </button>

              <span className="text-xs font-extrabold text-slate-600 tabular-nums">
                Trang {paginated.page} / {paginated.totalPages}
              </span>

              <button
                type="button"
                disabled={paginated.page >= paginated.totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(paginated.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Trang sau
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Kho từ cá nhân đã lưu (Thẻ SM-2, hỗ trợ vuốt trái/phải)
  if (step === 'mydeck') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStep('packs')}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Gói từ vựng
          </button>
          <span className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 tabular-nums">
            {cards.length} từ đã lưu
          </span>
        </div>

        {activeCard ? (
          <div
            {...deckSwipe.swipeHandlers}
            style={{
              transform: deckSwipe.dragOffsetX
                ? `translateX(${deckSwipe.dragOffsetX}px)`
                : undefined,
            }}
            className="touch-pan-y select-none transition-transform duration-150 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 text-center shadow-sm"
          >
            <p className="text-xs font-bold text-slate-500 tabular-nums">
              Thẻ {(cardIdx % activeQueue.length) + 1} / {activeQueue.length}
            </p>
            <button
              type="button"
              onClick={() => setFlipped((prev) => !prev)}
              className="mt-3.5 w-full rounded-3xl border-2 border-dashed border-indigo-200 bg-slate-50 p-6 sm:p-7 transition hover:bg-indigo-50/40"
            >
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {activeCard.word}
              </p>
              <p className="ipa mt-1 text-sm font-semibold text-slate-500">
                {activeCard.ipa}
              </p>
              {flipped ? (
                <p className="mt-3.5 text-base sm:text-lg font-extrabold text-emerald-700">
                  {activeCard.meaningVi}
                </p>
              ) : (
                <p className="mt-3.5 text-xs font-bold text-indigo-600">
                  Chạm để xem nghĩa · Lướt trái/phải để đổi thẻ
                </p>
              )}
            </button>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(activeCard.word, {
                    accent: 'US',
                    speed: 0.9,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700"
              >
                <Volume2 className="h-4 w-4" />
                Nghe
              </button>
              {(
                [
                  { label: 'Chưa nhớ', rating: 1 as Sm2Rating },
                  { label: 'Hơi khó', rating: 2 as Sm2Rating },
                  { label: 'Đã nhớ', rating: 3 as Sm2Rating },
                  { label: 'Rất dễ', rating: 4 as Sm2Rating },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.rating}
                  type="button"
                  onClick={() => {
                    onReviewCard(activeCard.id, btn.rating);
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-indigo-700"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-7 text-center">
            <RotateCcw className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-3 text-sm font-bold text-slate-700">
              Thư viện từ của bạn chưa có từ nào. Hãy bấm lưu từ trong kho từ vựng hoặc khi đọc sách!
            </p>
          </div>
        )}
      </div>
    );
  }

  // BƯỚC 1: Kho Đầy Đủ 3.396 Từ Oxford (PDF) + Các gói chủ đề
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
          Từ vựng Oxford ({FULL_OXFORD_PDF_WORDS.length} từ) &amp; Đọc nhại
        </h2>

        <button
          type="button"
          onClick={() => setStep('mydeck')}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 border-b-[3px] bg-indigo-50 px-4 py-2 text-xs sm:text-sm font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100"
        >
          <BookMarked className="h-4 w-4" />
          Thư viện từ ({cards.length})
        </button>
      </div>

      {/* Thẻ nổi bật mở toàn bộ 3.396 từ PDF */}
      <button
        type="button"
        onClick={() => openPackWordList(FULL_OXFORD_PACK)}
        className="w-full rounded-3xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-600 to-purple-600 p-5 text-left text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            Trọn bộ PDF Oxford 3000
          </span>
          <h3 className="text-base sm:text-lg font-extrabold">
            Khám phá đầy đủ {FULL_OXFORD_PDF_WORDS.length} từ vựng (A–Z)
          </h3>
          <p className="text-xs sm:text-sm text-indigo-100">
            Tìm kiếm, lọc theo chữ cái &amp; loại từ, nghe phát âm và đọc nhại từng từ.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-amber-600 bg-amber-400 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 shrink-0 self-start sm:self-center">
          Mở kho {FULL_OXFORD_PDF_WORDS.length} từ
          <ArrowRight className="h-4 w-4" />
        </span>
      </button>

      {/* Các gói chủ đề */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_VOCAB_PACKS.map((pack) => (
          <button
            key={pack.id}
            type="button"
            onClick={() => openPackWordList(pack)}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold ${pack.colorClass}`}
                >
                  {pack.level}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 tabular-nums">
                  <Layers className="h-3.5 w-3.5" />
                  {pack.words.length} từ
                </span>
              </div>
              <h3 className="mt-3 text-base font-extrabold text-slate-900">
                {pack.title}
              </h3>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-indigo-600">
              Xem danh sách &amp; Học
              <ArrowRight className="h-4 w-4" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
