import {
  extractDiffSpansFromPair,
  tokenizeDiffUnits,
  type RemoteA2Response,
} from './a2Hybrid';
import type { AgentA2InlineError, AgentA2Output, AgentA2Severity } from './agentA2';

export type ErrantEditTag =
  | 'VERB:SVA'
  | 'VERB:TENSE'
  | 'VERB:FORM'
  | 'VERB'
  | 'DET'
  | 'PREP'
  | 'SPELL'
  | 'ORTH'
  | 'PRON'
  | 'NOUN:NUM'
  | 'NOUN:POSS'
  | 'CONJ'
  | 'WO'
  | 'PUNCT'
  | 'PART'
  | 'OTHER';

export interface GramformerEdit {
  errantType: ErrantEditTag;
  op: 'replace' | 'insert' | 'delete';
  origText: string;
  origStart: number;
  origEnd: number;
  corrText: string;
  corrStart: number;
  corrEnd: number;
  category: string;
}

export interface PlatformSentenceComparison {
  original: string;
  corrected: string;
  changeType: 'No change' | 'Minor Fix' | 'Structural Rewrite' | 'Multiple Corrections';
}

export interface PlatformAnalytics {
  grammarScore: number;
  readabilityScore: number;
  clarityScore: number;
  writingLevel: 'Advanced' | 'Upper-Intermediate' | 'Intermediate' | 'Elementary' | 'Beginner';
  fluencyImprovement: string;
  sentenceComparisons: PlatformSentenceComparison[];
}

const ARTICLES = new Set(['a', 'an', 'the']);
const PREPOSITIONS = new Set([
  'in', 'on', 'at', 'to', 'for', 'from', 'by', 'with', 'about', 'of', 'into', 'onto', 'over', 'under',
]);
const CONJUNCTIONS = new Set([
  'and', 'but', 'or', 'so', 'because', 'although', 'though', 'while', 'since', 'if', 'unless', 'when',
]);
const PRONOUNS = new Set([
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'he', 'him', 'his', 'she', 'her', 'hers',
  'it', 'its', 'we', 'us', 'our', 'ours', 'they', 'them', 'their', 'theirs',
]);
const AUX_OR_COPULA = new Set([
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', "don't", "doesn't", "didn't",
  'have', 'has', 'had', "haven't", "hasn't", "hadn't",
  'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must',
]);
const MODAL_TOKENS = new Set(['will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must', 'to']);
const IRREGULAR_PAST_TOKENS = new Set([
  'went', 'came', 'saw', 'did', 'ate', 'bought', 'took', 'made', 'gave', 'got', 'had',
  'was', 'were', 'told', 'said', 'spoke', 'wrote', 'met', 'found', 'thought', 'felt',
  'brought', 'heard', 'slept', 'ran', 'spent', 'left', 'forgot', 'began', 'drank', 'won',
  'paid', 'sent', 'taught', 'caught', 'broke', 'chose', 'wore', 'swam', 'sang', 'flew',
  'drove', 'kept', 'knew', 'understood', 'gone', 'been', 'done', 'seen', 'written', 'spoken',
]);
const NON_STANDARD_INFLECTIONS = new Set(['buyed', 'goed', 'eated', 'comed', 'seed', 'telled', 'maked', 'runned', 'drived', 'writed']);
const PUNCTUATION_TOKENS = new Set(['.', ',', '!', '?', ';', ':']);
const NON_BLOCKING_CATEGORIES = new Set([
  'natural_phrasing',
  'grammatically_valid_but_formal_or_stiff',
]);

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function classifyErrantTag(
  origTokens: string[],
  corrTokens: string[],
  fullOrigTokens: string[],
  origStart: number
): ErrantEditTag {
  const oJoined = origTokens.join(' ').trim();
  const cJoined = corrTokens.join(' ').trim();
  const oLow = oJoined.toLowerCase();
  const cLow = cJoined.toLowerCase();

  if (origTokens.length === 1 && corrTokens.length === 1) {
    if (PUNCTUATION_TOKENS.has(oLow) || PUNCTUATION_TOKENS.has(cLow)) return 'PUNCT';
    if (oLow === cLow && oJoined !== cJoined) return 'ORTH';
    if (ARTICLES.has(oLow) || ARTICLES.has(cLow)) return 'DET';
    if (PREPOSITIONS.has(oLow) || PREPOSITIONS.has(cLow)) return 'PREP';
    if (PRONOUNS.has(oLow) || PRONOUNS.has(cLow)) return 'PRON';
    if (CONJUNCTIONS.has(oLow) || CONJUNCTIONS.has(cLow)) return 'CONJ';

    const svaPairs = new Set(['am', 'is', 'are', 'was', 'were', 'has', 'have', 'do', 'does', "don't", "doesn't"]);
    if (svaPairs.has(oLow) && svaPairs.has(cLow)) {
      if ((oLow === 'is' && cLow === 'was') || (oLow === 'are' && cLow === 'were') || (oLow === 'have' && cLow === 'had') || (oLow === 'do' && cLow === 'did')) {
        return 'VERB:TENSE';
      }
      return 'VERB:SVA';
    }

    if (
      NON_STANDARD_INFLECTIONS.has(oLow) ||
      IRREGULAR_PAST_TOKENS.has(cLow) ||
      IRREGULAR_PAST_TOKENS.has(oLow) ||
      (cLow.endsWith('ed') && cLow.startsWith(oLow.slice(0, 3))) ||
      (oLow.endsWith('ed') && oLow.startsWith(cLow.slice(0, 3)))
    ) {
      const prevTok = origStart > 0 ? fullOrigTokens[origStart - 1]?.toLowerCase() : '';
      if (MODAL_TOKENS.has(prevTok) || prevTok === 'was' || prevTok === 'were') {
        return 'VERB:FORM';
      }
      return 'VERB:TENSE';
    }

    // Singular vs plural noun / 3rd-person -s verb inflection
    if (cLow === `${oLow}s` || cLow === `${oLow}es` || oLow === `${cLow}s` || oLow === `${cLow}es`) {
      const prevTok = origStart > 0 ? fullOrigTokens[origStart - 1]?.toLowerCase() : '';
      if (['a', 'an', 'one', 'two', 'three', 'four', 'five', 'many', 'several', 'these', 'those', 'some', 'my', 'the'].includes(prevTok)) {
        return 'NOUN:NUM';
      }
      return 'VERB:SVA';
    }

    if (oLow.endsWith("'s") !== cLow.endsWith("'s")) {
      return 'NOUN:POSS';
    }

    if (levenshtein(oLow, cLow) <= 2 && /^[a-z]+$/.test(oLow) && /^[a-z]+$/.test(cLow)) {
      return 'SPELL';
    }
  }

  // Multi-token or insertion/deletion checks
  const oWords = oLow.split(/\s+/).filter(Boolean);
  const cWords = cLow.split(/\s+/).filter(Boolean);

  if (
    cWords.some((w) => ARTICLES.has(w)) &&
    !oWords.some((w) => ARTICLES.has(w)) &&
    cWords.length === oWords.length + 1
  ) {
    return 'DET';
  }
  if (
    oWords.some((w) => ARTICLES.has(w)) &&
    !cWords.some((w) => ARTICLES.has(w))
  ) {
    return 'DET';
  }
  if (
    (cWords.some((w) => AUX_OR_COPULA.has(w)) && !oWords.some((w) => AUX_OR_COPULA.has(w))) ||
    (oWords.some((w) => AUX_OR_COPULA.has(w)) && cWords.some((w) => AUX_OR_COPULA.has(w)))
  ) {
    if (cWords.some((w) => ['am', 'is', 'are', 'was', 'were'].includes(w))) {
      return 'VERB';
    }
    return 'VERB:FORM';
  }
  if (
    cWords.some((w) => PREPOSITIONS.has(w)) !== oWords.some((w) => PREPOSITIONS.has(w))
  ) {
    return 'PREP';
  }
  if (
    oWords.length > 1 &&
    oWords.length === cWords.length &&
    [...oWords].sort().join(' ') === [...cWords].sort().join(' ')
  ) {
    return 'WO';
  }
  if (cWords.some((w) => CONJUNCTIONS.has(w)) || oWords.some((w) => CONJUNCTIONS.has(w))) {
    return 'CONJ';
  }

  return 'OTHER';
}

export function mapErrantTagToA2Category(
  tag: ErrantEditTag,
  span: string,
  correction: string
): string {
  const sLow = span.toLowerCase();
  const cLow = correction.toLowerCase();

  switch (tag) {
    case 'VERB:SVA':
      return 'subject_verb_agreement_error';
    case 'VERB:TENSE':
      return 'wrong_tense_past_vs_present';
    case 'VERB:FORM':
      return 'wrong_verb_form_after_auxiliary_or_modal';
    case 'VERB':
      return 'missing_auxiliary_or_helping_verb';
    case 'DET': {
      const sHasArt = /\b(a|an|the)\b/i.test(sLow);
      const cHasArt = /\b(a|an|the)\b/i.test(cLow);
      if (sHasArt && !cHasArt) return 'superfluous_or_wrong_article';
      if (sHasArt && cHasArt) return 'superfluous_or_wrong_article';
      return 'missing_article_a_an_the';
    }
    case 'PREP':
      return /\b(in|on|at)\b/i.test(sLow) && /\b(in|on|at)\b/i.test(cLow)
        ? 'wrong_preposition_in_on_at_time_place'
        : 'missing_or_extra_preposition';
    case 'SPELL':
      return 'spelling_typo_single_char';
    case 'ORTH':
      return 'capitalization_error';
    case 'PRON':
      return 'pronoun_case_or_form_error';
    case 'NOUN:NUM':
      return 'plural_s_omission_on_countable_noun';
    case 'NOUN:POSS':
      return 'possessive_structure_error';
    case 'CONJ':
      return 'conjunction_or_connector_error';
    case 'WO':
      return 'word_order_adverb_or_modifier_placement';
    case 'PUNCT':
      return 'punctuation_or_apostrophe_error';
    case 'PART':
      return 'phrasal_verb_particle_error';
    default:
      return 'ambiguous_or_garbled_syntax';
  }
}

/**
 * Port chuẩn theo `Gramformer.get_edits(orig, cor)` kết hợp align LCS:
 * Trả về danh sách edit có gắn nhãn ERRANT + ánh xạ về hệ thống 56 nhãn A2.
 */
export function extractGramformerEdits(
  original: string,
  corrected: string
): GramformerEdit[] {
  const src = tokenizeDiffUnits(original);
  const tgt = tokenizeDiffUnits(corrected);
  if (src.length === 0 || tgt.length === 0) return [];
  if (src.join('\u0001') === tgt.join('\u0001')) return [];

  const n = src.length;
  const m = tgt.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (src[i] === tgt[j]) {
        dp[i][j] = 2 + dp[i + 1][j + 1];
      } else if (src[i].toLowerCase() === tgt[j].toLowerCase()) {
        dp[i][j] = Math.max(1 + dp[i + 1][j + 1], dp[i + 1][j], dp[i][j + 1]);
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawSteps: Array<{ equal: boolean; caseOnly?: boolean; si?: number; tj?: number }> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (src[i] === tgt[j]) {
      rawSteps.push({ equal: true, si: i, tj: j });
      i++;
      j++;
    } else if (
      src[i].toLowerCase() === tgt[j].toLowerCase() &&
      1 + dp[i + 1][j + 1] >= dp[i + 1][j] &&
      1 + dp[i + 1][j + 1] >= dp[i][j + 1]
    ) {
      rawSteps.push({ equal: false, caseOnly: true, si: i, tj: j });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawSteps.push({ equal: false, si: i });
      i++;
    } else {
      rawSteps.push({ equal: false, tj: j });
      j++;
    }
  }
  while (i < n) rawSteps.push({ equal: false, si: i++ });
  while (j < m) rawSteps.push({ equal: false, tj: j++ });

  const blocks: Array<{ i1: number; i2: number; j1: number; j2: number }> = [];
  let curI1: number | null = null;
  let curI2 = 0;
  let curJ1: number | null = null;
  let curJ2 = 0;
  let baseI = 0;
  let baseJ = 0;

  const flush = () => {
    const i1 = curI1 ?? baseI;
    const i2 = curI1 !== null ? curI2 : baseI;
    const j1 = curJ1 ?? baseJ;
    const j2 = curJ1 !== null ? curJ2 : baseJ;
    if (i1 !== i2 || j1 !== j2) blocks.push({ i1, i2, j1, j2 });
    curI1 = null;
    curJ1 = null;
  };

  for (const step of rawSteps) {
    if (step.equal && step.si !== undefined && step.tj !== undefined) {
      flush();
      baseI = step.si + 1;
      baseJ = step.tj + 1;
    } else if (step.caseOnly && step.si !== undefined && step.tj !== undefined) {
      flush();
      blocks.push({ i1: step.si, i2: step.si + 1, j1: step.tj, j2: step.tj + 1 });
      baseI = step.si + 1;
      baseJ = step.tj + 1;
    } else {
      if (step.si !== undefined) {
        if (curI1 === null) curI1 = step.si;
        curI2 = step.si + 1;
        baseI = step.si + 1;
      }
      if (step.tj !== undefined) {
        if (curJ1 === null) curJ1 = step.tj;
        curJ2 = step.tj + 1;
        baseJ = step.tj + 1;
      }
    }
  }
  flush();

  const edits: GramformerEdit[] = [];
  for (const b of blocks) {
    const origSlice = src.slice(b.i1, b.i2);
    const corrSlice = tgt.slice(b.j1, b.j2);
    const rawOrig = origSlice.join(' ').trim();
    const rawCorr = corrSlice.join(' ').trim();

    if (!rawOrig && PUNCTUATION_TOKENS.has(rawCorr)) continue;
    if (PUNCTUATION_TOKENS.has(rawOrig) && PUNCTUATION_TOKENS.has(rawCorr)) continue;

    // Bỏ qua lỗi viết hoa đơn lẻ ở đầu câu nếu câu gốc bắt đầu bằng chữ thường nhưng đúng ngữ pháp
    const isInitialCapOnly =
      b.i1 === 0 &&
      origSlice.length === 1 &&
      corrSlice.length === 1 &&
      rawOrig.toLowerCase() === rawCorr.toLowerCase() &&
      rawOrig.toLowerCase() !== 'i';

    if (isInitialCapOnly && blocks.length === 1) {
      continue;
    }

    const errantType = classifyErrantTag(origSlice, corrSlice, src, b.i1);
    if (errantType === 'PUNCT') continue;

    let displayOrig = rawOrig;
    let displayCorr = rawCorr;
    const op: GramformerEdit['op'] =
      !rawOrig ? 'insert' : !rawCorr ? 'delete' : 'replace';

    if (!displayOrig) {
      if (b.i1 > 0) {
        const anchor = src[b.i1 - 1];
        displayOrig = anchor;
        displayCorr = `${anchor} ${rawCorr}`.trim();
      } else if (b.i2 < src.length) {
        const anchor = src[b.i2];
        displayOrig = anchor;
        displayCorr = `${rawCorr} ${anchor}`.trim();
      }
    } else if (!displayCorr) {
      if (b.i1 > 0) {
        const anchor = src[b.i1 - 1];
        displayOrig = src.slice(b.i1 - 1, b.i2).join(' ').trim();
        displayCorr = anchor;
      } else if (b.i2 < src.length) {
        const anchor = src[b.i2];
        displayOrig = src.slice(b.i1, b.i2 + 1).join(' ').trim();
        displayCorr = anchor;
      }
    }

    if (!displayOrig || !displayCorr || displayOrig === displayCorr) continue;

    edits.push({
      errantType,
      op,
      origText: displayOrig,
      origStart: b.i1,
      origEnd: b.i2,
      corrText: displayCorr,
      corrStart: b.j1,
      corrEnd: b.j2,
      category: mapErrantTagToA2Category(errantType, displayOrig, displayCorr),
    });
  }

  return edits;
}

/**
 * Port chuẩn hàm `Gramformer.highlight(orig, cor)` tạo thẻ inline `<c>`, `<a>`, `<d>`.
 */
export function highlightGramformer(original: string, edits: GramformerEdit[]): string {
  const tokens = tokenizeDiffUnits(original);
  if (tokens.length === 0 || edits.length === 0) return original;

  const ignoreIndexes = new Set<number>();
  for (const edit of edits) {
    for (let k = edit.origStart + 1; k < edit.origEnd; k++) {
      ignoreIndexes.add(k);
    }
    if (edit.op === 'insert') {
      const pos = edit.origStart > 0 ? edit.origStart - 1 : Math.min(tokens.length - 1, edit.origStart);
      tokens[pos] = `<a type='${edit.errantType}' edit='${edit.corrText}'>${tokens[pos]}</a>`;
    } else if (edit.op === 'delete') {
      const pos = Math.min(tokens.length - 1, edit.origStart);
      tokens[pos] = `<d type='${edit.errantType}' edit=''>${edit.origText}</d>`;
    } else {
      const pos = Math.min(tokens.length - 1, edit.origStart);
      tokens[pos] = `<c type='${edit.errantType}' edit='${edit.corrText}'>${edit.origText}</c>`;
    }
  }

  return tokens.filter((_, idx) => !ignoreIndexes.has(idx)).join(' ');
}

/**
 * Tách câu theo ranh giới dấu chấm câu giống spaCy `doc.sents` trong AI-Grammar-Analysis-Platform.
 */
export function splitSentencesForGec(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.match(/[^.!?]+[.!?]*/g) ?? [trimmed];
  return parts.map((s) => s.trim()).filter(Boolean);
}

function countSyllables(word: string): number {
  const w = word.toLowerCase();
  const matches = w.match(/[aeiouy]+/g);
  let count = matches ? matches.length : 1;
  if (w.endsWith('e') && count > 1) count -= 1;
  return Math.max(1, count);
}

/**
 * Port Module 3 & Module 4 của `AI-Grammar-Analysis-Platform/backend/main.py`:
 * tính Flesch Readability, Grammar Score, Clarity Score, Writing Level và Sentence Comparisons.
 */
export function computePlatformAnalytics(
  originalText: string,
  sentencePairs: Array<{ original: string; corrected: string }>,
  errorCount: number
): PlatformAnalytics {
  const words = originalText.match(/\b\w+\b/g) ?? [];
  const sentences = splitSentencesForGec(originalText);
  const wordCount = Math.max(words.length, 1);
  const sentCount = Math.max(sentences.length, 1);

  const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const asl = words.length / sentCount;
  const asw = syllables / wordCount;
  const readabilityRaw = words.length === 0 ? 50 : 206.835 - 1.015 * asl - 84.6 * asw;
  const readabilityScore = Math.round(Math.max(0, Math.min(100, readabilityRaw)) * 10) / 10;

  const grammarScore = Math.max(
    0,
    Math.round((100 - errorCount * 3 * (10 / wordCount) * 10) * 10) / 10
  );

  const uniqueRatio = new Set(words.map((w) => w.toLowerCase())).size / wordCount;
  const lens = sentences.map((s) => (s.match(/\b\w+\b/g) ?? []).length);
  const meanLen = lens.reduce((a, b) => a + b, 0) / Math.max(lens.length, 1);
  const variance =
    lens.length > 0
      ? lens.reduce((a, l) => a + (l - meanLen) ** 2, 0) / lens.length
      : 0;
  const clarityScore = Math.round(Math.max(0, Math.min(100, 50 + uniqueRatio * 30 - variance * 0.5)) * 10) / 10;

  const avg = (grammarScore + readabilityScore) / 2;
  const writingLevel: PlatformAnalytics['writingLevel'] =
    avg >= 85
      ? 'Advanced'
      : avg >= 70
        ? 'Upper-Intermediate'
        : avg >= 55
          ? 'Intermediate'
          : avg >= 40
            ? 'Elementary'
            : 'Beginner';

  const sentenceComparisons: PlatformSentenceComparison[] = sentencePairs.map(({ original, corrected }) => {
    if (original.trim().toLowerCase() === corrected.trim().toLowerCase()) {
      return { original, corrected, changeType: 'No change' };
    }
    const origW = original.trim().split(/\s+/);
    const corrW = corrected.trim().split(/\s+/);
    if (origW.length !== corrW.length) {
      return { original, corrected, changeType: 'Structural Rewrite' };
    }
    const diffs = origW.filter((w, idx) => w !== corrW[idx]).length;
    return {
      original,
      corrected,
      changeType: diffs <= 2 ? 'Minor Fix' : 'Multiple Corrections',
    };
  });

  const changed = sentenceComparisons.filter((c) => c.changeType !== 'No change').length;
  const fluencyImprovement =
    changed === 0
      ? 'The text is already grammatically well-formed.'
      : `${changed} of ${sentenceComparisons.length} sentence(s) corrected for grammar and fluency.`;

  return {
    grammarScore,
    readabilityScore,
    clarityScore,
    writingLevel,
    fluencyImprovement,
    sentenceComparisons,
  };
}

function normalizeSpanKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const HIGH_CONFIDENCE_LOCAL_FALLBACK_CATEGORIES = new Set<string>([
  'code_switching_or_untranslated_l1',
  'non_word_or_gibberish',
  'awkward_request_or_ordering_phrasing',
  'pronoun_case_or_form_error',
  'missing_key_content_word',
  'word_order_question_inversion_error',
  'negation_error_double_or_wrong_do',
]);

/**
 * Kết hợp kết quả từ mô hình Neural GEC (Gramformer / vennify-t5-base ONNX)
 * với bộ bắt lỗi đặc thù người Việt (`agentA2.ts`).
 * Khác với `mergeA2Analyses` cũ: ưu tiên tuyệt đối bản sửa của Transformer GEC
 * cho cấu trúc ngữ pháp, chỉ giữ các lỗi L1/gibberish/register đặc thù không trùng lặp.
 */
export function combineNeuralAndLocalA2(
  localResult: AgentA2Output,
  neuralResult: RemoteA2Response | null | undefined,
  transcript: string
): AgentA2Output {
  const cleanTranscript = transcript.trim();
  if (!neuralResult || !cleanTranscript) {
    return localResult;
  }

  // Luôn giữ nguyên blocker toàn câu (tiếng Việt chưa dịch / chuỗi vô nghĩa)
  if (
    localResult.errorsInline.some(
      (e) =>
        e.category === 'code_switching_or_untranslated_l1' ||
        e.category === 'non_word_or_gibberish'
    )
  ) {
    return localResult;
  }

  const neuralCorrected = neuralResult.correctedSentence?.trim() || '';
  const neuralErrors: AgentA2InlineError[] = Array.isArray(neuralResult.errorsInline)
    ? neuralResult.errorsInline.filter(
        (e): e is AgentA2InlineError =>
          Boolean(e && typeof e.span === 'string' && typeof e.correction === 'string') &&
          e.span.trim() !== e.correction.trim()
      )
    : [];

  // Bổ sung các lỗi đặc thù người Việt (như "me want a hot coffee", "How to...", "Why you no...", "Is very delicious")
  // mà mô hình T5 chuẩn hóa văn viết thường bỏ sót hoặc không chuyển sang cấu trúc tự nhiên.
  const specializedLocalErrors = localResult.errorsInline.filter((lErr) =>
    HIGH_CONFIDENCE_LOCAL_FALLBACK_CATEGORIES.has(lErr.category)
  );

  // Nếu Neural GEC không phát hiện lỗi nào và không có sửa đổi câu:
  if (
    neuralErrors.length === 0 &&
    (!neuralCorrected || neuralCorrected.toLowerCase() === cleanTranscript.toLowerCase())
  ) {
    if (specializedLocalErrors.length > 0) {
      return localResult;
    }
    return {
      errorsInline: [],
      correctedSentence: cleanTranscript,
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

  // Nếu Neural GEC đã bắt lỗi & sửa câu: lấy Neural GEC làm gốc và gộp thêm lỗi đặc thù không chồng lấn
  const combinedErrors: AgentA2InlineError[] =
    neuralErrors.length > 0
      ? [...neuralErrors]
      : extractDiffSpansFromPair(cleanTranscript, neuralCorrected).map((d) => {
          const edits = extractGramformerEdits(cleanTranscript, neuralCorrected);
          const matched = edits.find(
            (ed) => normalizeSpanKey(ed.origText) === normalizeSpanKey(d.span)
          );
          return {
            category: matched?.category ?? 'ambiguous_or_garbled_syntax',
            span: d.span,
            correction: d.correction,
            reasonShort: `Replace "${d.span}" with "${d.correction}" for natural grammar.`,
          };
        });

  let finalCorrected = neuralCorrected || cleanTranscript;

  for (const lErr of specializedLocalErrors) {
    const lKey = normalizeSpanKey(lErr.span);
    const overlaps = combinedErrors.some((nErr) => {
      const nKey = normalizeSpanKey(nErr.span);
      return nKey === lKey || nKey.includes(lKey) || lKey.includes(nKey);
    });
    if (!overlaps) {
      combinedErrors.push(lErr);
      if (lErr.category === 'awkward_request_or_ordering_phrasing' && localResult.correctedSentence) {
        finalCorrected = localResult.correctedSentence;
      } else if (lErr.span && lErr.correction) {
        const escaped = lErr.span.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        finalCorrected = finalCorrected.replace(new RegExp(`\\b${escaped}\\b`, 'i'), lErr.correction);
      }
    } else if (
      lErr.category === 'awkward_request_or_ordering_phrasing' &&
      localResult.correctedSentence
    ) {
      // Với câu gọi món kiểu "me want a hot coffee", bản sửa lịch sự của local ("I would like..., please.") chuẩn ngữ cảnh hơn
      finalCorrected = localResult.correctedSentence;
      const idx = combinedErrors.findIndex((nErr) => {
        const nKey = normalizeSpanKey(nErr.span);
        return nKey === lKey || nKey.includes(lKey) || lKey.includes(nKey);
      });
      if (idx >= 0) combinedErrors[idx] = lErr;
    }
  }

  const errorTypes = Array.from(new Set(combinedErrors.map((e) => e.category)));
  const hasBlocking = errorTypes.some((c) => !NON_BLOCKING_CATEGORIES.has(c));
  const severity: AgentA2Severity =
    combinedErrors.length === 0
      ? 'none'
      : !hasBlocking
        ? 'low'
        : combinedErrors.length >= 2 || localResult.toA3.repeatedPattern
          ? 'high'
          : 'medium';

  return {
    errorsInline: combinedErrors,
    correctedSentence: finalCorrected,
    toA3: {
      errorCount: combinedErrors.length,
      errorTypes,
      severity,
      repeatedPattern: localResult.toA3.repeatedPattern,
      shouldPause: combinedErrors.length > 0 && hasBlocking,
      pauseReason: hasBlocking
        ? `Gramformer GEC detected ${combinedErrors.length} grammar/fluency issue(s).`
        : '',
    },
  };
}
