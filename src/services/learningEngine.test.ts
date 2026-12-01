import assert from 'node:assert/strict';
import test from 'node:test';
import { DICTIONARY_ENTRIES, lookupWordOffline } from '../data/learningContent';
import {
  addMistakesFromTurn,
  assessPronunciation,
  createInitialProgressState,
  createSm2CardFromEntry,
  deleteCustomPracticeSentence,
  deleteMistakeEntry,
  getDueSm2Cards,
  getLearnerRank,
  getPhonemeArticulatoryTips,
  getTodayXp,
  getWeeklyActivityStrip,
  markScenarioCompleted,
  recordActivityAndXp,
  reviewSm2Card,
  saveCustomPracticeSentence,
  scorePlacementTest,
  syncErrorStatsIntoMastery,
  toggleMistakeReviewed,
  upsertCardIntoProgress,
} from './learningEngine';

test('SM-2 spaced repetition updates intervals, ease factor, and lapses accurately', () => {
  const now = new Date('2026-12-01T08:00:00Z').getTime();
  const card = createSm2CardFromEntry(DICTIONARY_ENTRIES[0], now);

  // First review: Good -> 1 day interval
  const afterGood1 = reviewSm2Card(card, 3, now);
  assert.equal(afterGood1.repetitions, 1);
  assert.equal(afterGood1.intervalDays, 1);
  assert.equal(afterGood1.lapses, 0);
  assert.ok(afterGood1.nextReviewAt > now);

  // Second review: Good -> 6 days interval
  const afterGood2 = reviewSm2Card(afterGood1, 3, now + 86400000);
  assert.equal(afterGood2.repetitions, 2);
  assert.equal(afterGood2.intervalDays, 6);

  // Third review: Easy -> interval > 6 days and easeFactor >= 1.3
  const afterEasy = reviewSm2Card(afterGood2, 4, now + 7 * 86400000);
  assert.equal(afterEasy.repetitions, 3);
  assert.ok(afterEasy.intervalDays > 6);
  assert.ok(afterEasy.easeFactor >= 1.3);

  // Lapse: Again -> repetitions reset to 0, lapses incremented
  const afterAgain = reviewSm2Card(afterEasy, 1, now + 20 * 86400000);
  assert.equal(afterAgain.repetitions, 0);
  assert.equal(afterAgain.intervalDays, 0);
  assert.equal(afterAgain.lapses, 1);
});

test('getDueSm2Cards returns cards whose nextReviewAt <= now sorted earliest first', () => {
  const now = 1_700_000_000_000;
  const c1 = { ...createSm2CardFromEntry(DICTIONARY_ENTRIES[0], now), nextReviewAt: now - 5000 };
  const c2 = { ...createSm2CardFromEntry(DICTIONARY_ENTRIES[1], now), nextReviewAt: now - 10000 };
  const c3 = { ...createSm2CardFromEntry(DICTIONARY_ENTRIES[2], now), nextReviewAt: now + 60_000 };

  const due = getDueSm2Cards([c1, c2, c3], now);
  assert.equal(due.length, 2);
  assert.equal(due[0].id, c2.id);
  assert.equal(due[1].id, c1.id);
});

test('assessPronunciation scores exact match highly and catches omitted/close words with VN tips', () => {
  const perfect = assessPronunciation(
    'Could I get an iced latte please?',
    'Could I get an iced latte please'
  );
  assert.ok(perfect.overallScore >= 90);
  assert.equal(perfect.weakWords.length, 0);

  const droppedEnding = assessPronunciation(
    'Yesterday we tested our solar filter prototype.',
    'Yesterday we test our solar'
  );
  assert.ok(droppedEnding.overallScore < 85);
  assert.ok(droppedEnding.words.some((w) => w.status === 'close' || w.status === 'omitted'));
  assert.ok(droppedEnding.weakWords.length >= 1);
  assert.ok(droppedEnding.words.some((w) => Boolean(w.tip)));
});

test('scorePlacementTest differentiates beginner vs advanced answers and recommends scenario', () => {
  const allWrong = scorePlacementTest({
    'pq-1': 0,
    'pq-2': 0,
    'pq-3': 0,
  });
  assert.equal(allWrong.level, 'A1');
  assert.equal(allWrong.correctCount, 0);
  assert.equal(allWrong.recommendedScenarioId, 'daily_ordering_food');

  const allRight = scorePlacementTest({
    'pq-1': 1,
    'pq-2': 2,
    'pq-3': 2,
    'pq-4': 1,
    'pq-5': 1,
    'pq-6': 2,
    'pq-7': 0,
    'pq-8': 1,
    'pq-9': 2,
    'pq-10': 0,
  });
  assert.equal(allRight.level, 'C1');
  assert.equal(allRight.scorePct, 100);
  assert.equal(allRight.recommendedScenarioId, 'ielts_part3_tech_education');
});

test('recordActivityAndXp tracks consecutive streaks, XP, cards, and error mastery cleanly', () => {
  const day1 = new Date('2026-12-01T10:00:00Z');
  const day2 = new Date('2026-12-02T10:00:00Z');
  const day4 = new Date('2026-12-04T10:00:00Z');

  let state = createInitialProgressState(day1.getTime());
  state = recordActivityAndXp(state, 20, day1);
  assert.equal(state.xp, 20);
  assert.equal(getTodayXp(state.xpByDate, day1), 20);
  assert.equal(state.streakDays, 1);

  state = recordActivityAndXp(state, 15, day2);
  assert.equal(state.xp, 35);
  assert.equal(state.streakDays, 2);

  // Skipped a day -> streak resets cleanly to 1
  state = recordActivityAndXp(state, 10, day4);
  assert.equal(state.xp, 45);
  assert.equal(state.streakDays, 1);

  const customWord = lookupWordOffline('receipt');
  assert.equal(customWord.word, 'receipt');
  assert.ok(customWord.ipa.includes('siːt'));

  const withCard = upsertCardIntoProgress(state, customWord, day4.getTime());
  assert.equal(withCard.cards.length, state.cards.length + 1);

  const synced = syncErrorStatsIntoMastery(withCard, [
    { category: 'missing_past_tense_marker', count: 3, example: '"go" → "went"' },
  ]);
  assert.equal(synced.errorMastery.missing_past_tense_marker.encounters, 3);
});

test('getWeeklyActivityStrip and getLearnerRank compute LexiLingo dashboard progress accurately', () => {
  const tuesday = new Date('2026-12-01T12:00:00Z'); // 2026-12-01 is Tuesday
  let state = createInitialProgressState(tuesday.getTime());
  state = recordActivityAndXp(state, 35, tuesday);

  const strip = getWeeklyActivityStrip(state.activityByDate, tuesday);
  assert.equal(strip.length, 7);
  assert.equal(strip[0].dayLabel, 'T2');
  assert.equal(strip[1].dayLabel, 'T3');
  assert.equal(strip[1].isToday, true);
  assert.equal(strip[1].active, true);
  assert.equal(strip[2].active, false);

  const bronze = getLearnerRank(60);
  assert.equal(bronze.rank, 'Bronze');
  assert.equal(bronze.nextRank, 'Silver');
  assert.equal(bronze.nextTargetXp, 150);

  const gold = getLearnerRank(500);
  assert.equal(gold.rank, 'Gold');
  assert.equal(gold.nextRank, 'Platinum');
});

test('Mistake Notebook, My Sentences, Scenario completion, and Phoneme tips work reliably', () => {
  let state = createInitialProgressState(1_700_000_000_000);
  state = addMistakesFromTurn(
    state,
    [
      {
        category: 'missing_past_tense_marker',
        span: 'Yesterday I go',
        correction: 'Yesterday I went',
        reasonShort: 'Cần dùng quá khứ đơn sau Yesterday.',
      },
    ],
    'roleplay',
    1_700_000_000_500
  );
  // Deduplicates identical unreviewed mistake
  state = addMistakesFromTurn(
    state,
    [
      {
        category: 'missing_past_tense_marker',
        span: 'Yesterday I go',
        correction: 'Yesterday I went',
        reasonShort: 'Cần dùng quá khứ đơn sau Yesterday.',
      },
    ],
    'roleplay',
    1_700_000_000_900
  );
  assert.equal(state.mistakes.length, 1);
  const id = state.mistakes[0].id;
  state = toggleMistakeReviewed(state, id);
  assert.equal(state.mistakes[0].reviewed, true);
  state = deleteMistakeEntry(state, id);
  assert.equal(state.mistakes.length, 0);

  const beforeLen = state.mySentences.length;
  state = saveCustomPracticeSentence(state, 'I enjoy practicing pronunciation every morning.');
  assert.equal(state.mySentences.length, beforeLen + 1);
  state = deleteCustomPracticeSentence(state, 'I enjoy practicing pronunciation every morning.');
  assert.equal(state.mySentences.length, beforeLen);

  state = markScenarioCompleted(state, 'daily_ordering_food');
  state = markScenarioCompleted(state, 'daily_ordering_food');
  assert.deepEqual(state.completedScenarioIds, ['daily_ordering_food']);

  const tips = getPhonemeArticulatoryTips('Thank you for tested prototype efficiency');
  assert.ok(tips.length >= 2);
});
