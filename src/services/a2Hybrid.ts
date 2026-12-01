import type {
  AgentA2InlineError,
  AgentA2Output,
  AgentA2Severity,
} from './agentA2';

export interface DiffSpan {
  span: string;
  correction: string;
}

export interface RemoteA2ClassifierHint {
  category?: string;
  confidence?: number;
  pauseProb?: number;
  predictedLabels?: Array<{
    category: string;
    confidence: number;
  }>;
}

export interface RemoteA2Response extends Partial<AgentA2Output> {
  engine?: string;
  classifierHint?: RemoteA2ClassifierHint;
  remoteUsed?: boolean;
}

const NON_BLOCKING_STYLE_CATEGORIES = new Set<string>([
  'natural_phrasing',
  'grammatically_valid_but_formal_or_stiff',
]);

const PUNCTUATION_ONLY_SET = new Set(['.', ',', '!', '?', ';', ':']);

const SUBJECT_PRONOUN_CORRECTIONS: Record<string, string> = {
  me: 'i',
  him: 'he',
  her: 'she',
  them: 'they',
  us: 'we',
};

const AUXILIARY_TOKENS = new Set([
  'am',
  'is',
  'are',
  'was',
  'were',
  'do',
  'does',
  'did',
  'have',
  'has',
  'had',
  'will',
  'would',
  'can',
  'could',
  'should',
]);

export function tokenizeDiffUnits(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return trimmed.match(/[A-Za-z0-9'’]+|[.,!?;:]/g) ?? [];
}

function joinTokens(tokens: string[]): string {
  return tokens.join(' ').trim();
}

/**
 * Word-level LCS diff matching `a2_server/server.py::extract_diff_spans` semantics.
 * Extracts minimal human-readable replacement spans from an (original, corrected) pair
 * while ignoring trivial trailing punctuation-only diffs.
 */
export function extractDiffSpansFromPair(
  original: string,
  corrected: string
): DiffSpan[] {
  const src = tokenizeDiffUnits(original);
  const tgt = tokenizeDiffUnits(corrected);

  if (src.length === 0 || tgt.length === 0) return [];
  if (src.join('\u0001') === tgt.join('\u0001')) return [];

  const n = src.length;
  const m = tgt.length;

  // Case-aware LCS DP table: exact match scores 2, case-only match scores 1
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0)
  );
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

  type Op = {
    tag: 'equal' | 'replace' | 'delete' | 'insert';
    i1: number;
    i2: number;
    j1: number;
    j2: number;
  };

  // Backtrack aligned segments; isolate case-only changes as standalone edits
  const rawOps: Array<{ equal: boolean; caseOnly?: boolean; si?: number; tj?: number }> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (src[i] === tgt[j]) {
      rawOps.push({ equal: true, si: i, tj: j });
      i++;
      j++;
    } else if (
      src[i].toLowerCase() === tgt[j].toLowerCase() &&
      1 + dp[i + 1][j + 1] >= dp[i + 1][j] &&
      1 + dp[i + 1][j + 1] >= dp[i][j + 1]
    ) {
      rawOps.push({ equal: false, caseOnly: true, si: i, tj: j });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ equal: false, si: i });
      i++;
    } else {
      rawOps.push({ equal: false, tj: j });
      j++;
    }
  }
  while (i < n) {
    rawOps.push({ equal: false, si: i });
    i++;
  }
  while (j < m) {
    rawOps.push({ equal: false, tj: j });
    j++;
  }

  const ops: Op[] = [];
  let curSiStart: number | null = null;
  let curSiEnd = 0;
  let curTjStart: number | null = null;
  let curTjEnd = 0;
  let curBaseI = 0;
  let curBaseJ = 0;

  const flushDiff = () => {
    const i1 = curSiStart ?? curBaseI;
    const i2 = curSiStart !== null ? curSiEnd : curBaseI;
    const j1 = curTjStart ?? curBaseJ;
    const j2 = curTjStart !== null ? curTjEnd : curBaseJ;
    if (i1 !== i2 || j1 !== j2) {
      const tag: Op['tag'] =
        i1 !== i2 && j1 !== j2 ? 'replace' : i1 !== i2 ? 'delete' : 'insert';
      ops.push({ tag, i1, i2, j1, j2 });
    }
    curSiStart = null;
    curTjStart = null;
  };

  for (const step of rawOps) {
    if (step.equal && step.si !== undefined && step.tj !== undefined) {
      flushDiff();
      curBaseI = step.si + 1;
      curBaseJ = step.tj + 1;
    } else if (step.caseOnly && step.si !== undefined && step.tj !== undefined) {
      flushDiff();
      ops.push({ tag: 'replace', i1: step.si, i2: step.si + 1, j1: step.tj, j2: step.tj + 1 });
      curBaseI = step.si + 1;
      curBaseJ = step.tj + 1;
    } else {
      if (step.si !== undefined) {
        if (curSiStart === null) curSiStart = step.si;
        curSiEnd = step.si + 1;
        curBaseI = step.si + 1;
      }
      if (step.tj !== undefined) {
        if (curTjStart === null) curTjStart = step.tj;
        curTjEnd = step.tj + 1;
        curBaseJ = step.tj + 1;
      }
    }
  }
  flushDiff();

  const edits: DiffSpan[] = [];
  for (const op of ops) {
    let span = joinTokens(src.slice(op.i1, op.i2));
    let corr = joinTokens(tgt.slice(op.j1, op.j2));

    if (!span && !corr) continue;

    // Skip trivial punctuation-only insertions/replacements (e.g., adding "." or "?")
    if (!span && PUNCTUATION_ONLY_SET.has(corr)) continue;
    if (PUNCTUATION_ONLY_SET.has(span) && PUNCTUATION_ONLY_SET.has(corr)) continue;

    // Anchor pure insertions onto preceding token (or following token if at start)
    if (!span) {
      if (op.i1 > 0) {
        const anchor = src[op.i1 - 1];
        span = anchor;
        corr = `${anchor} ${corr}`.trim();
      } else if (op.i2 < src.length) {
        const anchor = src[op.i2];
        span = anchor;
        corr = `${corr} ${anchor}`.trim();
      }
    } else if (!corr) {
      // Anchor pure deletions onto preceding token when available
      if (op.i1 > 0) {
        const anchor = src[op.i1 - 1];
        span = joinTokens(src.slice(op.i1 - 1, op.i2));
        corr = anchor;
      } else if (op.i2 < src.length) {
        const anchor = src[op.i2];
        span = joinTokens(src.slice(op.i1, op.i2 + 1));
        corr = anchor;
      }
    }

    if (!span || !corr || span === corr) continue;
    edits.push({ span, correction: corr });
  }

  return edits;
}

export function inferDiffCategory(
  span: string,
  correction: string,
  fallbackCategory = 'ambiguous_or_garbled_syntax'
): string {
  const sLow = span.toLowerCase().trim();
  const cLow = correction.toLowerCase().trim();

  if (sLow === cLow && span !== correction) {
    return 'capitalization_error';
  }
  if (SUBJECT_PRONOUN_CORRECTIONS[sLow] === cLow) {
    return 'pronoun_case_or_form_error';
  }
  if (
    /\bwant\b/i.test(sLow) &&
    /\bwould\s+like\b/i.test(cLow)
  ) {
    return 'awkward_request_or_ordering_phrasing';
  }
  if (/\bthere\s+(have|has)\b/i.test(sLow) && /\bthere\s+(is|are)\b/i.test(cLow)) {
    return 'subject_verb_agreement_error';
  }
  if (/\b(no|not)\b/i.test(sLow) && /\b(don't|doesn't|didn't|aren't|isn't)\b/i.test(cLow)) {
    return 'negation_error_double_or_wrong_do';
  }
  if (
    cLow.split(/\s+/).some((w) => AUXILIARY_TOKENS.has(w)) &&
    !sLow.split(/\s+/).some((w) => AUXILIARY_TOKENS.has(w))
  ) {
    return 'missing_auxiliary_or_helping_verb';
  }
  if (
    /\b(a|an|the)\b/i.test(cLow) &&
    !/\b(a|an|the)\b/i.test(sLow)
  ) {
    return 'missing_article_a_an_the';
  }
  if (
    !fallbackCategory ||
    NON_BLOCKING_STYLE_CATEGORIES.has(fallbackCategory)
  ) {
    return 'ambiguous_or_garbled_syntax';
  }
  return fallbackCategory;
}

function normalizeTokenKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function spansOverlapOrDuplicate(a: AgentA2InlineError, b: AgentA2InlineError): boolean {
  const aSpan = normalizeTokenKey(a.span);
  const bSpan = normalizeTokenKey(b.span);
  const aCorr = normalizeTokenKey(a.correction);
  const bCorr = normalizeTokenKey(b.correction);

  if (!aSpan || !bSpan) return false;
  if (aSpan === bSpan && aCorr === bCorr) return true;
  if (aSpan === bSpan) return true;
  if (aSpan.includes(bSpan) || bSpan.includes(aSpan)) return true;
  return false;
}

function computeHybridSeverity(
  errors: AgentA2InlineError[],
  errorTypes: string[],
  repeatedPattern: boolean,
  localSeverity: AgentA2Severity
): AgentA2Severity {
  if (errors.length === 0) return 'none';
  if (errorTypes.every((t) => NON_BLOCKING_STYLE_CATEGORIES.has(t))) {
    return 'low';
  }
  if (errors.length >= 2 || repeatedPattern || localSeverity === 'high') {
    return 'high';
  }
  return 'medium';
}

/**
 * Merges fast deterministic local Agent A2 diagnostics with optional neural
 * Seq2Seq + DistilBERT remote results from the Python A2 server (`a2_server`).
 * Never drops deterministic local catches (L1 code-switching, gibberish,
 * ordering register, typos, pronouns) and cleanly incorporates novel structural
 * GEC rewrites when available.
 */
export function mergeA2Analyses(
  localResult: AgentA2Output,
  remoteResult: RemoteA2Response | null | undefined,
  transcript: string
): AgentA2Output {
  const cleanTranscript = transcript.trim();
  if (!remoteResult || !cleanTranscript) {
    return localResult;
  }

  const localErrors = [...localResult.errorsInline];

  // Respect whole-turn blockers (untranslated Vietnamese or pure gibberish)
  if (
    localErrors.some(
      (e) =>
        e.category === 'code_switching_or_untranslated_l1' ||
        e.category === 'non_word_or_gibberish'
    )
  ) {
    return localResult;
  }

  const remoteCorrected = remoteResult.correctedSentence?.trim() || '';
  const fallbackCat = remoteResult.classifierHint?.category;

  let remoteInline: AgentA2InlineError[] = Array.isArray(remoteResult.errorsInline)
    ? remoteResult.errorsInline.filter(
        (e): e is AgentA2InlineError =>
          Boolean(e && typeof e.span === 'string' && typeof e.correction === 'string') &&
          e.span.trim() !== e.correction.trim()
      )
    : [];

  if (
    remoteInline.length === 0 &&
    remoteCorrected &&
    remoteCorrected.toLowerCase() !== cleanTranscript.toLowerCase()
  ) {
    remoteInline = extractDiffSpansFromPair(cleanTranscript, remoteCorrected).map(
      (diff) => ({
        category: inferDiffCategory(diff.span, diff.correction, fallbackCat),
        span: diff.span,
        correction: diff.correction,
        reasonShort: `Replace "${diff.span}" with "${diff.correction}" for natural grammatical structure.`,
      })
    );
  }

  const predictedExtras = Array.isArray(remoteResult.classifierHint?.predictedLabels)
    ? remoteResult.classifierHint.predictedLabels
        .filter(
          (item) =>
            item &&
            typeof item.category === 'string' &&
            typeof item.confidence === 'number' &&
            item.confidence >= 0.72 &&
            !NON_BLOCKING_STYLE_CATEGORIES.has(item.category)
        )
        .map((item) => item.category)
    : [];

  if (
    remoteInline.length === 0 &&
    predictedExtras.length === 0 &&
    (!remoteCorrected || remoteCorrected === cleanTranscript)
  ) {
    return localResult;
  }

  // Keep all deterministic local detections, and append non-overlapping remote neural fixes
  const mergedErrors: AgentA2InlineError[] = [...localErrors];
  for (const rErr of remoteInline) {
    const conflicts = mergedErrors.some((lErr) =>
      spansOverlapOrDuplicate(lErr, rErr)
    );
    if (!conflicts) {
      mergedErrors.push(rErr);
    }
  }

  // Choose the cleanest corrected sentence:
  // If neural GEC produced a real rewrite and local had no extra non-covered fixes, prefer neural rewrite;
  // otherwise keep local correctedSentence when remote didn't add novel edits.
  const addedNovelRemoteEdits = mergedErrors.length > localErrors.length;
  let finalCorrected = localResult.correctedSentence?.trim() || cleanTranscript;
  if (
    remoteCorrected &&
    remoteCorrected !== cleanTranscript &&
    (addedNovelRemoteEdits || localErrors.length === 0)
  ) {
    finalCorrected = remoteCorrected;
  }

  const errorTypes = Array.from(
    new Set([...mergedErrors.map((e) => e.category), ...predictedExtras])
  );
  const repeatedPattern = localResult.toA3.repeatedPattern;
  const severity = computeHybridSeverity(
    mergedErrors,
    errorTypes,
    repeatedPattern,
    localResult.toA3.severity
  );

  const hasBlocking = errorTypes.some(
    (cat) => !NON_BLOCKING_STYLE_CATEGORIES.has(cat)
  );
  const shouldPause =
    mergedErrors.length > 0 && (localResult.toA3.shouldPause || hasBlocking);

  const pauseReason = !shouldPause
    ? localResult.toA3.pauseReason
    : localResult.toA3.pauseReason && !addedNovelRemoteEdits
      ? localResult.toA3.pauseReason
      : severity === 'high'
        ? `Strict review: ${errorTypes.map((c) => c.replace(/_/g, ' ')).join(', ')} detected.`
        : `Grammar/structure check: ${errorTypes[0]?.replace(/_/g, ' ') ?? 'language'} needs correction.`;

  return {
    errorsInline: mergedErrors,
    correctedSentence: finalCorrected,
    toA3: {
      errorCount: mergedErrors.length,
      errorTypes,
      severity,
      repeatedPattern,
      shouldPause,
      pauseReason,
    },
  };
}
