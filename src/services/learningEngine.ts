import {
  DICTIONARY_ENTRIES,
  lookupWordOffline,
  PHONEME_COACH_RULES,
  PLACEMENT_QUESTIONS,
  type CefrLevel,
  type DictionaryEntry,
} from '../data/learningContent';
import type { AgentA2InlineError } from './agentA2';
import type { VietnameseErrorStat } from '../../types/workspace';

export type Sm2Rating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export interface Sm2Card {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  level: CefrLevel;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  vnTrapNote?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  lastReviewedAt?: number;
}

export type WordMatchStatus = 'correct' | 'close' | 'omitted';

export interface WordPronunciationFeedback {
  expected: string;
  heard: string | null;
  ipa: string;
  score: number;
  status: WordMatchStatus;
  tip?: string;
}

export interface PronunciationAssessmentResult {
  overallScore: number;
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  prosodyScore: number;
  expectedText: string;
  spokenText: string;
  words: WordPronunciationFeedback[];
  weakWords: string[];
  vietnameseCoachSummary: string;
}

export interface PlacementResult {
  level: CefrLevel;
  scorePct: number;
  correctCount: number;
  totalCount: number;
  weakestSkill: string;
  recommendedScenarioId: string;
  summaryVi: string;
}

export interface WeakWordStat {
  word: string;
  attempts: number;
  lastScore: number;
  ipa: string;
}

export interface MistakeEntry {
  id: string;
  category: string;
  original: string;
  correction: string;
  explanationVi: string;
  source: 'roleplay' | 'writing';
  reviewed: boolean;
  createdAt: number;
}

export interface PracticeHistoryEntry {
  id: string;
  sentence: string;
  overallScore: number;
  timestamp: number;
}

export interface LearningProgressState {
  cefrLevel: CefrLevel;
  xp: number;
  dailyGoalXp: number;
  xpByDate: Record<string, number>;
  streakDays: number;
  lastActiveDate: string | null;
  activityByDate: Record<string, number>;
  cards: Sm2Card[];
  pronunciationHistory: PracticeHistoryEntry[];
  weakWords: Record<string, WeakWordStat>;
  errorMastery: Record<string, { encounters: number; practiced: number }>;
  mistakes: MistakeEntry[];
  mySentences: string[];
  completedScenarioIds: string[];
  gamesCompleted: number;
  writingReviewsCompleted: number;
  placementScorePct: number | null;
}

const STORAGE_KEY = 'cradlearn_learning_progress_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export function getIsoDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function createSm2CardFromEntry(
  entry: DictionaryEntry,
  now = Date.now()
): Sm2Card {
  return {
    id: entry.id,
    word: entry.word,
    ipa: entry.ipa,
    pos: entry.pos,
    level: entry.level,
    meaningVi: entry.meaningVi,
    exampleEn: entry.exampleEn,
    exampleVi: entry.exampleVi,
    vnTrapNote: entry.vnTrapNote,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewAt: now,
  };
}

/**
 * Standard SuperMemo-2 (SM-2) spaced repetition update.
 * Ratings: 1 (Again), 2 (Hard), 3 (Good), 4 (Easy).
 */
export function reviewSm2Card(
  card: Sm2Card,
  rating: Sm2Rating,
  now = Date.now()
): Sm2Card {
  // Map 1..4 button ratings to SM-2 0..5 quality scale (Again=1, Hard=3, Good=4, Easy=5)
  const q = rating === 1 ? 1 : rating === 2 ? 3 : rating === 3 ? 4 : 5;

  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let lapses = card.lapses;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * card.easeFactor);
    }
    if (rating === 2) {
      intervalDays = Math.max(1, Math.round(intervalDays * 0.75));
    } else if (rating === 4) {
      intervalDays = Math.max(2, Math.round(intervalDays * 1.3));
    }
    repetitions += 1;
  }

  const efDelta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const easeFactor = Math.max(
    1.3,
    Number((card.easeFactor + efDelta).toFixed(2))
  );

  const nextReviewAt =
    intervalDays === 0 ? now + 10 * 60 * 1000 : now + intervalDays * DAY_MS;

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    nextReviewAt,
    lastReviewedAt: now,
  };
}

export function getDueSm2Cards(cards: Sm2Card[], now = Date.now()): Sm2Card[] {
  return [...cards]
    .filter((c) => c.nextReviewAt <= now)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

function normalizeWordToken(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9']/g, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function buildVietnamesePhoneticTip(expectedWord: string, heardWord: string | null): string | undefined {
  const w = expectedWord.toLowerCase();
  if (!heardWord) {
    if (/(ed|s|z|t|d|k|p)$/.test(w)) {
      return `Nhớ bật rõ âm cuối của "${expectedWord}" (người Việt dễ nuốt âm cuối).`;
    }
    return `Từ "${expectedWord}" bị bỏ sót hoặc nói quá nhanh.`;
  }
  if (w.includes('th')) {
    return `Đặt đầu lưỡi nhẹ giữa hai răng khi đọc âm "th" trong "${expectedWord}".`;
  }
  if (/(ed|s|ts|ds|st)$/.test(w) && !/(ed|s|t|d)$/.test(heardWord)) {
    return `Thiếu phụ âm cuối ở "${expectedWord}" (nghe gần giống "${heardWord}").`;
  }
  if (w !== heardWord) {
    return `Nghe gần giống "${heardWord}" — chậm lại ở nguyên âm và trọng âm của "${expectedWord}".`;
  }
  return undefined;
}

/**
 * Word-by-word + multi-pillar pronunciation evaluator inspired by OpenPronounce & Echoic.
 */
export function assessPronunciation(
  expectedText: string,
  spokenText: string,
  alternatives: Array<{ transcript: string; confidence?: number }> = []
): PronunciationAssessmentResult {
  const expectedWords = expectedText
    .trim()
    .split(/\s+/)
    .filter((w) => normalizeWordToken(w).length > 0);
  const spokenWords = spokenText
    .trim()
    .split(/\s+/)
    .map(normalizeWordToken)
    .filter(Boolean);

  if (expectedWords.length === 0) {
    return {
      overallScore: 0,
      accuracyScore: 0,
      fluencyScore: 0,
      completenessScore: 0,
      prosodyScore: 0,
      expectedText,
      spokenText,
      words: [],
      weakWords: [],
      vietnameseCoachSummary: 'Chưa có câu mẫu để chấm phát âm.',
    };
  }

  // Also collect all tokens from ASR alternatives to detect near-miss phonetic confusion
  const altTokens = new Set<string>(
    alternatives.flatMap((a) =>
      a.transcript
        .toLowerCase()
        .split(/\s+/)
        .map(normalizeWordToken)
        .filter(Boolean)
    )
  );

  // Align expected words against spoken words using greedy windowed match + edit distance
  let spokenCursor = 0;
  const wordFeedback: WordPronunciationFeedback[] = [];

  for (const rawExp of expectedWords) {
    const cleanExp = normalizeWordToken(rawExp);
    const entry = lookupWordOffline(cleanExp);
    const ipa = entry.ipa;

    if (spokenCursor >= spokenWords.length) {
      wordFeedback.push({
        expected: rawExp,
        heard: null,
        ipa,
        score: 0,
        status: 'omitted',
        tip: buildVietnamesePhoneticTip(cleanExp, null),
      });
      continue;
    }

    // Look ahead up to 2 tokens to absorb accidental insertions
    let bestIdx = -1;
    let bestDist = Infinity;
    const lookaheadLimit = Math.min(spokenWords.length, spokenCursor + 3);
    for (let j = spokenCursor; j < lookaheadLimit; j++) {
      const cand = spokenWords[j];
      const dist = levenshtein(cleanExp, cand);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = j;
      }
      if (dist === 0) break;
    }

    const maxLen = Math.max(cleanExp.length, spokenWords[bestIdx]?.length ?? 1, 1);
    const similarity = 1 - bestDist / maxLen;

    if (bestDist === 0) {
      // Check if ASR primary matched, or had hesitation in alternatives
      const score = spokenCursor === bestIdx ? 96 : 90;
      wordFeedback.push({
        expected: rawExp,
        heard: spokenWords[bestIdx],
        ipa,
        score,
        status: 'correct',
      });
      spokenCursor = bestIdx + 1;
    } else if (similarity >= 0.45 || altTokens.has(cleanExp)) {
      const heardTok = altTokens.has(cleanExp) && spokenWords[bestIdx] !== cleanExp
        ? spokenWords[bestIdx]
        : spokenWords[bestIdx];
      const score = Math.max(48, Math.min(82, Math.round(similarity * 92)));
      wordFeedback.push({
        expected: rawExp,
        heard: heardTok ?? null,
        ipa,
        score,
        status: 'close',
        tip: buildVietnamesePhoneticTip(cleanExp, heardTok ?? null),
      });
      spokenCursor = bestIdx + 1;
    } else {
      wordFeedback.push({
        expected: rawExp,
        heard: null,
        ipa,
        score: 18,
        status: 'omitted',
        tip: buildVietnamesePhoneticTip(cleanExp, null),
      });
    }
  }

  const matchedCount = wordFeedback.filter((w) => w.status === 'correct').length;
  const closeCount = wordFeedback.filter((w) => w.status === 'close').length;
  const accuracyScore = Math.round(
    wordFeedback.reduce((acc, w) => acc + w.score, 0) / expectedWords.length
  );
  const completenessScore = Math.round(
    ((matchedCount + closeCount * 0.65) / expectedWords.length) * 100
  );

  // Fluency penalizes large length discrepancies or excessive omissions
  const lengthRatio =
    spokenWords.length === 0
      ? 0
      : 1 - Math.min(0.6, Math.abs(spokenWords.length - expectedWords.length) / expectedWords.length);
  const fluencyScore = Math.max(
    0,
    Math.min(100, Math.round(completenessScore * 0.55 + lengthRatio * 45))
  );
  const prosodyScore = Math.max(
    0,
    Math.min(100, Math.round(accuracyScore * 0.5 + fluencyScore * 0.5))
  );
  const overallScore = Math.round(
    accuracyScore * 0.45 + completenessScore * 0.3 + fluencyScore * 0.25
  );

  const weakWords = wordFeedback
    .filter((w) => w.score < 80)
    .map((w) => normalizeWordToken(w.expected))
    .filter(Boolean);

  const vietnameseCoachSummary =
    overallScore >= 88
      ? `Phát âm rất rõ (${overallScore}/100)! Độ chính xác và độ trôi chảy tự nhiên.`
      : weakWords.length > 0
        ? `Điểm ${overallScore}/100. Hãy chú ý bật rõ các từ: ${weakWords.slice(0, 4).join(', ')} (xem mẹo IPA bên dưới và thử chế độ So sánh A/B).`
        : `Điểm ${overallScore}/100. Hãy nói trọn câu đều nhịp hơn để tăng điểm Completeness.`;

  return {
    overallScore,
    accuracyScore,
    fluencyScore,
    completenessScore,
    prosodyScore,
    expectedText,
    spokenText,
    words: wordFeedback,
    weakWords,
    vietnameseCoachSummary,
  };
}

/**
 * Deterministic CEFR Placement Quiz scorer (inspired by FreeLingo).
 */
export function scorePlacementTest(answers: Record<string, number>): PlacementResult {
  let weightedSum = 0;
  let maxWeight = 0;
  let correctCount = 0;
  const skillStats: Record<string, { right: number; total: number }> = {};

  for (const q of PLACEMENT_QUESTIONS) {
    maxWeight += q.levelWeight;
    if (!skillStats[q.skill]) skillStats[q.skill] = { right: 0, total: 0 };
    skillStats[q.skill].total += 1;

    if (answers[q.id] === q.correctIndex) {
      weightedSum += q.levelWeight;
      correctCount += 1;
      skillStats[q.skill].right += 1;
    }
  }

  const scorePct = Math.round((weightedSum / Math.max(1, maxWeight)) * 100);
  const level: CefrLevel =
    scorePct >= 88
      ? 'C1'
      : scorePct >= 72
        ? 'B2'
        : scorePct >= 52
          ? 'B1'
          : scorePct >= 32
            ? 'A2'
            : 'A1';

  let weakestSkill = 'grammar';
  let lowestRate = 2;
  for (const [skill, stat] of Object.entries(skillStats)) {
    const rate = stat.right / Math.max(1, stat.total);
    if (rate < lowestRate) {
      lowestRate = rate;
      weakestSkill = skill;
    }
  }

  const recommendedScenarioId =
    level === 'C1'
      ? 'ielts_part3_tech_education'
      : level === 'B2'
        ? 'ielts_part2_person_helped'
        : level === 'B1'
          ? 'school_science_project'
          : 'daily_ordering_food';

  const summaryVi = `Trình độ hiện tại: ${level} (${scorePct}% trọng số). Kỹ năng nên ưu tiên: ${weakestSkill.replace(/_/g, ' ')}.`;

  return {
    level,
    scorePct,
    correctCount,
    totalCount: PLACEMENT_QUESTIONS.length,
    weakestSkill,
    recommendedScenarioId,
    summaryVi,
  };
}

const DEFAULT_MY_SENTENCES = [
  'Could I get an iced latte with oat milk, please?',
  'Yesterday we tested our solar water filter prototype three times.',
  'Could you tell me where the nearest subway station is?',
];

export function createInitialProgressState(now = Date.now()): LearningProgressState {
  const starterCards = DICTIONARY_ENTRIES.slice(0, 12).map((entry) =>
    createSm2CardFromEntry(entry, now)
  );
  return {
    cefrLevel: 'A2',
    xp: 0,
    dailyGoalXp: 50,
    xpByDate: {},
    streakDays: 0,
    lastActiveDate: null,
    activityByDate: {},
    cards: starterCards,
    pronunciationHistory: [],
    weakWords: {},
    errorMastery: {},
    mistakes: [],
    mySentences: [...DEFAULT_MY_SENTENCES],
    completedScenarioIds: [],
    gamesCompleted: 0,
    writingReviewsCompleted: 0,
    placementScorePct: null,
  };
}

export function recordActivityAndXp(
  state: LearningProgressState,
  xpDelta: number,
  nowDate: Date = new Date()
): LearningProgressState {
  const todayKey = getIsoDateKey(nowDate);
  const yesterdayKey = getIsoDateKey(new Date(nowDate.getTime() - DAY_MS));
  const safeXp = Math.max(0, xpDelta);

  let streakDays = state.streakDays;
  if (state.lastActiveDate !== todayKey) {
    if (state.lastActiveDate === yesterdayKey) {
      streakDays = state.streakDays + 1;
    } else {
      streakDays = 1;
    }
  }

  return {
    ...state,
    xp: state.xp + safeXp,
    xpByDate: {
      ...state.xpByDate,
      [todayKey]: (state.xpByDate[todayKey] ?? 0) + safeXp,
    },
    streakDays,
    lastActiveDate: todayKey,
    activityByDate: {
      ...state.activityByDate,
      [todayKey]: (state.activityByDate[todayKey] ?? 0) + 1,
    },
  };
}

export function getTodayXp(
  xpByDate: Record<string, number>,
  nowDate: Date = new Date()
): number {
  const todayKey = getIsoDateKey(nowDate);
  return xpByDate[todayKey] ?? 0;
}

export interface WeeklyDayStripItem {
  dateKey: string;
  dayLabel: string;
  count: number;
  active: boolean;
  isToday: boolean;
}

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

/**
 * Builds a Monday-through-Sunday 7-day streak strip modeled after LexiLingo's StreakGoalStrip.
 */
export function getWeeklyActivityStrip(
  activityByDate: Record<string, number>,
  nowDate: Date = new Date()
): WeeklyDayStripItem[] {
  const todayKey = getIsoDateKey(nowDate);
  const utcDay = nowDate.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = (utcDay + 6) % 7;
  const mondayMs = nowDate.getTime() - daysSinceMonday * DAY_MS;

  return WEEKDAY_LABELS.map((dayLabel, idx) => {
    const d = new Date(mondayMs + idx * DAY_MS);
    const dateKey = getIsoDateKey(d);
    const count = activityByDate[dateKey] ?? 0;
    return {
      dateKey,
      dayLabel,
      count,
      active: count > 0,
      isToday: dateKey === todayKey,
    };
  });
}

export interface LearnerRankInfo {
  rank: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';
  nextRank: string | null;
  nextTargetXp: number | null;
  pctToNext: number;
}

const RANK_TIERS: Array<{
  rank: LearnerRankInfo['rank'];
  minXp: number;
}> = [
  { rank: 'Bronze', minXp: 0 },
  { rank: 'Silver', minXp: 150 },
  { rank: 'Gold', minXp: 450 },
  { rank: 'Platinum', minXp: 900 },
  { rank: 'Diamond', minXp: 1800 },
];

export function getLearnerRank(xp: number): LearnerRankInfo {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) idx = i;
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  if (!next) {
    return {
      rank: current.rank,
      nextRank: null,
      nextTargetXp: null,
      pctToNext: 100,
    };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const pctToNext = Math.min(
    100,
    Math.max(0, Math.round(((xp - current.minXp) / span) * 100))
  );
  return {
    rank: current.rank,
    nextRank: next.rank,
    nextTargetXp: next.minXp,
    pctToNext,
  };
}

export function addMistakesFromTurn(
  state: LearningProgressState,
  errors: AgentA2InlineError[],
  source: 'roleplay' | 'writing',
  now = Date.now()
): LearningProgressState {
  if (!errors || errors.length === 0) return state;

  const nextMistakes = [...state.mistakes];
  for (let i = 0; i < errors.length; i++) {
    const err = errors[i];
    const origNorm = err.span.trim().toLowerCase();
    const catNorm = err.category.trim().toLowerCase();
    if (!origNorm || !err.correction.trim()) continue;

    const alreadyLogged = nextMistakes.some(
      (m) =>
        !m.reviewed &&
        m.category.toLowerCase() === catNorm &&
        m.original.trim().toLowerCase() === origNorm
    );
    if (alreadyLogged) continue;

    nextMistakes.unshift({
      id: `err-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      category: err.category,
      original: err.span.trim(),
      correction: err.correction.trim(),
      explanationVi: err.reasonShort,
      source,
      reviewed: false,
      createdAt: now,
    });
  }

  return {
    ...state,
    mistakes: nextMistakes.slice(0, 80),
  };
}

export function toggleMistakeReviewed(
  state: LearningProgressState,
  mistakeId: string
): LearningProgressState {
  return {
    ...state,
    mistakes: state.mistakes.map((m) =>
      m.id === mistakeId ? { ...m, reviewed: !m.reviewed } : m
    ),
  };
}

export function deleteMistakeEntry(
  state: LearningProgressState,
  mistakeId: string
): LearningProgressState {
  return {
    ...state,
    mistakes: state.mistakes.filter((m) => m.id !== mistakeId),
  };
}

export function markScenarioCompleted(
  state: LearningProgressState,
  scenarioId: string
): LearningProgressState {
  if (state.completedScenarioIds.includes(scenarioId)) return state;
  return {
    ...state,
    completedScenarioIds: [...state.completedScenarioIds, scenarioId],
  };
}

export function saveCustomPracticeSentence(
  state: LearningProgressState,
  sentence: string
): LearningProgressState {
  const clean = sentence.trim();
  if (!clean) return state;
  if (state.mySentences.some((s) => s.toLowerCase() === clean.toLowerCase())) {
    return state;
  }
  return {
    ...state,
    mySentences: [clean, ...state.mySentences].slice(0, 30),
  };
}

export function deleteCustomPracticeSentence(
  state: LearningProgressState,
  sentence: string
): LearningProgressState {
  return {
    ...state,
    mySentences: state.mySentences.filter((s) => s !== sentence),
  };
}

export interface PhonemeArticulatoryTip {
  symbol: string;
  exampleWord: string;
  mouthTipVi: string;
}

/**
 * Matches plain-language articulatory tips for Vietnamese learners (inspired by PronunciationCoach).
 */
export function getPhonemeArticulatoryTips(
  wordOrSentence: string
): PhonemeArticulatoryTip[] {
  const words = wordOrSentence.split(/\s+/).filter(Boolean);
  const tips: PhonemeArticulatoryTip[] = [];
  const seenSymbols = new Set<string>();

  for (const rule of PHONEME_COACH_RULES) {
    const matchedWord = words.find((w) =>
      rule.pattern.test(w.replace(/[^a-zA-Z]/g, ''))
    );
    if (matchedWord && !seenSymbols.has(rule.symbol)) {
      seenSymbols.add(rule.symbol);
      tips.push({
        symbol: rule.symbol,
        exampleWord: matchedWord.replace(/[^a-zA-Z'-]/g, ''),
        mouthTipVi: rule.mouthTipVi,
      });
    }
  }
  return tips.slice(0, 4);
}

export function upsertCardIntoProgress(
  state: LearningProgressState,
  entry: DictionaryEntry,
  now = Date.now()
): LearningProgressState {
  const exists = state.cards.some(
    (c) => c.word.toLowerCase() === entry.word.toLowerCase()
  );
  if (exists) return state;
  return {
    ...state,
    cards: [createSm2CardFromEntry(entry, now), ...state.cards],
  };
}

export function syncErrorStatsIntoMastery(
  state: LearningProgressState,
  stats: VietnameseErrorStat[]
): LearningProgressState {
  if (stats.length === 0) return state;
  const nextMastery = { ...state.errorMastery };
  for (const s of stats) {
    const prev = nextMastery[s.category] ?? { encounters: 0, practiced: 0 };
    nextMastery[s.category] = {
      encounters: Math.max(prev.encounters, s.count),
      practiced: prev.practiced,
    };
  }
  return { ...state, errorMastery: nextMastery };
}

export function loadProgressFromStorage(): LearningProgressState {
  if (typeof window === 'undefined') return createInitialProgressState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgressState();
    const parsed = JSON.parse(raw) as Partial<LearningProgressState>;
    const base = createInitialProgressState();
    return {
      ...base,
      ...parsed,
      dailyGoalXp:
        typeof parsed.dailyGoalXp === 'number' && parsed.dailyGoalXp >= 10
          ? parsed.dailyGoalXp
          : base.dailyGoalXp,
      xpByDate: parsed.xpByDate ?? {},
      cards:
        Array.isArray(parsed.cards) && parsed.cards.length > 0
          ? parsed.cards
          : base.cards,
      activityByDate: parsed.activityByDate ?? {},
      pronunciationHistory: Array.isArray(parsed.pronunciationHistory)
        ? parsed.pronunciationHistory
        : [],
      weakWords: parsed.weakWords ?? {},
      errorMastery: parsed.errorMastery ?? {},
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      mySentences:
        Array.isArray(parsed.mySentences) && parsed.mySentences.length > 0
          ? parsed.mySentences
          : base.mySentences,
      completedScenarioIds: Array.isArray(parsed.completedScenarioIds)
        ? parsed.completedScenarioIds
        : [],
    };
  } catch {
    return createInitialProgressState();
  }
}

export function saveProgressToStorage(state: LearningProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
