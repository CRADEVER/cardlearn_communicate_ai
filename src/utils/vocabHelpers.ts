import type { OxfordVocabEntry } from '../data/vocabulary/types';
import { clampPageNumber } from './swipeHelpers';

export type VocabPosFilter = 'all' | 'n' | 'v' | 'adj' | 'adv' | 'prep_conj';

export const VOCAB_POS_FILTERS: Array<{ id: VocabPosFilter; label: string }> = [
  { id: 'all', label: 'Tất cả loại từ' },
  { id: 'n', label: 'Danh từ (n)' },
  { id: 'v', label: 'Động từ (v)' },
  { id: 'adj', label: 'Tính từ (adj)' },
  { id: 'adv', label: 'Trạng từ (adv)' },
  { id: 'prep_conj', label: 'Giới / Liên từ' },
];

export const VOCAB_LETTERS = [
  'ALL',
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'Y', 'Z',
] as const;

export function matchesPosFilter(pos: string, filter: VocabPosFilter): boolean {
  if (filter === 'all') return true;
  const normalized = pos.toLowerCase();
  if (filter === 'n') return /\bn\b/.test(normalized);
  if (filter === 'v') return /\bv\b/.test(normalized);
  if (filter === 'adj') return /\badj\b/.test(normalized);
  if (filter === 'adv') return /\badv\b/.test(normalized);
  return /\b(prep|conj|det|pron|modal)\b/.test(normalized);
}

export function filterOxfordVocab(
  words: OxfordVocabEntry[],
  options: {
    query?: string;
    letter?: string;
    pos?: VocabPosFilter;
  }
): OxfordVocabEntry[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const letter = (options.letter ?? 'ALL').toUpperCase();
  const posFilter = options.pos ?? 'all';

  return words.filter((entry) => {
    if (letter !== 'ALL') {
      const firstChar = entry.word.trim().charAt(0).toUpperCase();
      if (firstChar !== letter) return false;
    }
    if (!matchesPosFilter(entry.pos, posFilter)) return false;
    if (q) {
      const matchWord = entry.word.toLowerCase().includes(q);
      const matchMeaning = entry.meaningVi.toLowerCase().includes(q);
      if (!matchWord && !matchMeaning) return false;
    }
    return true;
  });
}

export function paginateOxfordVocab(
  words: OxfordVocabEntry[],
  page: number,
  pageSize = 30
): {
  items: OxfordVocabEntry[];
  page: number;
  totalPages: number;
  totalItems: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalItems = words.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = clampPageNumber(page, totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: words.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    totalItems,
  };
}
