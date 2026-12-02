'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  Layers,
  Mic,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { DictionaryEntry } from '@/src/data/learningContent';
import {
  ALL_VOCAB_PACKS,
  type OxfordVocabEntry,
  type VocabTopicPack,
} from '@/src/data/vocabulary';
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

export default function VocabularyShadowingView({
  cards,
  dueCards,
  onReviewCard,
  onSaveWordToDeck,
  onRecordShadowing,
}: VocabularyShadowingViewProps) {
  const [step, setStep] = useState<VocabStep>('packs');
  const [selectedPack, setSelectedPack] = useState<VocabTopicPack>(
    ALL_VOCAB_PACKS[0]
  );
  const [wordIndex, setWordIndex] = useState(0);
  const [speed, setSpeed] = useState<0.8 | 1.0>(0.8);
  const [practiceSentenceMode, setPracticeSentenceMode] = useState(false);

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

  const currentWord: OxfordVocabEntry | undefined =
    selectedPack.words[wordIndex] ?? selectedPack.words[0];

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

  const targetPhrase = currentWord
    ? practiceSentenceMode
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
    const total = selectedPack.words.length;
    const bounded = ((nextIdx % total) + total) % total;
    setWordIndex(bounded);
    setTranscript('');
    setAssessment(null);
    setIsRecording(false);
  };

  // BƯỚC 3: Trang học Shadowing từ vựng chuyên biệt
  if (step === 'shadowing' && currentWord) {
    const isSaved = savedWordSet.has(currentWord.word.toLowerCase());

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setIsRecording(false);
              recognizerRef.current?.stop();
              setStep('wordlist');
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách từ
          </button>

          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-indigo-50 px-3 py-1.5 text-sm font-extrabold text-indigo-700">
              {selectedPack.title} · Từ {wordIndex + 1}/{selectedPack.words.length}
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          {/* Chế độ Đọc từ / Đọc cả câu ví dụ */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setPracticeSentenceMode(false);
                  setTranscript('');
                  setAssessment(null);
                }}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  !practiceSentenceMode
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Đọc từng từ
              </button>
              <button
                type="button"
                onClick={() => {
                  setPracticeSentenceMode(true);
                  setTranscript('');
                  setAssessment(null);
                }}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  practiceSentenceMode
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Đọc câu ví dụ
              </button>
            </div>

            <div className="flex items-center gap-2">
              {([0.8, 1.0] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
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
          <div className="space-y-3 text-center">
            <div className="flex items-center justify-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-600">
                {currentWord.level}
              </span>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-extrabold text-indigo-700">
                {currentWord.pos}
              </span>
            </div>

            <h2 className="text-4xl font-extrabold tracking-tight text-slate-900">
              {currentWord.word}
            </h2>
            <p className="text-lg font-bold text-slate-500">{currentWord.ipa}</p>
            <p className="text-xl font-extrabold text-emerald-700">
              {currentWord.meaningVi}
            </p>

            <div className="mx-auto mt-4 max-w-xl rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left">
              <p className="text-base font-bold text-slate-800">
                {currentWord.exampleEn}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {currentWord.exampleVi}
              </p>
            </div>
          </div>

          {/* Nút Nghe mẫu & Nút Shadowing */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                speakPracticePhrase(targetPhrase, { accent: 'US', speed })
              }
              className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3.5 text-sm font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100"
            >
              <Volume2 className="h-5 w-5" />
              Nghe phát âm mẫu
            </button>

            {!isRecording ? (
              <button
                type="button"
                onClick={startShadowingMic}
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-indigo-700"
              >
                <Mic className="h-5 w-5" />
                Nhấn để đọc nhại
              </button>
            ) : (
              <button
                type="button"
                onClick={stopShadowingMic}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-rose-700"
              >
                <Square className="h-5 w-5" />
                Dừng ghi âm
              </button>
            )}

            <button
              type="button"
              disabled={isSaved}
              onClick={() => handleSaveOxfordWord(currentWord)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold transition ${
                isSaved
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              {transcript && (
                <p className="text-sm font-bold text-slate-700">
                  Bạn đã đọc:{' '}
                  <span className="text-indigo-700">&ldquo;{transcript}&rdquo;</span>
                </p>
              )}
              {assessment && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-800">
                      Điểm phát âm
                    </span>
                    <span
                      className={`rounded-xl px-3 py-1 text-base font-extrabold ${
                        assessment.overallScore >= 75
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {assessment.overallScore}/100
                    </span>
                  </div>
                  {assessment.vietnameseCoachSummary && (
                    <p className="text-sm font-semibold text-slate-700">
                      {assessment.vietnameseCoachSummary}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Điều hướng từ trước / tiếp theo */}
          <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => goToWord(wordIndex - 1)}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Từ trước
            </button>

            <button
              type="button"
              onClick={() => goToWord(wordIndex + 1)}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Từ tiếp theo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // BƯỚC 2: Danh sách từ vựng trong gói chủ đề đã chọn
  if (step === 'wordlist') {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep('packs')}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Tất cả chủ đề
          </button>

          <button
            type="button"
            onClick={() => {
              setWordIndex(0);
              setTranscript('');
              setAssessment(null);
              setStep('shadowing');
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-700"
          >
            <Play className="h-4 w-4" />
            Bắt đầu học & Shadowing ({selectedPack.words.length} từ)
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span
                className={`inline-block rounded-xl border px-3 py-1 text-xs font-extrabold ${selectedPack.colorClass}`}
              >
                {selectedPack.level}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                {selectedPack.title}
              </h2>
            </div>
            <span className="text-sm font-bold text-slate-500">
              {selectedPack.words.length} từ Oxford 3000
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {selectedPack.words.map((item, idx) => {
              const isSaved = savedWordSet.has(item.word.toLowerCase());
              return (
                <div
                  key={item.word}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-indigo-200 hover:bg-white"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold text-slate-900">
                        {item.word}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        {item.ipa}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                        {item.pos}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-emerald-700">
                      {item.meaningVi}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        speakPracticePhrase(item.word, {
                          accent: 'US',
                          speed: 0.9,
                        })
                      }
                      className="rounded-xl bg-white p-2 text-indigo-600 shadow-sm hover:bg-indigo-50"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveOxfordWord(item)}
                      className={`rounded-xl p-2 shadow-sm ${
                        isSaved
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                      title={isSaved ? 'Đã lưu' : 'Lưu vào thư viện'}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <BookmarkPlus className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWordIndex(idx);
                        setTranscript('');
                        setAssessment(null);
                        setStep('shadowing');
                      }}
                      className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
                    >
                      Học
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Kho từ cá nhân đã lưu (Thẻ SM-2)
  if (step === 'mydeck') {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('packs')}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại gói từ vựng
          </button>
          <span className="rounded-xl bg-indigo-50 px-3.5 py-1.5 text-sm font-extrabold text-indigo-700">
            {cards.length} từ đã lưu
          </span>
        </div>

        {activeCard ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
            <p className="text-xs font-bold text-slate-500">
              Thẻ {(cardIdx % activeQueue.length) + 1}/{activeQueue.length}
            </p>
            <button
              type="button"
              onClick={() => setFlipped((prev) => !prev)}
              className="mt-4 w-full rounded-3xl border-2 border-dashed border-indigo-200 bg-slate-50 p-8 transition hover:bg-indigo-50/40"
            >
              <p className="text-3xl font-extrabold text-slate-900">
                {activeCard.word}
              </p>
              <p className="mt-1 text-base font-bold text-slate-500">
                {activeCard.ipa}
              </p>
              {flipped ? (
                <p className="mt-4 text-xl font-extrabold text-emerald-700">
                  {activeCard.meaningVi}
                </p>
              ) : (
                <p className="mt-4 text-xs font-bold text-indigo-600">
                  Nhấn vào thẻ để xem nghĩa
                </p>
              )}
            </button>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(activeCard.word, {
                    accent: 'US',
                    speed: 0.9,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-700"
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
                  className="rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
            <RotateCcw className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-base font-bold text-slate-700">
              Thư viện từ của bạn chưa có từ nào. Hãy bấm lưu từ khi đọc sách hoặc chọn từ trong gói chủ đề!
            </p>
          </div>
        )}
      </div>
    );
  }

  // BƯỚC 1: Danh sách các gói từ vựng theo chủ đề (Oxford 3000)
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-extrabold text-slate-900">
          Gói Từ vựng Oxford 3000 & Shadowing
        </h2>

        <button
          type="button"
          onClick={() => setStep('mydeck')}
          className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-2.5 text-sm font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100"
        >
          <BookMarked className="h-4 w-4" />
          Thư viện từ của tôi ({cards.length})
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_VOCAB_PACKS.map((pack) => (
          <button
            key={pack.id}
            type="button"
            onClick={() => {
              setSelectedPack(pack);
              setStep('wordlist');
            }}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-xl border px-3 py-1 text-xs font-extrabold ${pack.colorClass}`}
                >
                  {pack.level}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                  <Layers className="h-3.5 w-3.5" />
                  {pack.words.length} từ
                </span>
              </div>
              <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                {pack.title}
              </h3>
            </div>

            <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-indigo-600">
              Xem danh sách & Học
              <ArrowRight className="h-4 w-4" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
