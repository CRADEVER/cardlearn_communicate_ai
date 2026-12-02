import type { CefrLevel } from '../learningContent';

export interface OxfordVocabEntry {
  no?: number;
  word: string;
  pos: string;
  ipa: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  level: CefrLevel;
}

export interface VocabTopicPack {
  id: string;
  title: string;
  level: CefrLevel;
  colorClass: string;
  words: OxfordVocabEntry[];
}
