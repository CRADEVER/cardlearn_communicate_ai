'use client';

import { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Layers,
  RotateCw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  DICTIONARY_ENTRIES,
  lookupWordOffline,
  type DictionaryEntry,
} from '@/src/data/learningContent';
import {
  getDueSm2Cards,
  reviewSm2Card,
  type Sm2Card,
  type Sm2Rating,
} from '@/src/services/learningEngine';
import { speakPracticePhrase } from '@/src/services/speechService';

interface VocabularyDeckViewProps {
  cards: Sm2Card[];
  onReviewCard: (cardId: string, rating: Sm2Rating) => void;
  onAddEntryToDeck: (entry: DictionaryEntry) => void;
}

const RATING_BUTTONS: Array<{
  rating: Sm2Rating;
  label: string;
  subLabel: string;
  style: string;
}> = [
  {
    rating: 1,
    label: 'Again',
    subLabel: '10m',
    style: 'border-pink-300 bg-pink-50 text-pink-900 hover:bg-pink-100',
  },
  {
    rating: 2,
    label: 'Hard',
    subLabel: 'Short',
    style: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
  },
  {
    rating: 3,
    label: 'Good',
    subLabel: 'Standard',
    style: 'border-purple-300 bg-purple-50 text-purple-900 hover:bg-purple-100',
  },
  {
    rating: 4,
    label: 'Easy',
    subLabel: 'Boost',
    style: 'border-charcoal-800 bg-charcoal-900 text-white hover:bg-purple-700',
  },
];

export default function VocabularyDeckView({
  cards,
  onReviewCard,
  onAddEntryToDeck,
}: VocabularyDeckViewProps) {
  const [subTab, setSubTab] = useState<'flashcards' | 'dictionary'>('flashcards');
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [enrichedEntry, setEnrichedEntry] = useState<DictionaryEntry | null>(null);
  const [isEnriching, setIsEnriching] = useState(false);

  const dueCards = useMemo(() => getDueSm2Cards(cards), [cards]);
  const activeQueue = practiceAllMode ? cards : dueCards;
  const currentCard =
    activeQueue.length > 0 ? activeQueue[cardIndex % activeQueue.length] : null;

  const masteredCount = useMemo(
    () => cards.filter((c) => c.intervalDays >= 21).length,
    [cards]
  );

  const savedWordSet = useMemo(
    () => new Set(cards.map((c) => c.word.toLowerCase())),
    [cards]
  );

  const filteredDictionary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DICTIONARY_ENTRIES;
    const matches = DICTIONARY_ENTRIES.filter(
      (e) =>
        e.word.toLowerCase().includes(q) ||
        e.meaningVi.toLowerCase().includes(q) ||
        e.collocations.some((c) => c.toLowerCase().includes(q))
    );
    if (matches.length > 0) return matches;
    return [lookupWordOffline(q)];
  }, [searchQuery]);

  const handleRateCurrent = (rating: Sm2Rating) => {
    if (!currentCard) return;
    onReviewCard(currentCard.id, rating);
    setIsFlipped(false);
    setCardIndex((prev) => (practiceAllMode ? prev + 1 : 0));
  };

  const handleEnrichSearchWord = async () => {
    const target = searchQuery.trim();
    if (!target) return;
    setIsEnriching(true);
    try {
      const res = await fetch('/api/learning-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dictionary', word: target }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        entry?: Partial<DictionaryEntry>;
      };
      if (res.ok && !data.fallback && data.entry) {
        const offline = lookupWordOffline(target);
        setEnrichedEntry({
          ...offline,
          ...data.entry,
          id: `ai-dict-${target.toLowerCase().replace(/\s+/g, '-')}`,
          collocations: Array.isArray(data.entry.collocations)
            ? data.entry.collocations
            : offline.collocations,
        });
      } else {
        setEnrichedEntry(lookupWordOffline(target));
      }
    } catch {
      setEnrichedEntry(lookupWordOffline(target));
    } finally {
      setIsEnriching(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-purple-500/30 bg-charcoal-50 overflow-hidden shadow-xl">
      {/* Top Toolbar */}
      <div className="px-4 py-3 border-b border-charcoal-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('flashcards')}
            className={`inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              subTab === 'flashcards'
                ? 'bg-purple-600 text-white'
                : 'border border-charcoal-200 bg-charcoal-50 text-charcoal-700 hover:border-purple-300'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>SM-2 Flashcards ({dueCards.length} due)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('dictionary')}
            className={`inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              subTab === 'dictionary'
                ? 'bg-purple-600 text-white'
                : 'border border-charcoal-200 bg-charcoal-50 text-charcoal-700 hover:border-purple-300'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Bilingual Dictionary ({DICTIONARY_ENTRIES.length}+)</span>
          </button>
        </div>

        <p className="text-xs font-medium text-charcoal-600 tabular-nums">
          Deck: {cards.length} cards · Due: {dueCards.length} · Mastered: {masteredCount}
        </p>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6">
        {subTab === 'flashcards' ? (
          <div className="max-w-2xl mx-auto space-y-4">
            {currentCard ? (
              <>
                <div className="flex items-center justify-between text-xs text-charcoal-600">
                  <span>
                    Mode: {practiceAllMode ? 'All Cards Review' : 'Due Today (SM-2)'} · CEFR{' '}
                    {currentCard.level}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeAllMode((v) => !v);
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className="font-semibold text-purple-700 hover:underline"
                  >
                    {practiceAllMode ? 'Switch to Due Only' : 'Review All Cards'}
                  </button>
                </div>

                {/* Flashcard */}
                <div className="rounded-3xl border border-purple-300/60 bg-white p-6 sm:p-8 shadow-md space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-600">
                        {currentCard.pos} · Streak {currentCard.repetitions} · Interval{' '}
                        {currentCard.intervalDays}d
                      </p>
                      <h3 className="mt-1 text-2xl sm:text-3xl font-bold text-charcoal-950 tracking-tight">
                        {currentCard.word}
                      </h3>
                      <p className="ipa mt-1 text-sm text-pink-600">{currentCard.ipa}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(currentCard.word, { accent: 'US', speed: 0.95 })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-purple-200 bg-purple-50 px-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>US</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speakPracticePhrase(currentCard.word, { accent: 'UK', speed: 0.95 })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-pink-200 bg-pink-50 px-2.5 text-xs font-semibold text-pink-800 hover:bg-pink-100"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>UK</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-charcoal-200 bg-charcoal-50 px-4 py-3">
                    <p className="text-sm text-charcoal-900 leading-relaxed">
                      &ldquo;{currentCard.exampleEn}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakPracticePhrase(currentCard.exampleEn, {
                          accent: 'US',
                          speed: 0.95,
                        })
                      }
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:underline"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Hear Example Sentence</span>
                    </button>
                  </div>

                  {!isFlipped ? (
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-2xl bg-charcoal-900 text-xs font-semibold text-white hover:bg-purple-700 transition-colors"
                    >
                      <RotateCw className="h-4 w-4" />
                      <span>Show Meaning &amp; Vietnamese Trap Note</span>
                    </button>
                  ) : (
                    <div className="space-y-4 pt-2 border-t border-charcoal-200">
                      <div>
                        <p className="text-[11px] font-semibold text-purple-700">
                          Nghĩa tiếng Việt
                        </p>
                        <p className="mt-0.5 text-base font-semibold text-charcoal-950">
                          {currentCard.meaningVi}
                        </p>
                        <p className="mt-1 text-xs text-charcoal-600">
                          {currentCard.exampleVi}
                        </p>
                      </div>

                      {currentCard.vnTrapNote && (
                        <div className="rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs text-pink-950">
                          <span className="font-semibold">Lưu ý người Việt:</span>{' '}
                          {currentCard.vnTrapNote}
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {RATING_BUTTONS.map((btn) => {
                          const preview = reviewSm2Card(currentCard, btn.rating);
                          const previewDays =
                            preview.intervalDays === 0
                              ? '<10m'
                              : `${preview.intervalDays}d`;
                          return (
                            <button
                              key={btn.rating}
                              type="button"
                              onClick={() => handleRateCurrent(btn.rating)}
                              className={`rounded-xl border px-3 py-2 text-center transition-colors ${btn.style}`}
                            >
                              <div className="text-xs font-bold">{btn.label}</div>
                              <div className="text-[11px] opacity-80 tabular-nums">
                                {previewDays}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="rounded-3xl border border-purple-200 bg-white p-8 text-center space-y-3 shadow-sm">
                <h3 className="text-lg font-bold text-charcoal-950">
                  All Due SM-2 Cards Complete
                </h3>
                <p className="text-xs text-charcoal-600">
                  Bạn đã hoàn thành toàn bộ thẻ đến hạn hôm nay. Có thể bấm từ bất kỳ trong
                  Roleplay hoặc tra từ điển để thêm thẻ mới!
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeAllMode(true);
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className="h-9 px-4 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-700"
                  >
                    Practice All {cards.length} Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('dictionary')}
                    className="h-9 px-4 rounded-xl border border-charcoal-300 bg-white text-xs font-semibold text-charcoal-800 hover:bg-charcoal-100"
                  >
                    Open Dictionary
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Dictionary Search Bar */}
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setEnrichedEntry(null);
                  }}
                  placeholder="Search English word, collocation, or Vietnamese meaning..."
                  className="w-full h-10 rounded-xl border border-charcoal-300 bg-white pl-9 pr-3 text-xs text-charcoal-900 placeholder:text-charcoal-400 focus:border-purple-500 focus:outline-none"
                />
              </div>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => void handleEnrichSearchWord()}
                  disabled={isEnriching}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-charcoal-900 px-4 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-pink-400" />
                  <span>{isEnriching ? 'Enriching…' : 'AI Lookup'}</span>
                </button>
              )}
            </div>

            {enrichedEntry && (
              <div className="rounded-2xl border border-pink-300 bg-white p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-bold text-charcoal-950">
                      {enrichedEntry.word}
                    </span>
                    <span className="ml-2 ipa text-xs text-pink-600">
                      {enrichedEntry.ipa}
                    </span>
                    <span className="ml-2 text-xs text-charcoal-500">
                      {enrichedEntry.pos} · {enrichedEntry.level}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddEntryToDeck(enrichedEntry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-purple-600 px-3 text-xs font-semibold text-white hover:bg-purple-700"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Add to SM-2</span>
                  </button>
                </div>
                <p className="text-xs font-medium text-charcoal-900">
                  {enrichedEntry.meaningVi}
                </p>
                <p className="text-xs text-charcoal-600">
                  &ldquo;{enrichedEntry.exampleEn}&rdquo; — {enrichedEntry.exampleVi}
                </p>
              </div>
            )}

            {/* Dictionary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredDictionary.map((entry) => {
                const isSaved = savedWordSet.has(entry.word.toLowerCase());
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-charcoal-200 bg-white p-4 flex flex-col justify-between gap-3 shadow-sm"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-charcoal-950">
                              {entry.word}
                            </h4>
                            <span className="ipa text-xs text-pink-600">{entry.ipa}</span>
                          </div>
                          <p className="text-[11px] text-charcoal-500">
                            {entry.pos} · CEFR {entry.level}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              speakPracticePhrase(entry.word, { accent: 'US' })
                            }
                            className="rounded-lg border border-charcoal-200 px-2 py-0.5 text-[11px] font-semibold text-charcoal-700 hover:border-purple-300"
                          >
                            US
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              speakPracticePhrase(entry.word, { accent: 'UK' })
                            }
                            className="rounded-lg border border-charcoal-200 px-2 py-0.5 text-[11px] font-semibold text-charcoal-700 hover:border-pink-300"
                          >
                            UK
                          </button>
                        </div>
                      </div>

                      <p className="text-xs font-semibold text-charcoal-900">
                        {entry.meaningVi}
                      </p>
                      <p className="text-xs text-charcoal-600 leading-relaxed">
                        &ldquo;{entry.exampleEn}&rdquo;
                      </p>
                      {entry.collocations.length > 0 && (
                        <p className="text-[11px] text-purple-800">
                          Collocations: {entry.collocations.join(' · ')}
                        </p>
                      )}
                      {entry.vnTrapNote && (
                        <p className="text-[11px] text-pink-800 bg-pink-50 rounded-lg px-2.5 py-1.5">
                          VN Tip: {entry.vnTrapNote}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddEntryToDeck(entry)}
                      disabled={isSaved}
                      className={`h-8 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isSaved
                          ? 'border border-purple-200 bg-purple-50 text-purple-700 cursor-default'
                          : 'bg-charcoal-900 text-white hover:bg-purple-600'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          <span>In SM-2 Deck</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          <span>Add to SM-2 Deck</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
