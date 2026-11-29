import rawModelRules from '../data/a2_model/a2_exported_model_rules.json';
import type { CurriculumScenario } from '../data/curriculum';

export type AgentA2Category =
  | 'article_preposition'
  | 'dropped_final_consonant'
  | 'past_tense_omission'
  | 'subject_verb_agreement'
  | 'vietnamese_word_order_calque';

export type AgentA2Severity = 'none' | 'low' | 'medium' | 'high';

export interface SpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

export type ScenarioContextInput =
  | CurriculumScenario
  | {
      scenarioId?: string;
      title?: string;
      level?: string;
      objective?: string;
      targetVocabulary?: string[];
      [key: string]: unknown;
    }
  | string
  | null
  | undefined;

export interface AgentA2Input {
  userTranscript: string;
  speechRecognitionAlternatives?: Array<string | SpeechRecognitionAlternative>;
  scenarioContext?: ScenarioContextInput;
}

export interface AgentA2InlineError {
  category: string;
  span: string;
  correction: string;
  reasonShort: string;
}

export interface AgentA2ToA3Payload {
  errorCount: number;
  errorTypes: string[];
  severity: AgentA2Severity;
  repeatedPattern: boolean;
  shouldPause: boolean;
  pauseReason: string;
}

export interface AgentA2Output {
  errorsInline: AgentA2InlineError[];
  toA3: AgentA2ToA3Payload;
}

export interface AgentA2SessionState {
  turnCount: number;
  lastPauseTurn: number | null;
  recentErrorTypes: string[][];
}

export interface AgentA2AnalyzeOptions {
  state?: AgentA2SessionState;
}

interface ExportedPatternRule {
  regex: string;
  flags: string;
  hits: number;
  precision: number;
  recall: number;
  enabled: boolean;
}

interface ExportedLexiconPair {
  error: string;
  correction: string;
  count: number;
}

interface ExportedCategoryRules {
  patterns: ExportedPatternRule[];
  lexicon_pairs: ExportedLexiconPair[];
}

interface ExportedModelRules {
  categories: string[];
  rules: Record<string, ExportedCategoryRules>;
  pause: {
    category_pause_rate: Record<string, number>;
    category_default_pause: Record<string, number>;
  };
  thresholds: {
    min_pattern_precision: number;
    min_lexicon_pair_count: number;
  };
}

interface SpanCandidate extends AgentA2InlineError {
  start: number;
  end: number;
  priority: number;
}

const MODEL_RULES = rawModelRules as unknown as ExportedModelRules;
const MIN_PATTERN_PRECISION = MODEL_RULES.thresholds?.min_pattern_precision ?? 0.75;
const MIN_LEXICON_COUNT = MODEL_RULES.thresholds?.min_lexicon_pair_count ?? 1;
const RECENT_HISTORY_WINDOW = 5;

/**
 * Valid common English short words that must never be flagged as dropped-consonant
 * truncations even if they appear in noisy lexicon pairs.
 */
const PROTECTED_ENGLISH_WORDS = new Set([
  'a', 'an', 'am', 'as', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it',
  'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we', 'all', 'and',
  'are', 'bad', 'big', 'but', 'can', 'day', 'did', 'for', 'get', 'got', 'had', 'has',
  'her', 'him', 'his', 'how', 'its', 'let', 'man', 'may', 'new', 'not', 'now', 'old',
  'one', 'our', 'out', 'own', 'put', 'run', 'saw', 'say', 'see', 'she', 'the', 'too',
  'two', 'use', 'was', 'way', 'who', 'why', 'win', 'won', 'yes', 'yet', 'you',
]);

/**
 * High-precision pattern overrides & correction templates for patterns exported
 * from `a2_exported_model_rules.json`. Patterns that are overly broad in isolation
 * (e.g., `\bremembered\b`, `\bis\s+in\b`, `\bstart\s+at\b`, `\bof\s+a\b`,
 * `\bdon't\s+have\b`, `\bwatch\s+a\b`) are handled with contextual guards below
 * rather than firing unconditionally.
 */
const CONTEXT_FREE_PATTERN_CORRECTIONS: Record<
  string,
  { category: AgentA2Category; correction: (match: string) => string; reasonShort: string }
> = {
  '\\binterested\\s+on\\b': {
    category: 'article_preposition',
    correction: () => 'interested in',
    reasonShort: 'Use "interested in" instead of "interested on".',
  },
  '\\bgood\\s+in\\b': {
    category: 'article_preposition',
    correction: () => 'good at',
    reasonShort: 'Use "good at" for skills or subjects.',
  },
  '\\bafraid\\s+from\\b': {
    category: 'article_preposition',
    correction: () => 'afraid of',
    reasonShort: 'Use "afraid of" instead of "afraid from".',
  },
  '\\bdepend\\s+of\\b': {
    category: 'article_preposition',
    correction: () => 'depend on',
    reasonShort: 'Use "depend on" instead of "depend of".',
  },
  '\\barrive\\s+to\\s+the\\b': {
    category: 'article_preposition',
    correction: () => 'arrive at the',
    reasonShort: 'Use "arrive at" or "arrive in", not "arrive to".',
  },
  '\\barrive\\s+to\\b': {
    category: 'article_preposition',
    correction: () => 'arrive at',
    reasonShort: 'Use "arrive at" or "arrive in", not "arrive to".',
  },
  '\\bin\\s+friday\\b': {
    category: 'article_preposition',
    correction: () => 'on Friday',
    reasonShort: 'Use "on" with days of the week.',
  },
  '\\bin\\s+monday\\b': {
    category: 'article_preposition',
    correction: () => 'on Monday',
    reasonShort: 'Use "on" with days of the week.',
  },
  '\\bthere\\s+are\\s+a\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'there is a',
    reasonShort: 'Use singular "there is a" before a singular noun.',
  },
  '\\bthere\\s+is\\s+many\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'there are many',
    reasonShort: 'Use plural "there are" with "many".',
  },
  '\\bis\\s+many\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'are many',
    reasonShort: 'Use plural "are" with "many".',
  },
  '\\bthere\\s+is\\s+two\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'there are two',
    reasonShort: 'Use plural "there are" with "two".',
  },
  '\\bis\\s+two\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'are two',
    reasonShort: 'Use plural "are" with "two".',
  },
  '\\bthere\\s+is\\s+several\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'there are several',
    reasonShort: 'Use plural "there are" with "several".',
  },
  '\\bis\\s+several\\b': {
    category: 'subject_verb_agreement',
    correction: () => 'are several',
    reasonShort: 'Use plural "are" with "several".',
  },
  '\\bvery\\s+likes\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'really likes',
    reasonShort: 'Use "really likes" instead of "very likes".',
  },
  '\\bvery\\s+like\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'really like',
    reasonShort: 'Use "really like" instead of "very like".',
  },
  '\\bmany\\s+this\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'this much',
    reasonShort: 'Adjust Vietnamese word-order calque "many this".',
  },
  '\\bextremely\\s+this\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'this much',
    reasonShort: 'Adjust Vietnamese word-order calque "extremely this".',
  },
  '\\bof\\s+me\\s+with\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'my ... with',
    reasonShort: 'Use possessive pronoun ("my") instead of "of me".',
  },
  '\\bevery\\s+day\\s+go\\b': {
    category: 'vietnamese_word_order_calque',
    correction: () => 'go ... every day',
    reasonShort: 'Place time expression "every day" after the verb phrase.',
  },
};

/**
 * Curated high-confidence dropped-final-consonant lexicon derived from
 * `a2_exported_model_rules.json` plus common Vietnamese learner truncations.
 */
function buildDroppedConsonantMap(): Map<string, string> {
  const map = new Map<string, string>();
  const exported = MODEL_RULES.rules?.dropped_final_consonant?.lexicon_pairs ?? [];
  for (const pair of exported) {
    if (pair.count < MIN_LEXICON_COUNT) continue;
    const err = pair.error.toLowerCase();
    const corr = pair.correction.toLowerCase();
    if (PROTECTED_ENGLISH_WORDS.has(err)) continue;
    if (corr.startsWith(err) && corr.length > err.length) {
      map.set(err, corr);
    }
  }
  const extraPairs: Array<[string, string]> = [
    ['secon', 'second'],
    ['firs', 'first'],
    ['bes', 'best'],
    ['nex', 'next'],
    ['mos', 'most'],
    ['las', 'last'],
    ['fas', 'fast'],
    ['jus', 'just'],
    ['har', 'hard'],
    ['col', 'cold'],
    ['frien', 'friend'],
    ['studen', 'student'],
    ['wan', 'want'],
    ['wen', 'went'],
    ['hel', 'help'],
    ['wor', 'work'],
    ['star', 'start'],
    ['spea', 'speak'],
    ['drin', 'drink'],
    ['thin', 'think'],
    ['difficul', 'difficult'],
    ['importan', 'important'],
    ['pleas', 'please'],
    ['breakfas', 'breakfast'],
    ['restauran', 'restaurant'],
    ['apartmen', 'apartment'],
  ];
  for (const [err, corr] of extraPairs) {
    if (!map.has(err)) map.set(err, corr);
  }
  return map;
}

const DROPPED_CONSONANT_MAP = buildDroppedConsonantMap();

/**
 * Irregular and regular past-tense pairs built from exported lexicon + core verbs.
 */
function buildPastTenseVerbMap(): Map<string, string> {
  const map = new Map<string, string>([
    ['go', 'went'],
    ['come', 'came'],
    ['see', 'saw'],
    ['do', 'did'],
    ['eat', 'ate'],
    ['buy', 'bought'],
    ['take', 'took'],
    ['make', 'made'],
    ['give', 'gave'],
    ['get', 'got'],
    ['have', 'had'],
    ['is', 'was'],
    ['are', 'were'],
    ['watch', 'watched'],
    ['visit', 'visited'],
    ['play', 'played'],
    ['work', 'worked'],
    ['study', 'studied'],
    ['finish', 'finished'],
    ['start', 'started'],
    ['walk', 'walked'],
    ['talk', 'talked'],
    ['help', 'helped'],
    ['tell', 'told'],
    ['say', 'said'],
    ['speak', 'spoke'],
    ['write', 'wrote'],
    ['meet', 'met'],
    ['find', 'found'],
    ['think', 'thought'],
    ['feel', 'felt'],
    ['want', 'wanted'],
    ['need', 'needed'],
    ['try', 'tried'],
    ['call', 'called'],
    ['ask', 'asked'],
    ['wait', 'waited'],
    ['stay', 'stayed'],
    ['learn', 'learned'],
    ['bring', 'brought'],
    ['hear', 'heard'],
    ['sleep', 'slept'],
    ['run', 'ran'],
    ['spend', 'spent'],
    ['leave', 'left'],
    ['forget', 'forgot'],
    ['begin', 'began'],
    ['drink', 'drank'],
    ['win', 'won'],
    ['pay', 'paid'],
    ['send', 'sent'],
    ['teach', 'taught'],
    ['catch', 'caught'],
    ['break', 'broke'],
    ['choose', 'chose'],
    ['wear', 'wore'],
    ['swim', 'swam'],
    ['sing', 'sang'],
    ['fly', 'flew'],
    ['drive', 'drove'],
  ]);

  const exported = MODEL_RULES.rules?.past_tense_omission?.lexicon_pairs ?? [];
  for (const pair of exported) {
    if (pair.count < MIN_LEXICON_COUNT) continue;
    const err = pair.error.toLowerCase();
    const corr = pair.correction.toLowerCase();
    if (/^[a-z]+$/.test(err) && /^[a-z]+$/.test(corr) && !map.has(err)) {
      map.set(err, corr);
    }
  }
  return map;
}

const PAST_TENSE_VERB_MAP = buildPastTenseVerbMap();

const PAST_TIME_MARKER_REGEX =
  /\b(yesterday|last\s+(?:night|week|month|year|weekend|summer|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|ago|earlier\s+today|when\s+i\s+was|back\s+then|in\s+(?:19\d\d|20[0-2]\d))\b/i;

const MODAL_OR_AUX_BEFORE_VERB = new Set([
  'to', 'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must',
  'do', 'did', "didn't", "don't", "doesn't", 'let', "let's", 'help', 'make',
]);

const DROPPED_CLUSTER_SUFFIXES = new Set([
  't', 'd', 's', 'k', 'p', 'l', 'n', 'st', 'nd', 'ld', 'nt', 'kt', 'sk', 'rk',
  'pt', 'ft', 'ct', 'th', 'ch', 'sh', 'ed', 'es', 'ts', 'ds', 'ks', 'ps',
]);

const SILENT_H_WORDS = new Set(['hour', 'hours', 'honest', 'honor', 'honour', 'heir']);
const CONSONANT_SOUND_VOWEL_PREFIXES = /^(uni(?:vers|t|form|que|on)|use(?:ful|r|d)?|euro|one|once)/i;

function normalizeAlternativeStrings(
  alternatives?: Array<string | SpeechRecognitionAlternative>
): string[] {
  if (!Array.isArray(alternatives)) return [];
  return alternatives
    .map((alt) => (typeof alt === 'string' ? alt : alt?.transcript ?? ''))
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractTargetVocabulary(scenarioContext?: ScenarioContextInput): string[] {
  if (!scenarioContext || typeof scenarioContext === 'string') return [];
  const raw = (scenarioContext as { targetVocabulary?: unknown }).targetVocabulary;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .flatMap((phrase) => phrase.toLowerCase().split(/\s+/))
    .map((w) => w.replace(/[^a-z']/g, ''))
    .filter((w) => w.length >= 3);
}

function tokenizeWithSpans(text: string): Array<{ word: string; lower: string; start: number; end: number }> {
  const tokens: Array<{ word: string; lower: string; start: number; end: number }> = [];
  const regex = /[A-Za-z]+(?:'[A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      word: match[0],
      lower: match[0].toLowerCase(),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

/**
 * Computes a consonant-skeleton + grapheme prefix check for Vietnamese learners
 * who drop final consonants/clusters (e.g. `frien` -> `friend`, `wan` -> `want`).
 */
function isDroppedFinalConsonantMatch(spoken: string, target: string): boolean {
  if (spoken.length < 3 || target.length <= spoken.length) return false;
  if (PROTECTED_ENGLISH_WORDS.has(spoken)) return false;

  if (target.startsWith(spoken)) {
    const omitted = target.slice(spoken.length);
    if (DROPPED_CLUSTER_SUFFIXES.has(omitted)) return true;
  }

  // Handle devoiced or substituted final stop before dropped cluster (e.g. `p` vs `b`, `t` vs `d`)
  if (target.length - spoken.length <= 2 && spoken.slice(0, -1) === target.slice(0, spoken.length - 1)) {
    const lastSpoken = spoken[spoken.length - 1];
    const targetTail = target.slice(spoken.length - 1);
    const voicePairs: Record<string, string[]> = {
      p: ['b', 'pt', 'p'],
      b: ['p', 'bt'],
      t: ['d', 'ts', 'th'],
      d: ['t', 'ds'],
      k: ['g', 'kt', 'ks', 'ck'],
      s: ['z', 'st', 'sk', 'ce'],
    };
    const equivalents = voicePairs[lastSpoken];
    if (equivalents?.some((eq) => targetTail === eq)) {
      return true;
    }
  }

  return false;
}

function detectExportedModelPatterns(text: string, candidates: SpanCandidate[]): void {
  const categories = MODEL_RULES.categories ?? [];
  for (const cat of categories) {
    if (cat === 'none') continue;
    const patterns = MODEL_RULES.rules?.[cat]?.patterns ?? [];
    for (const rule of patterns) {
      if (!rule.enabled || rule.precision < MIN_PATTERN_PRECISION) continue;
      const spec = CONTEXT_FREE_PATTERN_CORRECTIONS[rule.regex];
      if (!spec) continue;

      const flags = rule.flags.includes('g') ? rule.flags : `${rule.flags}g`;
      const regex = new RegExp(rule.regex, flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        candidates.push({
          category: spec.category,
          span: match[0],
          correction: spec.correction(match[0]),
          reasonShort: spec.reasonShort,
          start: match.index,
          end: match.index + match[0].length,
          priority: 90,
        });
      }
    }
  }
}

function detectDroppedFinalConsonants(
  text: string,
  tokens: ReturnType<typeof tokenizeWithSpans>,
  alternatives: string[],
  targetVocab: string[],
  candidates: SpanCandidate[]
): void {
  const referenceWords = new Set<string>(targetVocab);
  for (const alt of alternatives) {
    for (const tok of tokenizeWithSpans(alt)) {
      referenceWords.add(tok.lower);
    }
  }

  for (const tok of tokens) {
    const lexiconCorrection = DROPPED_CONSONANT_MAP.get(tok.lower);
    if (lexiconCorrection) {
      candidates.push({
        category: 'dropped_final_consonant',
        span: tok.word,
        correction: lexiconCorrection,
        reasonShort: `Pronounce the final consonant(s) in "${lexiconCorrection}".`,
        start: tok.start,
        end: tok.end,
        priority: 95,
      });
      continue;
    }

    if (PROTECTED_ENGLISH_WORDS.has(tok.lower)) continue;

    for (const refWord of referenceWords) {
      if (isDroppedFinalConsonantMatch(tok.lower, refWord)) {
        candidates.push({
          category: 'dropped_final_consonant',
          span: tok.word,
          correction: refWord,
          reasonShort: `Final consonant(s) dropped; likely "${refWord}".`,
          start: tok.start,
          end: tok.end,
          priority: 85,
        });
        break;
      }
    }
  }

  // Common café/everyday dropped-final-d in "iced <drink>"
  const icedRegex = /\bice\s+(coffee|latte|tea|americano|matcha|mocha|espresso)\b/gi;
  let icedMatch: RegExpExecArray | null;
  while ((icedMatch = icedRegex.exec(text)) !== null) {
    candidates.push({
      category: 'dropped_final_consonant',
      span: icedMatch[0],
      correction: `iced ${icedMatch[1].toLowerCase()}`,
      reasonShort: `Pronounce the final /t/ sound in "iced ${icedMatch[1].toLowerCase()}".`,
      start: icedMatch.index,
      end: icedMatch.index + icedMatch[0].length,
      priority: 90,
    });
  }

  // Also check exported dropped_final_consonant multi-word patterns like `\bmy\s+bes\s+friend\b`
  const patterns = MODEL_RULES.rules?.dropped_final_consonant?.patterns ?? [];
  for (const rule of patterns) {
    if (!rule.enabled || rule.precision < MIN_PATTERN_PRECISION) continue;
    const flags = rule.flags.includes('g') ? rule.flags : `${rule.flags}g`;
    const regex = new RegExp(rule.regex, flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      // Only add single-word span if not already covered
      const words = match[0].split(/\s+/);
      const lastWord = words[words.length - 1]?.toLowerCase();
      if (DROPPED_CONSONANT_MAP.has(lastWord)) {
        const corr = DROPPED_CONSONANT_MAP.get(lastWord)!;
        candidates.push({
          category: 'dropped_final_consonant',
          span: match[0],
          correction: match[0].replace(new RegExp(`${lastWord}$`, 'i'), corr),
          reasonShort: `Pronounce the final consonant(s) in "${corr}".`,
          start: match.index,
          end: match.index + match[0].length,
          priority: 80,
        });
      }
    }
  }
}

function detectPastTenseOmission(
  text: string,
  tokens: ReturnType<typeof tokenizeWithSpans>,
  candidates: SpanCandidate[]
): void {
  const hasPastMarker = PAST_TIME_MARKER_REGEX.test(text);
  if (!hasPastMarker) return;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const pastForm = PAST_TENSE_VERB_MAP.get(tok.lower);
    if (!pastForm) continue;

    const prev = i > 0 ? tokens[i - 1].lower : '';
    if (MODAL_OR_AUX_BEFORE_VERB.has(prev)) continue;

    // Require a plausible subject or clause start before the bare verb
    const looksLikePredicate =
      i > 0 &&
      (prev === 'i' ||
        prev === 'we' ||
        prev === 'you' ||
        prev === 'they' ||
        prev === 'he' ||
        prev === 'she' ||
        prev === 'it' ||
        prev === 'yesterday' ||
        prev === 'then' ||
        prev === 'and' ||
        prev === 'also' ||
        prev === 'always' ||
        prev === 'usually' ||
        prev === 'friend' ||
        prev === 'friends' ||
        prev === 'family' ||
        prev === 'teacher' ||
        prev === 'students');

    if (!looksLikePredicate) continue;

    candidates.push({
      category: 'past_tense_omission',
      span: tok.word,
      correction: pastForm,
      reasonShort: `Use past tense "${pastForm}" with past-time context.`,
      start: tok.start,
      end: tok.end,
      priority: 88,
    });
  }
}

function detectSubjectVerbAgreement(
  text: string,
  candidates: SpanCandidate[]
): void {
  const svaRules: Array<{ regex: RegExp; correction: (m: RegExpExecArray) => string; reason: string }> = [
    {
      regex: /\b(he|she|it)\s+(don't)\b/gi,
      correction: (m) => `${m[1]} doesn't`,
      reason: 'Use "doesn\'t" with singular 3rd-person subjects.',
    },
    {
      regex: /\b(he|she|it)\s+(have)\b/gi,
      correction: (m) => `${m[1]} has`,
      reason: 'Use "has" with singular 3rd-person subjects.',
    },
    {
      regex: /\b(he|she|it)\s+(go|like|want|need|know|think|make|work|live|play|study|speak|say|eat)\b/gi,
      correction: (m) => `${m[1]} ${m[2].toLowerCase() === 'go' ? 'goes' : m[2].toLowerCase() === 'study' ? 'studies' : `${m[2]}s`}`,
      reason: 'Add -s/-es to 3rd-person singular present verbs.',
    },
    {
      regex: /\b(they|we|you)\s+(is|was|has|doesn't)\b/gi,
      correction: (m) => {
        const v = m[2].toLowerCase();
        const fixed = v === 'is' ? 'are' : v === 'was' ? 'were' : v === 'has' ? 'have' : "don't";
        return `${m[1]} ${fixed}`;
      },
      reason: 'Match plural/2nd-person subject with a plural verb.',
    },
    {
      regex: /\b(i)\s+(is|has|doesn't)\b/gi,
      correction: (m) => {
        const v = m[2].toLowerCase();
        const fixed = v === 'is' ? 'am' : v === 'has' ? 'have' : "don't";
        return `${m[1]} ${fixed}`;
      },
      reason: 'Use "am", "have", or "don\'t" with "I".',
    },
  ];

  for (const rule of svaRules) {
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'subject_verb_agreement',
        span: match[0],
        correction: rule.correction(match),
        reasonShort: rule.reason,
        start: match.index,
        end: match.index + match[0].length,
        priority: 92,
      });
    }
  }
}

function detectArticleAndPrepositionHeuristics(
  text: string,
  candidates: SpanCandidate[]
): void {
  // Phonetic/grapheme a vs an check
  const articleRegex = /\b(a|an)\s+([a-z]+)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = articleRegex.exec(text)) !== null) {
    const article = match[1].toLowerCase();
    const noun = match[2];
    const nounLower = noun.toLowerCase();

    // Skip if next word is another determiner/preposition/verb
    if (PROTECTED_ENGLISH_WORDS.has(nounLower) && !['hour', 'egg', 'ant', 'arm', 'ear', 'eye', 'ice', 'owl'].includes(nounLower)) {
      continue;
    }

    const startsWithVowelSound =
      (/^[aeiou]/i.test(nounLower) && !CONSONANT_SOUND_VOWEL_PREFIXES.test(nounLower)) ||
      SILENT_H_WORDS.has(nounLower);

    if (article === 'a' && startsWithVowelSound) {
      candidates.push({
        category: 'article_preposition',
        span: match[0],
        correction: `an ${noun}`,
        reasonShort: `Use "an" before vowel sound in "${noun}".`,
        start: match.index,
        end: match.index + match[0].length,
        priority: 86,
      });
    } else if (article === 'an' && !startsWithVowelSound) {
      candidates.push({
        category: 'article_preposition',
        span: match[0],
        correction: `a ${noun}`,
        reasonShort: `Use "a" before consonant sound in "${noun}".`,
        start: match.index,
        end: match.index + match[0].length,
        priority: 86,
      });
    }
  }

  // Remaining days of the week with "in"
  const dayPrepRegex = /\bin\s+(tuesday|wednesday|thursday|saturday|sunday)\b/gi;
  while ((match = dayPrepRegex.exec(text)) !== null) {
    const day = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
    candidates.push({
      category: 'article_preposition',
      span: match[0],
      correction: `on ${day}`,
      reasonShort: 'Use "on" with days of the week.',
      start: match.index,
      end: match.index + match[0].length,
      priority: 90,
    });
  }
}

function detectVietnameseCalques(text: string, candidates: SpanCandidate[]): void {
  const calqueRules: Array<{ regex: RegExp; correction: (m: RegExpExecArray) => string; reason: string }> = [
    {
      regex: /\b(i|we|you|they|he|she)\s+(no|not)\s+(have|want|like|know|need|go)\b/gi,
      correction: (m) => {
        const subj = m[1].toLowerCase();
        const aux = subj === 'he' || subj === 'she' ? "doesn't" : "don't";
        return `${m[1]} ${aux} ${m[3]}`;
      },
      reason: 'Use "don\'t/doesn\'t" to negate English verbs.',
    },
    {
      regex: /\bhow\s+many\s+(money|time|homework|water|information|advice|furniture|traffic)\b/gi,
      correction: (m) => `how much ${m[1]}`,
      reason: 'Use "how much" with uncountable nouns.',
    },
    {
      regex: /\bbecause\b[^.!?]{2,60}\bso\b/gi,
      correction: (m) => m[0].replace(/\bso\b/i, '').replace(/\s{2,}/g, ' ').trim(),
      reason: 'Avoid using both "because" and "so" in one sentence.',
    },
    {
      regex: /\b(although|even though)\b[^.!?]{2,60}\bbut\b/gi,
      correction: (m) => m[0].replace(/\bbut\b/i, '').replace(/\s{2,}/g, ' ').trim(),
      reason: 'Avoid using both "although" and "but" in one sentence.',
    },
    {
      regex: /\bmore\s+(good|bad|big|small|fast|cheap|easy|hard)\b/gi,
      correction: (m) => {
        const irregular: Record<string, string> = { good: 'better', bad: 'worse' };
        const adj = m[1].toLowerCase();
        return irregular[adj] ?? `${adj === 'big' ? 'bigg' : adj === 'easy' ? 'easi' : adj}er`;
      },
      reason: 'Use comparative form (-er / better / worse) instead of "more".',
    },
    {
      regex: /\bfriend\s+of\s+me\b/gi,
      correction: () => 'my friend',
      reason: 'Use "my friend" instead of "friend of me".',
    },
    {
      regex: /\bhelp\s+me\s+(?:a|an|one|the|some)\s+([a-z]+)\b/gi,
      correction: (m) => `get me a ${m[1]}`,
      reason: 'Use "get me a..." or "help me order a..." instead of "help me a...".',
    },
    {
      regex: /\bwant\s+(order|buy|eat|drink|go|see|try|have|get|make|visit|study|learn|speak|practice)\b/gi,
      correction: (m) => `want to ${m[1].toLowerCase()}`,
      reason: 'Use "want to + verb" instead of joining two verbs directly.',
    },
    {
      regex: /\b(i|we|you|they|he|she)\s+(am|is|are)\s+(agree|disagree|understand|know|like|love|want|need|hate|prefer)\b/gi,
      correction: (m) => `${m[1]} ${m[3].toLowerCase()}`,
      reason: 'Do not use "am/is/are" before action or stative verbs.',
    },
    {
      regex: /\b(i|we|you|they|he|she)\s+(am|is|are)\s+(go|come|work|study|eat|drink|order|play|watch|sleep|stay|live|help)\b/gi,
      correction: (m) => `${m[1]} ${m[2].toLowerCase()} ${m[3].toLowerCase()}ing`,
      reason: 'Use "-ing" after "am/is/are" or drop "be" for simple present.',
    },
    {
      regex: /\b(can|could|will|would|should|must|may|might)\s+(goes|went|going|wants|likes|ordered|buying)\b/gi,
      correction: (m) => {
        const baseMap: Record<string, string> = {
          goes: 'go',
          went: 'go',
          going: 'go',
          wants: 'want',
          likes: 'like',
          ordered: 'order',
          buying: 'buy',
        };
        return `${m[1]} ${baseMap[m[2].toLowerCase()] ?? m[2].toLowerCase()}`;
      },
      reason: 'Use the base verb after modal verbs like "can/will/would/should".',
    },
    {
      regex: /\bto\s+(went|came|saw|ate|bought|did|had|goes|likes|wants|needs|ordered)\b/gi,
      correction: (m) => {
        const baseMap: Record<string, string> = {
          went: 'go',
          came: 'come',
          saw: 'see',
          ate: 'eat',
          bought: 'buy',
          did: 'do',
          had: 'have',
          goes: 'go',
          likes: 'like',
          wants: 'want',
          needs: 'need',
          ordered: 'order',
        };
        return `to ${baseMap[m[1].toLowerCase()] ?? m[1].toLowerCase()}`;
      },
      reason: 'Use the base verb after "to" (to + infinitive).',
    },
    {
      regex: /\bfor\s+me\s+(?:a|an|one)\s+(coffee|latte|tea|croissant|sandwich|water|drink)\b/gi,
      correction: (m) => `I'd like a ${m[1].toLowerCase()}`,
      reason: 'Use "I\'d like a..." or "Could I have a..." when ordering.',
    },
    {
      regex: /\bhow\s+much\s+price\b/gi,
      correction: () => 'how much is it',
      reason: 'Use "How much is it?" instead of "how much price".',
    },
    {
      regex: /\bhow\s+many\s+cost\b/gi,
      correction: () => 'how much does it cost',
      reason: 'Use "How much does it cost?" instead of "how many cost".',
    },
  ];

  for (const rule of calqueRules) {
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'vietnamese_word_order_calque',
        span: match[0],
        correction: rule.correction(match),
        reasonShort: rule.reason,
        start: match.index,
        end: match.index + match[0].length,
        priority: 87,
      });
    }
  }
}

const COMMON_TYPO_MAP: Record<string, string> = {
  cofe: 'coffee',
  coffe: 'coffee',
  cofffe: 'coffee',
  helllo: 'hello',
  helo: 'hello',
  hllo: 'hello',
  lattee: 'latte',
  latee: 'latte',
  expresso: 'espresso',
  capuccino: 'cappuccino',
  cappucino: 'cappuccino',
  croisant: 'croissant',
  reciept: 'receipt',
  receit: 'receipt',
  pleasse: 'please',
  plase: 'please',
  thnak: 'thank',
  thankss: 'thanks',
  tomorow: 'tomorrow',
  tommorow: 'tomorrow',
  yesterdy: 'yesterday',
  yestarday: 'yesterday',
  becuase: 'because',
  becasue: 'because',
  beacuse: 'because',
  wich: 'which',
  thier: 'their',
  freind: 'friend',
  frend: 'friend',
  studnet: 'student',
  langauge: 'language',
  alway: 'always',
  realy: 'really',
  ordr: 'order',
  orderr: 'order',
  drnik: 'drink',
  warter: 'water',
  suger: 'sugar',
  chcolate: 'chocolate',
  chocolat: 'chocolate',
  sandwitch: 'sandwich',
};

const CORE_TYPO_TARGET_WORDS = [
  'coffee', 'hello', 'latte', 'milk', 'sugar', 'water', 'tea', 'juice',
  'bread', 'cake', 'order', 'please', 'thanks', 'morning', 'today',
  'tomorrow', 'yesterday', 'really', 'because', 'different', 'important',
  'interested', 'favorite', 'direction', 'street', 'station', 'library',
  'project', 'science', 'student', 'study', 'career', 'university',
  'technology', 'education', 'receipt', 'croissant', 'espresso', 'cappuccino',
];

function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  const dp: number[][] = Array.from({ length: la + 1 }, () => Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[la][lb];
}

function detectSpellingTypos(
  tokens: ReturnType<typeof tokenizeWithSpans>,
  targetVocab: string[],
  candidates: SpanCandidate[]
): void {
  const vocabTargets = Array.from(new Set([...CORE_TYPO_TARGET_WORDS, ...targetVocab]));
  const vocabSet = new Set(vocabTargets);

  for (const tok of tokens) {
    const lower = tok.lower;
    if (lower.length < 3 || PROTECTED_ENGLISH_WORDS.has(lower) || vocabSet.has(lower)) {
      continue;
    }

    const mapped = COMMON_TYPO_MAP[lower];
    if (mapped) {
      candidates.push({
        category: 'spelling_typo',
        span: tok.word,
        correction: mapped,
        reasonShort: `Check spelling: "${tok.word}" → "${mapped}".`,
        start: tok.start,
        end: tok.end,
        priority: 96,
      });
      continue;
    }

    // Triple+ repeated letters (e.g. "helllo", "pleeease", "cofffee")
    if (/([a-z])\1{2,}/.test(lower)) {
      const collapsedTwo = lower.replace(/([a-z])\1{2,}/g, '$1$1');
      const collapsedOne = lower.replace(/([a-z])\1{2,}/g, '$1');
      const best = vocabSet.has(collapsedTwo)
        ? collapsedTwo
        : vocabSet.has(collapsedOne)
          ? collapsedOne
          : collapsedTwo;
      candidates.push({
        category: 'spelling_typo',
        span: tok.word,
        correction: best,
        reasonShort: `Remove extra repeated letters: "${tok.word}" → "${best}".`,
        start: tok.start,
        end: tok.end,
        priority: 94,
      });
      continue;
    }

    // Check 1-edit typo against scenario target vocabulary & core domain words
    // only when the token has unusual consonant/vowel structure or doesn't match common suffixes
    if (lower.length >= 4 && !/(ing|ed|ly|tion|ment|ness|able|ful|less|er|est|s)$/.test(lower)) {
      for (const target of vocabTargets) {
        if (Math.abs(target.length - lower.length) > 1) continue;
        if (target[0] !== lower[0]) continue;
        if (damerauLevenshtein(lower, target) === 1) {
          candidates.push({
            category: 'spelling_typo',
            span: tok.word,
            correction: target,
            reasonShort: `Possible typo: "${tok.word}" → "${target}".`,
            start: tok.start,
            end: tok.end,
            priority: 75,
          });
          break;
        }
      }
    }
  }
}

function resolveNonOverlappingErrors(candidates: SpanCandidate[]): AgentA2InlineError[] {
  const sorted = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.end - b.start - (a.end - a.start);
  });

  const accepted: SpanCandidate[] = [];
  for (const cand of sorted) {
    const overlaps = accepted.some((acc) => cand.start < acc.end && cand.end > acc.start);
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  return accepted
    .sort((a, b) => a.start - b.start)
    .map(({ category, span, correction, reasonShort }) => ({
      category,
      span,
      correction,
      reasonShort,
    }));
}

function computeSeverity(
  errors: AgentA2InlineError[],
  errorTypes: string[],
  repeatedPattern: boolean
): AgentA2Severity {
  if (errors.length === 0) return 'none';
  if (errors.length >= 3 || (errors.length >= 2 && (repeatedPattern || errorTypes.length >= 2))) {
    return 'high';
  }
  if (
    errors.length === 2 ||
    repeatedPattern ||
    errorTypes.some((t) => t !== 'article_preposition')
  ) {
    return 'medium';
  }
  return 'low';
}

function formatCategoryLabel(category: string): string {
  return category.replace(/_/g, ' ');
}

function evaluatePauseDecision(
  severity: AgentA2Severity,
  errorTypes: string[],
  repeatedPattern: boolean,
  state: AgentA2SessionState
): { shouldPause: boolean; pauseReason: string } {
  if (severity === 'none' || severity === 'low') {
    return { shouldPause: false, pauseReason: '' };
  }

  const hasPauseWorthyCategory = errorTypes.some((cat) => {
    const defaultPause = MODEL_RULES.pause?.category_default_pause?.[cat] ?? 1;
    const pauseRate = MODEL_RULES.pause?.category_pause_rate?.[cat] ?? 0.5;
    return defaultPause === 1 && pauseRate >= 0.75;
  });

  const wantsPause =
    severity === 'high' ||
    (severity === 'medium' && (repeatedPattern || hasPauseWorthyCategory));

  if (!wantsPause) {
    return { shouldPause: false, pauseReason: '' };
  }

  // Anti-spam pacing: at most once every 2 user turns unless severity === "high"
  const turnsSinceLastPause =
    state.lastPauseTurn === null ? Infinity : state.turnCount - state.lastPauseTurn;
  if (turnsSinceLastPause < 2 && severity !== 'high') {
    return { shouldPause: false, pauseReason: '' };
  }

  state.lastPauseTurn = state.turnCount;

  const primaryType = formatCategoryLabel(errorTypes[0] ?? 'language');
  const pauseReason =
    severity === 'high'
      ? `High error density (${errorTypes.map(formatCategoryLabel).join(', ')}).`
      : repeatedPattern
        ? `Repeated ${primaryType} pattern detected.`
        : `Notable ${primaryType} issue affecting clarity.`;

  return { shouldPause: true, pauseReason };
}

export function createAgentA2State(): AgentA2SessionState {
  return {
    turnCount: 0,
    lastPauseTurn: null,
    recentErrorTypes: [],
  };
}

let defaultSessionState: AgentA2SessionState = createAgentA2State();

export function resetAgentA2Session(): void {
  defaultSessionState = createAgentA2State();
}

/**
 * Analyzes a Vietnamese learner's English utterance using the exported A2 model
 * rules combined with phonetic/grapheme and syntactic heuristics.
 * Runs 100% locally with zero external LLM API calls.
 */
export function analyzeAgentA2(
  input: AgentA2Input,
  options?: AgentA2AnalyzeOptions
): AgentA2Output {
  const state = options?.state ?? defaultSessionState;
  const transcript = (input.userTranscript ?? '').trim();

  if (!transcript) {
    return {
      errorsInline: [],
      toA3: {
        errorCount: 0,
        errorTypes: [],
        severity: 'none',
        repeatedPattern: false,
        shouldPause: false,
        pauseReason: '',
      },
    };
  }

  state.turnCount += 1;

  const alternatives = normalizeAlternativeStrings(input.speechRecognitionAlternatives);
  const targetVocab = extractTargetVocabulary(input.scenarioContext);
  const tokens = tokenizeWithSpans(transcript);

  const candidates: SpanCandidate[] = [];
  detectSpellingTypos(tokens, targetVocab, candidates);
  detectExportedModelPatterns(transcript, candidates);
  detectDroppedFinalConsonants(transcript, tokens, alternatives, targetVocab, candidates);
  detectPastTenseOmission(transcript, tokens, candidates);
  detectSubjectVerbAgreement(transcript, candidates);
  detectArticleAndPrepositionHeuristics(transcript, candidates);
  detectVietnameseCalques(transcript, candidates);

  const errorsInline = resolveNonOverlappingErrors(candidates);
  const errorTypes = Array.from(new Set(errorsInline.map((e) => e.category)));

  const priorTypes = new Set(state.recentErrorTypes.flat());
  const hasWithinTurnRepeat = errorTypes.some(
    (cat) => errorsInline.filter((e) => e.category === cat).length >= 2
  );
  const repeatedPattern =
    hasWithinTurnRepeat || errorTypes.some((cat) => priorTypes.has(cat));

  state.recentErrorTypes.push(errorTypes);
  if (state.recentErrorTypes.length > RECENT_HISTORY_WINDOW) {
    state.recentErrorTypes.shift();
  }

  const severity = computeSeverity(errorsInline, errorTypes, repeatedPattern);
  const { shouldPause, pauseReason } = evaluatePauseDecision(
    severity,
    errorTypes,
    repeatedPattern,
    state
  );

  return {
    errorsInline,
    toA3: {
      errorCount: errorsInline.length,
      errorTypes,
      severity,
      repeatedPattern,
      shouldPause,
      pauseReason,
    },
  };
}

/**
 * Creates an isolated stateful Agent A2 analyzer instance for a conversation.
 */
export function createAgentA2Analyzer(initialState?: AgentA2SessionState) {
  const state = initialState ?? createAgentA2State();
  return {
    analyze: (input: AgentA2Input): AgentA2Output => analyzeAgentA2(input, { state }),
    getState: (): AgentA2SessionState => ({
      turnCount: state.turnCount,
      lastPauseTurn: state.lastPauseTurn,
      recentErrorTypes: state.recentErrorTypes.map((arr) => [...arr]),
    }),
    reset: () => {
      state.turnCount = 0;
      state.lastPauseTurn = null;
      state.recentErrorTypes = [];
    },
  };
}
