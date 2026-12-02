import type { OxfordVocabEntry, VocabTopicPack } from './types';
import { dailyLifePack } from './01_daily_life/words';
import { travelPlacesPack } from './02_travel_places/words';
import { workBusinessPack } from './03_work_business/words';
import { educationSciencePack } from './04_education_science/words';
import { healthEmotionsPack } from './05_health_emotions/words';
import { natureSocietyPack } from './06_nature_society/words';

export type { OxfordVocabEntry, VocabTopicPack };

export const ALL_VOCAB_PACKS: VocabTopicPack[] = [
  dailyLifePack,
  travelPlacesPack,
  workBusinessPack,
  educationSciencePack,
  healthEmotionsPack,
  natureSocietyPack,
];

export const ALL_OXFORD_WORDS: OxfordVocabEntry[] = ALL_VOCAB_PACKS.flatMap(
  (pack) => pack.words
);

export const OXFORD_3000_LOOKUP: Record<string, OxfordVocabEntry> =
  Object.fromEntries(
    ALL_OXFORD_WORDS.map((entry) => [entry.word.toLowerCase(), entry])
  );

export function lookupOxfordWord(rawWord: string): OxfordVocabEntry | null {
  const cleaned = rawWord.toLowerCase().replace(/[^a-z'-]/g, '');
  if (!cleaned) return null;
  if (OXFORD_3000_LOOKUP[cleaned]) {
    return OXFORD_3000_LOOKUP[cleaned];
  }
  // Simple plural / verb-s / -ed / -ing fallback matching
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
