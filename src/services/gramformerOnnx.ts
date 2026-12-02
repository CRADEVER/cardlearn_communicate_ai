import path from 'node:path';
import type { AgentA2InlineError, AgentA2Output } from './agentA2';
import {
  computePlatformAnalytics,
  extractGramformerEdits,
  highlightGramformer,
  splitSentencesForGec,
  type GramformerEdit,
  type PlatformAnalytics,
} from './gramformerDiff';

const DEFAULT_ONNX_GEC_MODEL =
  process.env.A2_ONNX_MODEL_ID?.trim() ||
  'onnx-community/t5-base-grammar-correction-ONNX';
const GEC_PREFIX = 'grammar: ';
const CACHE_DIR = path.join(process.cwd(), '.cache', 'huggingface');

type Text2TextRunner = (
  input: string,
  options?: { max_new_tokens?: number }
) => Promise<Array<{ generated_text?: string }>>;

declare global {
  // eslint-disable-next-line no-var
  var __cradlearnGramformerPipeline: Text2TextRunner | undefined;
  // eslint-disable-next-line no-var
  var __cradlearnGramformerLoading: Promise<Text2TextRunner> | undefined;
  // eslint-disable-next-line no-var
  var __cradlearnGramformerError: string | undefined;
}

export interface GramformerOnnxResult extends AgentA2Output {
  engine: string;
  gramformerHighlight: string;
  errantEdits: GramformerEdit[];
  analytics: PlatformAnalytics;
}

export function getGramformerOnnxStatus() {
  return {
    modelId: DEFAULT_ONNX_GEC_MODEL,
    warmedUp: Boolean(globalThis.__cradlearnGramformerPipeline),
    loading: Boolean(globalThis.__cradlearnGramformerLoading),
    lastError: globalThis.__cradlearnGramformerError ?? null,
  };
}

async function getOrLoadCorrector(): Promise<Text2TextRunner> {
  if (globalThis.__cradlearnGramformerPipeline) {
    return globalThis.__cradlearnGramformerPipeline;
  }
  if (!globalThis.__cradlearnGramformerLoading) {
    globalThis.__cradlearnGramformerLoading = (async () => {
      try {
        const transformers = await import('@huggingface/transformers');
        transformers.env.cacheDir = CACHE_DIR;
        transformers.env.allowLocalModels = true;
        transformers.env.allowRemoteModels = true;

        const runner = (await transformers.pipeline(
          'text2text-generation',
          DEFAULT_ONNX_GEC_MODEL,
          { dtype: 'int8' }
        )) as unknown as Text2TextRunner;

        globalThis.__cradlearnGramformerPipeline = runner;
        globalThis.__cradlearnGramformerError = undefined;
        return runner;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        globalThis.__cradlearnGramformerError = msg;
        globalThis.__cradlearnGramformerLoading = undefined;
        throw err;
      }
    })();
  }
  return globalThis.__cradlearnGramformerLoading;
}

export function warmupGramformerOnnx(): void {
  if (globalThis.__cradlearnGramformerPipeline || globalThis.__cradlearnGramformerLoading) {
    return;
  }
  void getOrLoadCorrector().catch(() => {
    // Silent background pre-warm; fallback handles offline cases cleanly
  });
}

function normalizeModelOutput(originalSentence: string, rawGenerated: string): string {
  const cleaned = rawGenerated.trim();
  if (!cleaned) return originalSentence;
  // Nếu câu gốc viết thường toàn bộ hay thiếu dấu chấm cuối, giữ sự nhất quán nếu model chỉ thêm dấu chấm
  if (cleaned === `${originalSentence}.` || cleaned === `${originalSentence}?`) {
    return originalSentence;
  }
  return cleaned;
}

export async function runGramformerOnnx(userTranscript: string): Promise<GramformerOnnxResult> {
  const text = userTranscript.trim();
  if (!text) {
    return {
      engine: 'gramformer-t5-base-onnx-int8',
      errorsInline: [],
      correctedSentence: '',
      gramformerHighlight: '',
      errantEdits: [],
      analytics: computePlatformAnalytics('', [], 0),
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

  const corrector = await getOrLoadCorrector();
  const sentences = splitSentencesForGec(text);
  const sentencePairs: Array<{ original: string; corrected: string }> = [];

  for (const sent of sentences) {
    const out = await corrector(`${GEC_PREFIX}${sent}`, { max_new_tokens: 128 });
    const raw = out?.[0]?.generated_text ?? sent;
    const correctedSent = normalizeModelOutput(sent, raw);
    sentencePairs.push({ original: sent, corrected: correctedSent });
  }

  const correctedSentence = sentencePairs.map((p) => p.corrected).join(' ').trim();
  const errantEdits = extractGramformerEdits(text, correctedSentence);
  const gramformerHighlight = highlightGramformer(text, errantEdits);

  const errorsInline: AgentA2InlineError[] = errantEdits.map((ed) => ({
    category: ed.category,
    span: ed.origText,
    correction: ed.corrText,
    reasonShort: `Replace "${ed.origText}" with "${ed.corrText}" (${ed.errantType}).`,
  }));

  const errorTypes = Array.from(new Set(errorsInline.map((e) => e.category)));
  const severity =
    errorsInline.length === 0 ? 'none' : errorsInline.length >= 2 ? 'high' : 'medium';
  const analytics = computePlatformAnalytics(text, sentencePairs, errorsInline.length);

  return {
    engine: 'gramformer-t5-base-onnx-int8',
    errorsInline,
    correctedSentence,
    gramformerHighlight,
    errantEdits,
    analytics,
    toA3: {
      errorCount: errorsInline.length,
      errorTypes,
      severity,
      repeatedPattern: false,
      shouldPause: errorsInline.length > 0,
      pauseReason:
        errorsInline.length > 0
          ? `Gramformer T5-base ONNX detected ${errorsInline.length} grammar issue(s).`
          : '',
    },
  };
}
