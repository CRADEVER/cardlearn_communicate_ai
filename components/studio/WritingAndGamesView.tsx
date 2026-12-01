'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Gamepad2,
  HelpCircle,
  Mic,
  Puzzle,
  RefreshCw,
  SearchCode,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  ERROR_DETECTIVE_ITEMS,
  FILL_BLANK_ITEMS,
  SENTENCE_ORDER_ITEMS,
  VOCAB_PAIR_ITEMS,
  WORD_SCRAMBLE_ITEMS,
  type ErrorDetectiveItem,
} from '@/src/data/learningContent';
import { analyzeAgentA2, type AgentA2InlineError } from '@/src/services/agentA2';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { VietnameseErrorStat } from '@/types/workspace';

export type WritingAndGamesSubTab =
  | 'writing'
  | 'detective'
  | 'order'
  | 'pairs'
  | 'scramble'
  | 'fillblank';

interface WritingAndGamesViewProps {
  initialSubTab?: WritingAndGamesSubTab;
  errorStats: VietnameseErrorStat[];
  onRewardXp: (xpDelta: number, practicedCategory?: string) => void;
  onSendToPronounceLab: (sentence: string) => void;
  onWritingAnalyzed: (inlineErrors: AgentA2InlineError[]) => void;
}

interface WritingReviewResult {
  estimatedCefr: string;
  overallScore: number;
  correctedParagraph: string;
  strengthsVi: string;
  improvementsVi: string[];
  upgradedVocabulary: Array<{ from: string; to: string; meaningVi: string }>;
  inlineErrors: AgentA2InlineError[];
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed + 17;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function WritingAndGamesView({
  initialSubTab = 'writing',
  errorStats,
  onRewardXp,
  onSendToPronounceLab,
  onWritingAnalyzed,
}: WritingAndGamesViewProps) {
  const [subTab, setSubTab] = useState<WritingAndGamesSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // --- Writing Coach State (EngAce-inspired + A2 Engine) ---
  const [essayText, setEssayText] = useState(
    'Yesterday I go to a coffee shop near my school. There have many people waiting, and I very tired after class. Although the queue was long, but I stay calm and practice English with the barista.'
  );
  const [isAnalyzingWriting, setIsAnalyzingWriting] = useState(false);
  const [writingResult, setWritingResult] = useState<WritingReviewResult | null>(null);

  // --- Error Detective State (FreeLingo-inspired + User Roleplay Mistakes) ---
  const detectiveDeck = useMemo<ErrorDetectiveItem[]>(() => {
    const base = [...ERROR_DETECTIVE_ITEMS];
    const dynamicItems: ErrorDetectiveItem[] = [];
    for (const stat of errorStats.slice(0, 3)) {
      const m = stat.example.match(/^"([^"]+)"\s*→\s*"([^"]+)"$/);
      if (!m) continue;
      const [, orig, corr] = m;
      const tokens = orig.split(/\s+/);
      if (tokens.length >= 2) {
        dynamicItems.push({
          id: `dyn-${stat.category}`,
          level: 'B1',
          category: stat.category,
          promptSentence: `Your recent turn: ${orig}`,
          tokens,
          wrongTokenIndex: 0,
          correction: corr,
          correctedSentence: corr,
          explanationVi: `Lỗi "${stat.category.replace(/_/g, ' ')}" từ phiên Roleplay của bạn (${stat.count} lần gặp). Dạng đúng: "${corr}".`,
        });
      }
    }
    return [...dynamicItems, ...base];
  }, [errorStats]);

  const [detectiveIdx, setDetectiveIdx] = useState(0);
  const [pickedTokenIdx, setPickedTokenIdx] = useState<number | null>(null);
  const [detectiveSolvedIds, setDetectiveSolvedIds] = useState<Set<string>>(new Set());

  // --- Sentence Order State (FreeLingo-inspired) ---
  const [orderIdx, setOrderIdx] = useState(0);
  const [orderSeed, setOrderSeed] = useState(1);
  const [chosenWordIndices, setChosenWordIndices] = useState<number[]>([]);
  const [orderFeedback, setOrderFeedback] = useState<'correct' | 'wrong' | null>(null);

  // --- Vocabulary Pairs State (FreeLingo-inspired) ---
  const [pairSeed, setPairSeed] = useState(2);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set());
  const [pairMistakes, setPairMistakes] = useState(0);
  const [pairRoundRewarded, setPairRoundRewarded] = useState(false);

  const handleAnalyzeWriting = async () => {
    const trimmed = essayText.trim();
    if (!trimmed) return;
    setIsAnalyzingWriting(true);

    // 1. Run local A2 sentence-by-sentence grammatical & VN-L1 error analyzer
    const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
    const allErrors: AgentA2InlineError[] = [];
    const correctedParts: string[] = [];

    for (const s of sentences) {
      const a2 = analyzeAgentA2({ userTranscript: s });
      allErrors.push(...a2.errorsInline);
      correctedParts.push(a2.correctedSentence || s);
    }
    const localCorrected = correctedParts.join(' ');
    const localScore = Math.max(48, Math.min(96, 94 - allErrors.length * 8));
    const localCefr = localScore >= 86 ? 'B2' : localScore >= 72 ? 'B1' : 'A2';

    let finalReview: WritingReviewResult = {
      estimatedCefr: localCefr,
      overallScore: localScore,
      correctedParagraph: localCorrected,
      strengthsVi:
        allErrors.length === 0
          ? 'Câu văn mạch lạc, tự nhiên và không mắc lỗi ngữ pháp phổ biến.'
          : 'Ý tưởng rõ ràng, mạch kể dễ hiểu; chỉ cần chỉnh lại chia thì và nối mệnh đề.',
      improvementsVi:
        allErrors.length > 0
          ? allErrors
              .slice(0, 4)
              .map(
                (e) =>
                  `${e.category.replace(/_/g, ' ')}: "${e.span}" → "${e.correction}"`
              )
          : ['Có thể nâng cấp thêm collocation học thuật hoặc từ nối chuyển ý.'],
      upgradedVocabulary: [
        { from: 'very tired', to: 'completely exhausted', meaningVi: 'kiệt sức, rất mệt' },
        { from: 'many people', to: 'a long line of customers', meaningVi: 'một hàng dài khách' },
      ],
      inlineErrors: allErrors,
    };

    // 2. Try server-side Gemini writing review enrichment if API key is configured
    try {
      const res = await fetch('/api/learning-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'writing_review', text: trimmed }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        review?: Partial<WritingReviewResult>;
      };
      if (res.ok && !data.fallback && data.review) {
        finalReview = {
          ...finalReview,
          estimatedCefr: data.review.estimatedCefr || finalReview.estimatedCefr,
          overallScore:
            typeof data.review.overallScore === 'number'
              ? data.review.overallScore
              : finalReview.overallScore,
          correctedParagraph:
            data.review.correctedParagraph || finalReview.correctedParagraph,
          strengthsVi: data.review.strengthsVi || finalReview.strengthsVi,
          improvementsVi: Array.isArray(data.review.improvementsVi)
            ? data.review.improvementsVi
            : finalReview.improvementsVi,
          upgradedVocabulary: Array.isArray(data.review.upgradedVocabulary)
            ? data.review.upgradedVocabulary
            : finalReview.upgradedVocabulary,
        };
      }
    } catch {
      // Offline local result already populated
    } finally {
      setWritingResult(finalReview);
      setIsAnalyzingWriting(false);
      onWritingAnalyzed(allErrors);
      onRewardXp(15);
    }
  };

  // --- Word Scramble State (LexiLingo GamesHub) ---
  const [scrambleIdx, setScrambleIdx] = useState(0);
  const [scramblePickedIndices, setScramblePickedIndices] = useState<number[]>([]);
  const [scrambleFeedback, setScrambleFeedback] = useState<'correct' | 'wrong' | null>(
    null
  );

  const activeScrambleItem = WORD_SCRAMBLE_ITEMS[scrambleIdx % WORD_SCRAMBLE_ITEMS.length];
  const scrambledLetters = useMemo(
    () =>
      deterministicShuffle(
        activeScrambleItem.word.split('').map((ch, idx) => ({ ch, idx })),
        scrambleIdx + 41
      ),
    [activeScrambleItem, scrambleIdx]
  );
  const builtScrambleWord = scramblePickedIndices
    .map((idx) => scrambledLetters[idx]?.ch ?? '')
    .join('');

  // --- Fill-in-the-Blank State (LexiLingo GamesHub + VN L1 Traps) ---
  const [fillIdx, setFillIdx] = useState(0);
  const [pickedFillOption, setPickedFillOption] = useState<string | null>(null);
  const [fillSolvedIds, setFillSolvedIds] = useState<Set<string>>(new Set());
  const activeFillItem = FILL_BLANK_ITEMS[fillIdx % FILL_BLANK_ITEMS.length];
  const isFillCorrect = pickedFillOption === activeFillItem.correctOption;

  const handleCheckScramble = () => {
    if (builtScrambleWord.toLowerCase() === activeScrambleItem.word.toLowerCase()) {
      setScrambleFeedback('correct');
      onRewardXp(15);
      speakPracticePhrase(activeScrambleItem.word, { accent: 'US' });
    } else {
      setScrambleFeedback('wrong');
    }
  };

  const handlePickFillOption = (option: string) => {
    setPickedFillOption(option);
    if (
      option === activeFillItem.correctOption &&
      !fillSolvedIds.has(activeFillItem.id)
    ) {
      setFillSolvedIds((prev) => new Set(prev).add(activeFillItem.id));
      onRewardXp(15, activeFillItem.category);
    }
  };

  // Active items for games
  const activeDetective = detectiveDeck[detectiveIdx % detectiveDeck.length];
  const isDetectiveCorrect =
    pickedTokenIdx !== null && pickedTokenIdx === activeDetective.wrongTokenIndex;

  const activeOrderItem = SENTENCE_ORDER_ITEMS[orderIdx % SENTENCE_ORDER_ITEMS.length];
  const shuffledOrderWords = useMemo(
    () =>
      deterministicShuffle(
        activeOrderItem.words.map((word, originalIdx) => ({ word, originalIdx })),
        orderIdx + orderSeed
      ),
    [activeOrderItem, orderIdx, orderSeed]
  );

  const builtSentence = chosenWordIndices
    .map((idx) => shuffledOrderWords[idx]?.word ?? '')
    .join(' ');

  const pairSubset = useMemo(() => VOCAB_PAIR_ITEMS.slice(0, 6), []);
  const shuffledRightPairs = useMemo(
    () => deterministicShuffle(pairSubset, pairSeed),
    [pairSubset, pairSeed]
  );

  const handlePickToken = (idx: number) => {
    setPickedTokenIdx(idx);
    if (
      idx === activeDetective.wrongTokenIndex &&
      !detectiveSolvedIds.has(activeDetective.id)
    ) {
      setDetectiveSolvedIds((prev) => new Set(prev).add(activeDetective.id));
      onRewardXp(15, activeDetective.category);
    }
  };

  const handleCheckOrder = () => {
    const cleanBuilt = builtSentence.replace(/\s+/g, ' ').trim();
    const cleanTarget = activeOrderItem.targetSentence.replace(/\s+/g, ' ').trim();
    if (cleanBuilt === cleanTarget) {
      setOrderFeedback('correct');
      onRewardXp(15);
    } else {
      setOrderFeedback('wrong');
    }
  };

  const handlePickRightPair = (rightId: string) => {
    if (!selectedLeftId || matchedPairIds.has(rightId)) return;
    if (selectedLeftId === rightId) {
      const next = new Set(matchedPairIds);
      next.add(rightId);
      setMatchedPairIds(next);
      setSelectedLeftId(null);
      const matched = pairSubset.find((p) => p.id === rightId);
      if (matched) speakPracticePhrase(matched.english, { accent: 'US' });
      if (next.size === pairSubset.length && !pairRoundRewarded) {
        setPairRoundRewarded(true);
        onRewardXp(20);
      }
    } else {
      setPairMistakes((m) => m + 1);
      setSelectedLeftId(null);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-purple-500/30 bg-charcoal-50 overflow-hidden shadow-xl">
      {/* Sub-navigation */}
      <div className="px-4 py-3 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'writing', label: 'Writing Coach', icon: FileCheck2 },
            { id: 'detective', label: 'Error Detective', icon: SearchCode },
            { id: 'order', label: 'Sentence Order', icon: Gamepad2 },
            { id: 'pairs', label: 'Vocabulary Pairs', icon: Sparkles },
            { id: 'scramble', label: 'Word Scramble', icon: Puzzle },
            { id: 'fillblank', label: 'Fill in Blank', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id as WritingAndGamesSubTab)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-purple-600 text-white'
                    : 'border border-charcoal-200 bg-charcoal-50 text-charcoal-700 hover:border-purple-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-charcoal-500">
          EngAce Writing · LexiLingo Games Hub
        </span>
      </div>

      {/* Main Scrollable Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
        {/* 1. WRITING COACH */}
        {subTab === 'writing' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="rounded-2xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-charcoal-950">
                    Intelligent Writing Review
                  </h2>
                  <p className="text-xs text-charcoal-600">
                    Phát hiện lỗi ngữ pháp tiếng Việt, nâng cấp từ vựng CEFR và chuyển sang
                    luyện đọc ngay.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEssayText(
                        'Yesterday I go to a coffee shop near my school. There have many people waiting, and I very tired after class. Although the queue was long, but I stay calm.'
                      )
                    }
                    className="rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-800 hover:bg-pink-100"
                  >
                    Load A2 VN-Trap Sample
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEssayText(
                        'Our team tested a solar water filter prototype yesterday. Activated charcoal improved filtration efficiency and removed odor, which supported our initial hypothesis.'
                      )
                    }
                    className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-800 hover:bg-purple-100"
                  >
                    Load B2 Science Sample
                  </button>
                </div>
              </div>

              <textarea
                value={essayText}
                onChange={(e) => setEssayText(e.target.value)}
                rows={4}
                placeholder="Write a short English paragraph (2–6 sentences)..."
                className="w-full rounded-2xl border border-charcoal-200 bg-charcoal-50 p-3.5 text-sm text-charcoal-950 focus:border-purple-500 focus:bg-white focus:outline-none"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-charcoal-500 tabular-nums">
                  {essayText.trim().split(/\s+/).filter(Boolean).length} words
                </span>
                <button
                  type="button"
                  onClick={() => void handleAnalyzeWriting()}
                  disabled={isAnalyzingWriting || !essayText.trim()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-purple-600 px-5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition-colors"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isAnalyzingWriting ? 'Analyzing…' : 'Analyze Writing (+15 XP)'}</span>
                </button>
              </div>
            </div>

            {writingResult && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Corrected Target + Practice in Pronounce CTA */}
                <div className="md:col-span-7 rounded-2xl border border-purple-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-700">
                      Estimated CEFR {writingResult.estimatedCefr} · Score{' '}
                      <span className="tabular-nums">{writingResult.overallScore}/100</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakPracticePhrase(writingResult.correctedParagraph, {
                          accent: 'US',
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Hear Clean Text</span>
                    </button>
                  </div>

                  <p className="rounded-xl bg-purple-50 border border-purple-200/80 p-3.5 text-sm font-medium text-charcoal-950 leading-relaxed">
                    {writingResult.correctedParagraph}
                  </p>

                  {writingResult.inlineErrors.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-charcoal-700">
                        Span Corrections ({writingResult.inlineErrors.length})
                      </p>
                      <div className="space-y-1.5">
                        {writingResult.inlineErrors.map((err, i) => (
                          <div
                            key={`${err.span}-${i}`}
                            className="flex flex-wrap items-center gap-1.5 text-xs"
                          >
                            <span className="rounded-lg bg-pink-100 px-2 py-0.5 text-pink-800 line-through">
                              {err.span}
                            </span>
                            <ArrowRight className="h-3 w-3 text-charcoal-400" />
                            <span className="rounded-lg bg-purple-100 px-2 py-0.5 font-semibold text-purple-900">
                              {err.correction}
                            </span>
                            <span className="text-[11px] text-charcoal-500">
                              ({err.category.replace(/_/g, ' ')})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onSendToPronounceLab(writingResult.correctedParagraph)
                    }
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-charcoal-900 px-4 text-xs font-semibold text-white hover:bg-pink-600 transition-colors"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Practice This Text in Pronounce Lab</span>
                  </button>
                </div>

                {/* Coaching & Vocab Upgrades */}
                <div className="md:col-span-5 rounded-2xl border border-charcoal-200 bg-white p-5 shadow-sm space-y-3">
                  <p className="text-xs font-bold text-charcoal-950">Bilingual Coaching</p>
                  <p className="text-xs text-purple-900 bg-purple-50 rounded-xl px-3 py-2">
                    {writingResult.strengthsVi}
                  </p>
                  <ul className="space-y-1 text-xs text-charcoal-700">
                    {writingResult.improvementsVi.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                  {writingResult.upgradedVocabulary.length > 0 && (
                    <div className="pt-2 border-t border-charcoal-200 space-y-1.5">
                      <p className="text-xs font-semibold text-pink-800">
                        Collocation &amp; Band Upgrades
                      </p>
                      {writingResult.upgradedVocabulary.map((u, idx) => (
                        <div key={idx} className="text-xs text-charcoal-800">
                          <span className="line-through text-charcoal-400">{u.from}</span>{' '}
                          → <span className="font-semibold text-purple-800">{u.to}</span>{' '}
                          <span className="text-charcoal-500">({u.meaningVi})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. ERROR DETECTIVE GAME */}
        {subTab === 'detective' && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-purple-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between text-xs text-charcoal-600">
              <span className="font-semibold text-purple-700">
                Error Detective · CEFR {activeDetective.level} ·{' '}
                {activeDetective.category.replace(/_/g, ' ')}
              </span>
              <span className="tabular-nums">
                Item {(detectiveIdx % detectiveDeck.length) + 1}/{detectiveDeck.length}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-bold text-charcoal-950">
                Click the broken word or Vietnamese-trap token in this sentence:
              </h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {activeDetective.tokens.map((tok, idx) => {
                  const isPicked = pickedTokenIdx === idx;
                  const isTarget = idx === activeDetective.wrongTokenIndex;
                  let style =
                    'border-charcoal-200 bg-charcoal-50 text-charcoal-900 hover:border-purple-400 hover:bg-purple-50';
                  if (isPicked && isTarget) {
                    style = 'border-purple-600 bg-purple-600 text-white';
                  } else if (isPicked && !isTarget) {
                    style = 'border-pink-400 bg-pink-100 text-pink-900';
                  } else if (isDetectiveCorrect && isTarget) {
                    style = 'border-purple-600 bg-purple-600 text-white';
                  }

                  return (
                    <button
                      key={`${tok}-${idx}`}
                      type="button"
                      onClick={() => handlePickToken(idx)}
                      className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${style}`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>
            </div>

            {pickedTokenIdx !== null && (
              <div
                className={`rounded-2xl border p-4 space-y-2 text-xs ${
                  isDetectiveCorrect
                    ? 'border-purple-300 bg-purple-50 text-purple-950'
                    : 'border-pink-300 bg-pink-50 text-pink-950'
                }`}
              >
                <p className="font-bold">
                  {isDetectiveCorrect
                    ? `Chính xác! Sửa thành "${activeDetective.correction}" (+15 XP)`
                    : 'Chưa đúng từ sai — hãy thử chọn lại từ gây lỗi ngữ pháp trong câu.'}
                </p>
                {isDetectiveCorrect && (
                  <>
                    <p className="font-semibold text-charcoal-900">
                      Câu chuẩn: &ldquo;{activeDetective.correctedSentence}&rdquo;
                    </p>
                    <p>{activeDetective.explanationVi}</p>
                    <button
                      type="button"
                      onClick={() =>
                        speakPracticePhrase(activeDetective.correctedSentence, {
                          accent: 'US',
                        })
                      }
                      className="inline-flex items-center gap-1 font-semibold text-purple-700 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Hear Correct Sentence</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setDetectiveIdx((i) => i + 1);
                  setPickedTokenIdx(null);
                }}
                className="h-9 px-4 rounded-xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700"
              >
                Next Sentence
              </button>
            </div>
          </div>
        )}

        {/* 3. SENTENCE ORDER GAME */}
        {subTab === 'order' && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-purple-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between text-xs text-charcoal-600">
              <span className="font-semibold text-purple-700">
                Sentence Order · {activeOrderItem.topic} · CEFR {activeOrderItem.level}
              </span>
              <span className="tabular-nums">
                {(orderIdx % SENTENCE_ORDER_ITEMS.length) + 1}/
                {SENTENCE_ORDER_ITEMS.length}
              </span>
            </div>

            <div className="rounded-xl bg-purple-50 border border-purple-200/80 px-3.5 py-2.5 text-xs text-purple-950">
              <span className="font-semibold">Gợi ý nghĩa tiếng Việt:</span>{' '}
              {activeOrderItem.viHint}
            </div>

            {/* Answer Tray */}
            <div className="min-h-[64px] rounded-2xl border-2 border-dashed border-charcoal-300 bg-charcoal-50 p-3 flex flex-wrap gap-2 items-center">
              {chosenWordIndices.length === 0 ? (
                <span className="text-xs text-charcoal-400">
                  Click words below in order to build the natural English sentence...
                </span>
              ) : (
                chosenWordIndices.map((shuffleIdx, pos) => (
                  <button
                    key={`${shuffleIdx}-${pos}`}
                    type="button"
                    onClick={() => {
                      setChosenWordIndices((prev) => prev.filter((_, i) => i !== pos));
                      setOrderFeedback(null);
                    }}
                    className="rounded-xl bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pink-600 transition-colors"
                  >
                    {shuffledOrderWords[shuffleIdx]?.word}
                  </button>
                ))
              )}
            </div>

            {/* Word Bank */}
            <div className="flex flex-wrap gap-2">
              {shuffledOrderWords.map((item, shuffleIdx) => {
                const used = chosenWordIndices.includes(shuffleIdx);
                return (
                  <button
                    key={`${item.word}-${shuffleIdx}`}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      setChosenWordIndices((prev) => [...prev, shuffleIdx]);
                      setOrderFeedback(null);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      used
                        ? 'border-charcoal-200 bg-charcoal-100 text-charcoal-400 cursor-default'
                        : 'border-charcoal-300 bg-white text-charcoal-900 hover:border-purple-400 hover:bg-purple-50'
                    }`}
                  >
                    {item.word}
                  </button>
                );
              })}
            </div>

            {orderFeedback && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
                  orderFeedback === 'correct'
                    ? 'bg-purple-50 text-purple-900 border border-purple-300'
                    : 'bg-pink-50 text-pink-900 border border-pink-300'
                }`}
              >
                <span>
                  {orderFeedback === 'correct'
                    ? 'Chính xác tuyệt đối! (+15 XP)'
                    : `Chưa đúng thứ tự. Gợi ý bắt đầu bằng "${activeOrderItem.words[0]} ${activeOrderItem.words[1]}..."`}
                </span>
                {orderFeedback === 'correct' && (
                  <button
                    type="button"
                    onClick={() =>
                      speakPracticePhrase(activeOrderItem.targetSentence, { accent: 'US' })
                    }
                    className="inline-flex items-center gap-1 text-purple-700 hover:underline"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Hear</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setChosenWordIndices([]);
                  setOrderFeedback(null);
                }}
                className="h-9 px-3.5 rounded-xl border border-charcoal-300 bg-white text-xs font-semibold text-charcoal-700 hover:bg-charcoal-100"
              >
                Clear Tray
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCheckOrder}
                  disabled={chosenWordIndices.length === 0}
                  className="h-9 px-4 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                >
                  Check Sentence
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderIdx((i) => i + 1);
                    setOrderSeed((s) => s + 1);
                    setChosenWordIndices([]);
                    setOrderFeedback(null);
                  }}
                  className="h-9 px-4 rounded-xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. VOCABULARY PAIRS GAME */}
        {subTab === 'pairs' && (
          <div className="max-w-3xl mx-auto rounded-3xl border border-purple-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-charcoal-950">
                  Collocation Matching Pairs
                </h3>
                <p className="text-xs text-charcoal-600">
                  Click one English collocation on the left, then its Vietnamese meaning on
                  the right.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs tabular-nums">
                <span className="font-semibold text-purple-700">
                  Matched {matchedPairIds.size}/{pairSubset.length}
                </span>
                <span className="text-charcoal-500">Mistakes: {pairMistakes}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPairSeed((s) => s + 3);
                    setMatchedPairIds(new Set());
                    setSelectedLeftId(null);
                    setPairMistakes(0);
                    setPairRoundRewarded(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-charcoal-300 px-2.5 py-1 font-semibold text-charcoal-700 hover:bg-charcoal-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Left Column: English + IPA */}
              <div className="space-y-2">
                {pairSubset.map((item) => {
                  const matched = matchedPairIds.has(item.id);
                  const selected = selectedLeftId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched}
                      onClick={() => setSelectedLeftId(item.id)}
                      className={`w-full text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                        matched
                          ? 'border-purple-200 bg-purple-50 text-purple-400 cursor-default'
                          : selected
                            ? 'border-pink-500 bg-pink-50 text-pink-950'
                            : 'border-charcoal-200 bg-white text-charcoal-950 hover:border-purple-400'
                      }`}
                    >
                      <div className="text-xs font-bold">{item.english}</div>
                      <div className="ipa text-[11px] opacity-75">{item.ipa}</div>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Vietnamese Meaning */}
              <div className="space-y-2">
                {shuffledRightPairs.map((item) => {
                  const matched = matchedPairIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched || !selectedLeftId}
                      onClick={() => handlePickRightPair(item.id)}
                      className={`w-full text-left rounded-xl border px-3.5 py-3 text-xs font-semibold transition-colors ${
                        matched
                          ? 'border-purple-200 bg-purple-50 text-purple-400 cursor-default'
                          : selectedLeftId
                            ? 'border-purple-300 bg-charcoal-50 text-charcoal-950 hover:bg-purple-100'
                            : 'border-charcoal-200 bg-charcoal-50 text-charcoal-600'
                      }`}
                    >
                      {item.vietnamese}
                    </button>
                  );
                })}
              </div>
            </div>

            {matchedPairIds.size === pairSubset.length && (
              <div className="rounded-xl border border-purple-300 bg-purple-50 px-4 py-3 text-xs font-semibold text-purple-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-purple-600" />
                <span>
                  Hoàn thành vòng ghép collocation (+20 XP)! Nhấn Reset để luyện lại.
                </span>
              </div>
            )}
          </div>
        )}

        {/* 5. WORD SCRAMBLE GAME */}
        {subTab === 'scramble' && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-purple-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between text-xs text-charcoal-600">
              <span className="font-semibold text-purple-700">
                Word Scramble · CEFR {activeScrambleItem.level}
              </span>
              <span className="tabular-nums">
                {(scrambleIdx % WORD_SCRAMBLE_ITEMS.length) + 1}/
                {WORD_SCRAMBLE_ITEMS.length}
              </span>
            </div>

            <div className="rounded-xl bg-purple-50 border border-purple-200/80 px-4 py-3 space-y-1 text-xs">
              <p className="font-semibold text-purple-950">
                Nghĩa tiếng Việt: {activeScrambleItem.meaningVi}
              </p>
              <p className="text-purple-800">
                Gợi ý ngữ cảnh: {activeScrambleItem.hint} ·{' '}
                <span className="ipa">{activeScrambleItem.ipa}</span>
              </p>
            </div>

            {/* Letter Tray */}
            <div className="min-h-[60px] rounded-2xl border-2 border-dashed border-charcoal-300 bg-charcoal-50 p-3 flex flex-wrap items-center justify-center gap-2">
              {scramblePickedIndices.length === 0 ? (
                <span className="text-xs text-charcoal-400">
                  Tap the scrambled letter tiles below to spell the target word...
                </span>
              ) : (
                scramblePickedIndices.map((tileIdx, pos) => (
                  <button
                    key={`${tileIdx}-${pos}`}
                    type="button"
                    onClick={() => {
                      setScramblePickedIndices((prev) => prev.filter((_, i) => i !== pos));
                      setScrambleFeedback(null);
                    }}
                    className="h-10 w-10 rounded-xl bg-purple-600 text-sm font-bold uppercase text-white hover:bg-pink-600 transition-colors"
                  >
                    {scrambledLetters[tileIdx]?.ch}
                  </button>
                ))
              )}
            </div>

            {/* Letter Bank */}
            <div className="flex flex-wrap justify-center gap-2">
              {scrambledLetters.map((tile, tileIdx) => {
                const used = scramblePickedIndices.includes(tileIdx);
                return (
                  <button
                    key={`${tile.ch}-${tileIdx}`}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      setScramblePickedIndices((prev) => [...prev, tileIdx]);
                      setScrambleFeedback(null);
                    }}
                    className={`h-10 w-10 rounded-xl border text-sm font-bold uppercase transition-colors ${
                      used
                        ? 'border-charcoal-200 bg-charcoal-100 text-charcoal-400 cursor-default'
                        : 'border-charcoal-300 bg-white text-charcoal-950 hover:border-purple-500 hover:bg-purple-50'
                    }`}
                  >
                    {tile.ch}
                  </button>
                );
              })}
            </div>

            {scrambleFeedback && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
                  scrambleFeedback === 'correct'
                    ? 'bg-purple-50 text-purple-900 border border-purple-300'
                    : 'bg-pink-50 text-pink-900 border border-pink-300'
                }`}
              >
                <span>
                  {scrambleFeedback === 'correct'
                    ? `Chính xác! "${activeScrambleItem.word}" (+15 XP)`
                    : `Chưa đúng ("${builtScrambleWord}"). Nhấn vào chữ cái để thử lại!`}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setScramblePickedIndices([]);
                  setScrambleFeedback(null);
                }}
                className="h-9 px-3.5 rounded-xl border border-charcoal-300 bg-white text-xs font-semibold text-charcoal-700 hover:bg-charcoal-100"
              >
                Clear Letters
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCheckScramble}
                  disabled={scramblePickedIndices.length === 0}
                  className="h-9 px-4 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-40"
                >
                  Check Word
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScrambleIdx((i) => i + 1);
                    setScramblePickedIndices([]);
                    setScrambleFeedback(null);
                  }}
                  className="h-9 px-4 rounded-xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700"
                >
                  Next Word
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 6. FILL-IN-THE-BLANK GRAMMAR TRAP DRILL */}
        {subTab === 'fillblank' && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-purple-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between text-xs text-charcoal-600">
              <span className="font-semibold text-purple-700">
                Fill in the Blank · CEFR {activeFillItem.level} ·{' '}
                {activeFillItem.category.replace(/_/g, ' ')}
              </span>
              <span className="tabular-nums">
                {(fillIdx % FILL_BLANK_ITEMS.length) + 1}/{FILL_BLANK_ITEMS.length}
              </span>
            </div>

            <div className="rounded-2xl border border-charcoal-200 bg-charcoal-50 p-5 text-base sm:text-lg font-semibold text-charcoal-950 leading-relaxed">
              {activeFillItem.sentenceBefore}{' '}
              <span
                className={`inline-block min-w-[84px] text-center rounded-xl border-b-2 px-3 py-0.5 mx-1 ${
                  pickedFillOption
                    ? isFillCorrect
                      ? 'border-purple-600 bg-purple-100 text-purple-900'
                      : 'border-pink-600 bg-pink-100 text-pink-900'
                    : 'border-purple-400 bg-white text-purple-600'
                }`}
              >
                {pickedFillOption ?? '______'}
              </span>{' '}
              {activeFillItem.sentenceAfter}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {activeFillItem.options.map((opt) => {
                const selected = pickedFillOption === opt;
                const correct = opt === activeFillItem.correctOption;
                let style =
                  'border-charcoal-200 bg-white text-charcoal-900 hover:border-purple-400 hover:bg-purple-50';
                if (selected && correct) {
                  style = 'border-purple-600 bg-purple-600 text-white';
                } else if (selected && !correct) {
                  style = 'border-pink-500 bg-pink-100 text-pink-900';
                } else if (pickedFillOption && correct && isFillCorrect) {
                  style = 'border-purple-600 bg-purple-600 text-white';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handlePickFillOption(opt)}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {pickedFillOption && (
              <div
                className={`rounded-2xl border p-4 space-y-1.5 text-xs ${
                  isFillCorrect
                    ? 'border-purple-300 bg-purple-50 text-purple-950'
                    : 'border-pink-300 bg-pink-50 text-pink-950'
                }`}
              >
                <p className="font-bold">
                  {isFillCorrect
                    ? `Chính xác! "${activeFillItem.correctOption}" (+15 XP)`
                    : 'Chưa chuẩn rồi — hãy chú ý bẫy ngữ pháp Việt-Anh và chọn lại.'}
                </p>
                {isFillCorrect && <p>{activeFillItem.explanationVi}</p>}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFillIdx((i) => i + 1);
                  setPickedFillOption(null);
                }}
                className="h-9 px-4 rounded-xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700"
              >
                Next Question
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
