import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_OXFORD_PDF_WORDS,
  lookupOxfordWord,
} from '../data/vocabulary';
import {
  filterOxfordVocab,
  matchesPosFilter,
  paginateOxfordVocab,
} from './vocabHelpers';
import { clampPageNumber, resolveSwipeNavigation } from './swipeHelpers';

test('FULL_OXFORD_PDF_WORDS contains all 3,396 sequential Oxford PDF rows without gaps', () => {
  assert.equal(FULL_OXFORD_PDF_WORDS.length, 3396);
  for (let i = 0; i < FULL_OXFORD_PDF_WORDS.length; i++) {
    const entry = FULL_OXFORD_PDF_WORDS[i];
    assert.equal(entry.no, i + 1, `Expected row number ${i + 1}`);
    assert.ok(entry.word.trim().length > 0, `Empty word at row ${i + 1}`);
    assert.ok(
      entry.meaningVi.trim().length > 0,
      `Empty Vietnamese meaning at row ${i + 1} (${entry.word})`
    );
  }
});

test('lookupOxfordWord finds both start and end entries from the 3000+ PDF word bank', () => {
  const first = lookupOxfordWord('abandon');
  const last = lookupOxfordWord('zone');
  assert.ok(first, 'Expected to find "abandon"');
  assert.ok(last, 'Expected to find "zone"');
  assert.ok(first.meaningVi.length > 0);
  assert.ok(last.meaningVi.length > 0);
});

test('filterOxfordVocab and paginateOxfordVocab filter and slice correctly', () => {
  const zNouns = filterOxfordVocab(FULL_OXFORD_PDF_WORDS, {
    letter: 'Z',
    pos: 'n',
  });
  assert.ok(zNouns.length > 0);
  assert.ok(zNouns.every((w) => w.word.toUpperCase().startsWith('Z')));
  assert.ok(zNouns.every((w) => matchesPosFilter(w.pos, 'n')));

  const queryFiltered = filterOxfordVocab(FULL_OXFORD_PDF_WORDS, {
    query: 'zone',
  });
  assert.ok(queryFiltered.some((w) => w.word.toLowerCase() === 'zone'));

  const page1 = paginateOxfordVocab(FULL_OXFORD_PDF_WORDS, 1, 30);
  assert.equal(page1.items.length, 30);
  assert.equal(page1.totalPages, Math.ceil(3396 / 30));

  const clampedOverflow = paginateOxfordVocab(FULL_OXFORD_PDF_WORDS, 999, 30);
  assert.equal(clampedOverflow.page, page1.totalPages);
  assert.equal(clampedOverflow.items[clampedOverflow.items.length - 1].word.toLowerCase(), 'zone');
});

test('resolveSwipeNavigation and clampPageNumber handle touch drag thresholds', () => {
  assert.equal(resolveSwipeNavigation(-80, 10, 48), 'next');
  assert.equal(resolveSwipeNavigation(80, -15, 48), 'prev');
  assert.equal(resolveSwipeNavigation(-30, 5, 48), null);
  assert.equal(resolveSwipeNavigation(-60, 120, 48), null);

  assert.equal(clampPageNumber(0, 10), 1);
  assert.equal(clampPageNumber(15, 10), 10);
  assert.equal(clampPageNumber(4, 10), 4);
});
