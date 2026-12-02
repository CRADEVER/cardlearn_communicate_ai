import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_EXAMS, getExamById } from './index';
import { COURSES_CATALOG } from '../coursesData';
import {
  gradeExamSubmission,
  groupExamQuestionsIntoBlocks,
  parseUnderlinedSegments,
} from '../../utils/examHelpers';

test('ALL_EXAMS contains all 5 TA0145 exams (40 questions each) plus baseline sets', () => {
  assert.ok(ALL_EXAMS.length >= 7);

  const examIds = new Set<string>();
  for (const exam of ALL_EXAMS) {
    assert.ok(!examIds.has(exam.id), `Duplicate exam id: ${exam.id}`);
    examIds.add(exam.id);
    assert.ok(exam.questions.length > 0, `Empty exam: ${exam.id}`);

    const qIds = new Set<string>();
    for (const q of exam.questions) {
      assert.ok(!qIds.has(q.id), `Duplicate question id ${q.id} in ${exam.id}`);
      qIds.add(q.id);
      assert.equal(q.options.length, 4, `Expected 4 options for ${q.id}`);
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex < q.options.length,
        `Invalid correctIndex on ${q.id}`
      );
      assert.ok(q.explanationVi.trim().length > 5, `Missing explanation on ${q.id}`);
    }
  }

  for (let i = 1; i <= 5; i++) {
    const exam = getExamById(`ta0145-de-0${i}`);
    assert.ok(exam, `Missing ta0145-de-0${i}`);
    assert.equal(exam.questions.length, 40, `Expected 40 questions in ta0145-de-0${i}`);
  }
});

test('parseUnderlinedSegments extracts <u> spans safely without HTML injection', () => {
  const segments = parseUnderlinedSegments('pick<u>ed</u> and s<u>u</u>gar');
  assert.deepEqual(segments, [
    { text: 'pick', underline: false },
    { text: 'ed', underline: true },
    { text: ' and s', underline: false },
    { text: 'u', underline: true },
    { text: 'gar', underline: false },
  ]);
});

test('groupExamQuestionsIntoBlocks groups shared passageId questions together', () => {
  const de01 = getExamById('ta0145-de-01');
  assert.ok(de01);
  const blocks = groupExamQuestionsIntoBlocks(de01.questions);
  // Q1-9 individual (9) + perks (1) + meeting (1) + Q16-17 individual (2) + 4 reading/cloze passages (4) = 17 blocks
  assert.equal(blocks.length, 17);
  const perksBlock = blocks.find((b) => b.blockId === 'd1-perks');
  assert.ok(perksBlock);
  assert.equal(perksBlock.items.length, 3);
  assert.equal(perksBlock.items[0].questionNumber, 10);
});

test('gradeExamSubmission computes correct scoreOutOf10, accuracyPct, and XP', () => {
  const de01 = getExamById('ta0145-de-01');
  assert.ok(de01);
  const answers: Record<string, number> = {};
  de01.questions.forEach((q, idx) => {
    if (idx < 30) answers[q.id] = q.correctIndex;
    else answers[q.id] = (q.correctIndex + 1) % 4;
  });
  const result = gradeExamSubmission(de01, answers);
  assert.equal(result.correctCount, 30);
  assert.equal(result.answeredCount, 40);
  assert.equal(result.totalCount, 40);
  assert.equal(result.scoreOutOf10, 7.5);
  assert.equal(result.accuracyPct, 75);
  assert.equal(result.xpEarned, 450);
});

test('Grammar courses exist cleanly for pure grammar tab', () => {
  const grammarCourses = COURSES_CATALOG.filter((c) => c.category === 'Ngữ pháp');
  assert.ok(grammarCourses.length >= 5);
});
