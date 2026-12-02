import type { OxfordVocabEntry, VocabTopicPack } from './types';
import { dailyLifePack } from './01_daily_life/words';
import { travelPlacesPack } from './02_travel_places/words';
import { workBusinessPack } from './03_work_business/words';
import { educationSciencePack } from './04_education_science/words';
import { healthEmotionsPack } from './05_health_emotions/words';
import { natureSocietyPack } from './06_nature_society/words';
import oxfordPdfTuples from './oxford3000Pdf.json';

export type { OxfordVocabEntry, VocabTopicPack };

export const ALL_VOCAB_PACKS: VocabTopicPack[] = [
  dailyLifePack,
  travelPlacesPack,
  workBusinessPack,
  educationSciencePack,
  healthEmotionsPack,
  natureSocietyPack,
];

const CURATED_VOCAB_MAP: Record<string, OxfordVocabEntry> = {};
for (const pack of ALL_VOCAB_PACKS) {
  for (const w of pack.words) {
    const key = w.word.toLowerCase();
    if (!CURATED_VOCAB_MAP[key]) {
      CURATED_VOCAB_MAP[key] = w;
    }
  }
}

type RawPdfTuple = [number, string, string, string, string];

export const FULL_OXFORD_PDF_WORDS: OxfordVocabEntry[] = (
  oxfordPdfTuples as RawPdfTuple[]
).map(([no, word, pos, ipa, meaningVi]) => {
  const cleanKey = word.split(',')[0]?.trim().toLowerCase() ?? '';
  const curated = CURATED_VOCAB_MAP[word.toLowerCase()] ?? CURATED_VOCAB_MAP[cleanKey];
  return {
    no,
    word,
    pos: pos || curated?.pos || 'từ vựng',
    ipa: ipa || curated?.ipa || '',
    meaningVi,
    exampleEn: curated?.exampleEn ?? '',
    exampleVi: curated?.exampleVi ?? '',
    level: curated?.level ?? 'B1',
  };
});

export const FULL_OXFORD_PACK: VocabTopicPack = {
  id: 'vocab-oxford-3000-full',
  title: `Kho Từ vựng Oxford Đầy Đủ (${FULL_OXFORD_PDF_WORDS.length} từ)`,
  level: 'B1',
  colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  words: FULL_OXFORD_PDF_WORDS,
};

export const ALL_OXFORD_WORDS: OxfordVocabEntry[] = [
  ...ALL_VOCAB_PACKS.flatMap((pack) => pack.words),
  ...FULL_OXFORD_PDF_WORDS,
];

export const OXFORD_3000_LOOKUP: Record<string, OxfordVocabEntry> = (() => {
  const map: Record<string, OxfordVocabEntry> = {};
  for (const entry of FULL_OXFORD_PDF_WORDS) {
    const primary = entry.word.split(',')[0]?.trim().toLowerCase();
    if (primary && !map[primary]) {
      map[primary] = entry;
    }
    const fullKey = entry.word.toLowerCase();
    if (!map[fullKey]) {
      map[fullKey] = entry;
    }
  }
  // Ưu tiên bản có câu ví dụ chi tiết từ các gói chủ đề
  for (const [k, curated] of Object.entries(CURATED_VOCAB_MAP)) {
    map[k] = curated;
  }
  return map;
})();

export function lookupOxfordWord(rawWord: string): OxfordVocabEntry | null {
  const cleaned = rawWord.toLowerCase().replace(/[^a-z'-]/g, '');
  if (!cleaned) return null;
  if (OXFORD_3000_LOOKUP[cleaned]) {
    return OXFORD_3000_LOOKUP[cleaned];
  }
  const candidates = [
    cleaned.replace(/s$/, ''),
    cleaned.replace(/es$/, ''),
    cleaned.replace(/ed$/, ''),
    cleaned.replace(/ing$/, ''),
  ];
  for (const cand of candidates) {
    if (cand.length >= 3 && OXFORD_3000_LOOKUP[cand]) {
      return OXFORD_3000_LOOKUP[cand];
    }
  }
  return null;
}
