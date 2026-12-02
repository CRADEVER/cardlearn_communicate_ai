import { GoogleGenAI } from '@google/genai';
import type { CurriculumScenario } from '../data/curriculum';
import type {
  A2Analysis,
  A3Intervention,
  ChatMessage,
  SessionState,
} from '../../types/workspace';
import {
  analyzeAgentA2,
  type AgentA2InlineError,
  type AgentA2Output,
  type AgentA2SessionState,
  type SpeechRecognitionAlternative,
} from './agentA2';
import type { RemoteA2Response } from './a2Hybrid';
import { combineNeuralAndLocalA2 } from './gramformerDiff';

export interface ConversationTurn {
  role: 'user' | 'model';
  text: string;
}

export interface AgentA1Input {
  scenario: CurriculumScenario;
  history: ConversationTurn[];
  userMessage?: string;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

export interface AgentA1Output {
  reply: string;
  usedFallback: boolean;
  errorDetail?: string;
}

export interface AgentA3Input {
  userTranscript: string;
  errorsInline: AgentA2InlineError[];
  pauseReason: string;
  scenarioTopic: string;
  correctedSentence?: string;
  trigger?: 'auto_pause' | 'manual_explain';
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

export interface AgentA3Output {
  spokenExplanation: string;
  suggestedErrorPatterns: string[];
  practicePrompt: string;
}

export interface OrchestratorCallbacks {
  onStateChange?: (state: SessionState) => void;
  onA2Analyzed?: (a2Result: AgentA2Output, workspaceA2: A2Analysis) => void;
  onA3Explanation?: (
    a3Result: AgentA3Output,
    intervention: A3Intervention,
    usedFallback: boolean
  ) => void;
  onPlayA3TTS?: (spokenText: string) => void;
  onA1Reply?: (reply: string, usedFallback: boolean) => void;
}

export interface OrchestrateUserTurnInput {
  messageId: string;
  userTranscript: string;
  speechRecognitionAlternatives?: Array<string | SpeechRecognitionAlternative>;
  scenario: CurriculumScenario;
  history: ConversationTurn[];
  a2State?: AgentA2SessionState;
  callbacks?: OrchestratorCallbacks;
  apiKeyA1?: string;
  apiKeyA3?: string;
  model?: string;
  timeoutMs?: number;
}

export interface OrchestrateUserTurnResult {
  finalState: SessionState;
  a1Locked: boolean;
  a2Result: AgentA2Output;
  workspaceA2: A2Analysis;
  a3Result?: AgentA3Output;
  a3Intervention?: A3Intervention;
  a3UsedFallback?: boolean;
  a1Reply?: string;
  a1UsedFallback?: boolean;
  a1Error?: string;
}

export interface ExplainErrorInput {
  messageId: string;
  userTranscript: string;
  a2Result: AgentA2Output;
  scenario: CurriculumScenario;
  callbacks?: OrchestratorCallbacks;
  apiKeyA3?: string;
  model?: string;
  timeoutMs?: number;
}

export interface ResumeConversationInput {
  scenario: CurriculumScenario;
  history: ConversationTurn[];
  callbacks?: OrchestratorCallbacks;
  apiKeyA1?: string;
  model?: string;
  timeoutMs?: number;
}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_A1_HISTORY_TURNS = 8;

function getEnvVar(name: string): string | undefined {
  if (typeof process !== 'undefined' && process.env?.[name]) {
    return process.env[name];
  }
  return undefined;
}

function resolveModel(explicitModel?: string): string {
  return explicitModel ?? getEnvVar('GEMINI_MODEL') ?? DEFAULT_MODEL;
}

function getAgentA1ApiKey(explicitKey?: string): string | undefined {
  return (
    explicitKey ??
    getEnvVar('GEMINI_API_KEY_A1') ??
    getEnvVar('A1_GEMINI_API_KEY') ??
    getEnvVar('VITE_API_KEY_A1')
  );
}

function getAgentA3ApiKey(explicitKey?: string): string | undefined {
  return (
    explicitKey ??
    getEnvVar('GEMINI_API_KEY_A3') ??
    getEnvVar('A3_GEMINI_API_KEY') ??
    getEnvVar('VITE_API_KEY_A3')
  );
}

function isRateLimitOrTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: string | number; message?: string; name?: string };
  if (e.status === 429 || e.code === 429 || e.name === 'TimeoutError') return true;
  const msg = (e.message ?? '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('network')
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error(`Request timed out after ${timeoutMs}ms`);
          timeoutErr.name = 'TimeoutError';
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildCompactA1SystemPrompt(scenario: CurriculumScenario): string {
  const aiRole = scenario.aiRole || scenario.modelConfig.characterName;
  const userRole = scenario.userRole || 'English learner in this real-life scene';
  const roleDirective = scenario.a1RolePrompt || scenario.a1SystemContext || '';
  const toneAndStyle =
    scenario.toneAndStyle ||
    'Warm, natural, and concise (1-3 sentences). React directly to what the user said and stay strictly in character.';
  const context = scenario.context || scenario.a1SystemContext;
  const flowSummary =
    Array.isArray(scenario.flowSteps) && scenario.flowSteps.length > 0
      ? `Scene progression: ${scenario.flowSteps.join(' -> ')}`
      : '';
  const vocabHint =
    Array.isArray(scenario.targetVocabulary) && scenario.targetVocabulary.length > 0
      ? `Natural phrases you may weave in: ${scenario.targetVocabulary.slice(0, 5).join(', ')}`
      : '';

  return [
    `Scene: "${scenario.title}" (${scenario.level})`,
    `YOUR ASSIGNED ROLE (AI / Agent A1): ${aiRole}`,
    `THE USER'S ASSIGNED ROLE: ${userRole}`,
    roleDirective ? `Role Directive: ${roleDirective}` : '',
    `Tone & Style: ${toneAndStyle}`,
    `Setting & Context: ${context}`,
    `Goal: ${scenario.objective}`,
    flowSummary,
    vocabHint,
    `CRITICAL ROLE-LOCK RULES:`,
    `1. Speak and act 100% from YOUR ASSIGNED ROLE (${aiRole}) addressing THE USER (${userRole}).`,
    `2. NEVER flip roles: never act as ${userRole}, never place an order/ask for directions/answer exam questions as if you were the user.`,
    `3. NEVER break character, act as a generic AI assistant, score the user, or explain grammar (Agent A3 handles all error coaching).`,
    `4. Keep every response natural and concise (1-3 sentences) and ask one natural role-appropriate follow-up when helpful.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildA1FallbackReply(
  scenario: CurriculumScenario,
  userMessage?: string
): string {
  const text = (userMessage ?? '').toLowerCase();

  switch (scenario.scenarioId) {
    case 'daily_ordering_food': {
      if (/\b(hello|hi|hey|good morning|good afternoon)\b/.test(text) && text.split(/\s+/).length <= 5) {
        return 'Hi! Welcome to Maple Leaf Café. What would you like to order today?';
      }
      if (/\b(latte|coffee|americano|tea|matcha|espresso|cappuccino|mocha|drink)\b/.test(text)) {
        return 'Sure thing! Would you like that small, medium, or large—and hot or iced?';
      }
      if (/\b(small|medium|large|tall|grande|venti|hot|iced|oat|soy|almond|milk)\b/.test(text)) {
        return 'Got it! Would you like anything from our bakery, like a warm croissant, or will that be for here or to go?';
      }
      if (/\b(here|to go|takeaway|croissant|sandwich|muffin|pastry)\b/.test(text)) {
        return 'Perfect, your total comes to $6.50. Would you like to tap to pay, and would you like a receipt?';
      }
      return 'Of course! What size would you like for that, and would you prefer it for here or to go?';
    }
    case 'daily_asking_directions': {
      if (/\b(library|museum|station|subway|cafe|café|bank|hospital|park|store)\b/.test(text)) {
        return 'Oh, that is easy to reach from here! Walk two blocks straight ahead and turn left at the traffic light—would you prefer walking or taking the subway?';
      }
      return 'No problem at all! Which place are you trying to get to so I can point you in the right direction?';
    }
    case 'school_science_project': {
      return 'That sounds like a solid plan for our solar water filter! Should I bring the plastic bottles and sand while you handle the charcoal and data chart?';
    }
    case 'school_career_orientation': {
      return 'That is really helpful to know about your interests. Which school subjects or hands-on projects make you feel most excited about a future major?';
    }
    case 'ielts_part2_person_helped': {
      return 'Thank you. Could you tell me how that person’s support affected you afterward?';
    }
    case 'ielts_part3_tech_education': {
      return 'That is an interesting point. Do you think digital tools make learning fairer for all students, or can they widen the gap between schools?';
    }
    default:
      return scenario.openingPrompt || scenario.initialGreeting;
  }
}

/**
 * Agent A1: Conversational partner using dedicated A1 key
 * (`GEMINI_API_KEY_A1` / `A1_GEMINI_API_KEY` / `VITE_API_KEY_A1`).
 * In browser contexts without an explicit `apiKey`, routes through `/api/agent-a1`
 * so server-side keys stay protected.
 */
export async function callAgentA1(input: AgentA1Input): Promise<AgentA1Output> {
  const trimmedHistory = input.history.slice(-MAX_A1_HISTORY_TURNS);
  const contents = trimmedHistory.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));

  if (input.userMessage?.trim()) {
    const last = contents[contents.length - 1];
    if (!last || last.role !== 'user' || last.parts[0].text !== input.userMessage.trim()) {
      contents.push({
        role: 'user',
        parts: [{ text: input.userMessage.trim() }],
      });
    }
  }

  // Gemini contents must start with a 'user' turn
  if (contents.length === 0 || contents[0].role === 'model') {
    contents.unshift({
      role: 'user',
      parts: [
        {
          text: `(Scene starts. User role: ${input.scenario.userRole})`,
        },
      ],
    });
  }

  // Ensure the final turn belongs to 'user' so A1 responds in its assigned role
  if (contents[contents.length - 1].role === 'model') {
    contents.push({
      role: 'user',
      parts: [
        {
          text: `(I am ready as ${input.scenario.userRole}. Please respond in character as ${input.scenario.aiRole}.)`,
        },
      ],
    });
  }

  const systemInstruction = buildCompactA1SystemPrompt(input.scenario);
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = resolveModel(input.model);
  const latestUserText =
    input.userMessage?.trim() ||
    [...contents].reverse().find((c) => c.role === 'user')?.parts[0]?.text;

  if (typeof window !== 'undefined' && !input.apiKey && typeof fetch === 'function') {
    let errorDetail = 'Agent A1 request failed';
    try {
      const res = await withTimeout(
        fetch('/api/agent-a1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction,
            scenario: {
              title: input.scenario.title,
              userRole: input.scenario.userRole,
              aiRole: input.scenario.aiRole,
              toneAndStyle: input.scenario.toneAndStyle,
              context: input.scenario.context,
              a1RolePrompt: input.scenario.a1RolePrompt,
            },
            contents,
            ...(input.model ? { model: input.model } : {}),
          }),
        }),
        timeoutMs
      );
      if (res.ok) {
        const data = (await res.json()) as { reply?: string };
        if (data.reply?.trim()) {
          return { reply: data.reply.trim(), usedFallback: false };
        }
        errorDetail = 'Agent A1 returned an empty reply.';
      } else {
        const errBody = await res.text().catch(() => '');
        errorDetail = `HTTP ${res.status}: ${errBody || res.statusText}`;
        console.error(`[Orchestrator A1] /api/agent-a1 failed (${errorDetail})`);
      }
    } catch (err) {
      errorDetail = err instanceof Error ? err.message : String(err);
      console.error('[Orchestrator A1] /api/agent-a1 network/timeout error:', errorDetail);
    }
    return {
      reply: buildA1FallbackReply(input.scenario, latestUserText),
      usedFallback: true,
      errorDetail,
    };
  }

  const apiKey = getAgentA1ApiKey(input.apiKey);
  if (!apiKey) {
    return {
      reply: buildA1FallbackReply(input.scenario, latestUserText),
      usedFallback: true,
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
          maxOutputTokens: 220,
        },
      }),
      timeoutMs
    );

    const text = response.text?.trim();
    if (!text) {
      return {
        reply: buildA1FallbackReply(input.scenario, latestUserText),
        usedFallback: true,
      };
    }

    return { reply: text, usedFallback: false };
  } catch (err) {
    if (isRateLimitOrTimeoutError(err)) {
      return {
        reply: buildA1FallbackReply(input.scenario, latestUserText),
        usedFallback: true,
      };
    }
    return {
      reply: buildA1FallbackReply(input.scenario, latestUserText),
      usedFallback: true,
    };
  }
}

/**
 * Generates a structured local bilingual explanation from Agent A2 metadata
 * when `VITE_API_KEY_A3` is unavailable, rate-limited (429), or times out.
 */
export function buildA3FallbackExplanation(
  userTranscript: string,
  errorsInline: AgentA2InlineError[],
  pauseReason: string,
  scenarioTopic: string,
  correctedOverride?: string
): AgentA3Output {
  if (errorsInline.length === 0) {
    return {
      spokenExplanation: `Câu của bạn trong chủ đề "${scenarioTopic}" chuẩn tự nhiên rồi! Hãy tiếp tục phản xạ nhé.`,
      suggestedErrorPatterns: [],
      practicePrompt: userTranscript,
    };
  }

  const tips = errorsInline
    .map((e) => `"${e.span}" → "${e.correction}" (${e.reasonShort})`)
    .join(' | ');

  const corrected =
    correctedOverride?.trim() || applyInlineCorrections(userTranscript, errorsInline);
  const reasonLead = pauseReason ? `${pauseReason} ` : '';

  return {
    spokenExplanation: `${reasonLead}Bạn cần sửa ${errorsInline.length} lỗi: ${tips}. Hãy đọc lại câu chuẩn bên dưới trước khi nói tiếp nhé!`,
    suggestedErrorPatterns: Array.from(new Set(errorsInline.map((e) => e.category))),
    practicePrompt: corrected,
  };
}

function parseA3JsonResponse(
  rawText: string,
  fallback: AgentA3Output
): AgentA3Output {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<AgentA3Output>;
    if (
      typeof parsed.spokenExplanation === 'string' &&
      parsed.spokenExplanation.trim() &&
      Array.isArray(parsed.suggestedErrorPatterns) &&
      typeof parsed.practicePrompt === 'string' &&
      parsed.practicePrompt.trim()
    ) {
      return {
        spokenExplanation: parsed.spokenExplanation.trim(),
        suggestedErrorPatterns: parsed.suggestedErrorPatterns
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim())
          .filter(Boolean),
        practicePrompt: parsed.practicePrompt.trim(),
      };
    }
  } catch {
    // Fall through to fallback
  }

  return fallback;
}

/**
 * Agent A3: Bilingual Vietnamese-English tutor using dedicated A3 key
 * (`GEMINI_API_KEY_A3` / `A3_GEMINI_API_KEY` / `VITE_API_KEY_A3`).
 * ONLY called when `a2Result.toA3.shouldPause === true` or on manual "Explain Error".
 * In browser contexts without an explicit `apiKey`, routes through `/api/agent-a3`.
 * Falls back gracefully to local A2-derived explanation on 429 or timeout.
 */
export async function callAgentA3(
  input: AgentA3Input
): Promise<{ result: AgentA3Output; usedFallback: boolean }> {
  const fallback = buildA3FallbackExplanation(
    input.userTranscript,
    input.errorsInline,
    input.pauseReason,
    input.scenarioTopic,
    input.correctedSentence
  );

  const promptPayload = JSON.stringify({
    scenarioTopic: input.scenarioTopic,
    userSentence: input.userTranscript,
    pauseReason: input.pauseReason,
    errorsInline: input.errorsInline,
  });

  const systemInstruction = [
    'You are Agent A3, a strict yet supportive bilingual Vietnamese-English speaking tutor.',
    'Given ONLY the learner sentence, A2 errors, pauseReason, and scenarioTopic, return strict JSON matching:',
    '{ "spokenExplanation": string, "suggestedErrorPatterns": string[], "practicePrompt": string }',
    'spokenExplanation must address EVERY error listed in errorsInline concisely (1-3 sentences) in Vietnamese with English examples.',
    'practicePrompt must be the fully corrected, natural English sentence fixing ALL errors in errorsInline (plus any remaining obvious grammar errors) for the learner to repeat.',
  ].join('\n');

  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = resolveModel(input.model);

  if (typeof window !== 'undefined' && !input.apiKey && typeof fetch === 'function') {
    try {
      const res = await withTimeout(
        fetch('/api/agent-a3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction,
            promptPayload,
            ...(input.model ? { model: input.model } : {}),
          }),
        }),
        timeoutMs
      );
      if (res.ok) {
        const data = (await res.json()) as { text?: string };
        if (data.text?.trim()) {
          const parsed = parseA3JsonResponse(data.text.trim(), fallback);
          return { result: parsed, usedFallback: parsed === fallback };
        }
      } else {
        const errBody = await res.text().catch(() => '');
        console.warn(`[Orchestrator A3] /api/agent-a3 returned ${res.status}: ${errBody}`);
      }
    } catch (err) {
      console.warn('[Orchestrator A3] /api/agent-a3 request failed, using local fallback:', err);
    }
    return { result: fallback, usedFallback: true };
  }

  const apiKey = getAgentA3ApiKey(input.apiKey);
  if (!apiKey) {
    return { result: fallback, usedFallback: true };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: promptPayload }] }],
        config: {
          systemInstruction,
          temperature: 0.3,
          maxOutputTokens: 300,
          responseMimeType: 'application/json',
        },
      }),
      timeoutMs
    );

    const text = response.text?.trim();
    if (!text) {
      return { result: fallback, usedFallback: true };
    }

    const parsed = parseA3JsonResponse(text, fallback);
    return {
      result: parsed,
      usedFallback: parsed === fallback,
    };
  } catch (err) {
    if (isRateLimitOrTimeoutError(err)) {
      return { result: fallback, usedFallback: true };
    }
    return { result: fallback, usedFallback: true };
  }
}

function applyInlineCorrections(
  transcript: string,
  errorsInline: AgentA2InlineError[]
): string {
  let updated = transcript;
  for (const err of errorsInline) {
    if (!err.span || !err.correction) continue;
    const escaped = err.span.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const startsWord = /^[A-Za-z0-9]/.test(err.span);
    const endsWord = /[A-Za-z0-9]$/.test(err.span);
    const pattern = `${startsWord ? '\\b' : ''}${escaped}${endsWord ? '\\b' : ''}`;
    updated = updated.replace(new RegExp(pattern, 'i'), err.correction);
  }
  return updated;
}

export function toWorkspaceA2Analysis(
  userTranscript: string,
  a2Result: AgentA2Output
): A2Analysis {
  return {
    hasErrors: a2Result.toA3.errorCount > 0,
    shouldPause: a2Result.toA3.shouldPause,
    errorTags: a2Result.errorsInline.map((err) => ({
      category: err.category,
      original: err.span,
      suggestion: err.correction,
    })),
    correctedSentence:
      a2Result.correctedSentence?.trim() ||
      applyInlineCorrections(userTranscript, a2Result.errorsInline),
    confidenceNote: a2Result.toA3.pauseReason || undefined,
  };
}

export function toWorkspaceA3Intervention(
  messageId: string,
  userTranscript: string,
  a2Result: AgentA2Output,
  a3Result: AgentA3Output
): A3Intervention {
  return {
    messageId,
    userText: userTranscript,
    correctedText: a3Result.practicePrompt,
    explanation: a3Result.spokenExplanation,
    errorCategories:
      a3Result.suggestedErrorPatterns.length > 0
        ? a3Result.suggestedErrorPatterns
        : a2Result.toA3.errorTypes,
    vietnameseTip: a3Result.spokenExplanation,
  };
}

export function chatMessagesToHistory(messages: ChatMessage[]): ConversationTurn[] {
  return messages.map((msg) => ({
    role: msg.sender === 'user' ? 'user' : 'model',
    text: msg.text,
  }));
}

/**
 * Full multi-agent turn orchestrator:
 * 1. Runs local Agent A2 immediately and emits inline error tags.
 * 2. If `shouldPause === true`: transitions to `PAUSED_BY_A3`, locks A1,
 *    calls Agent A3 (with 429/timeout fallback), and triggers A3 TTS.
 * 3. Otherwise: transitions to `A1_SPEAKING`, calls Agent A1 with last 4 turns,
 *    and returns to `IDLE`.
 */
export async function orchestrateUserTurn(
  input: OrchestrateUserTurnInput
): Promise<OrchestrateUserTurnResult> {
  const { callbacks } = input;

  callbacks?.onStateChange?.('A2_ANALYZING');

  const localA2Result = analyzeAgentA2(
    {
      userTranscript: input.userTranscript,
      speechRecognitionAlternatives: input.speechRecognitionAlternatives,
      scenarioContext: input.scenario,
    },
    input.a2State ? { state: input.a2State } : undefined
  );

  let a2Result = localA2Result;

  if (
    typeof window !== 'undefined' &&
    typeof fetch === 'function' &&
    input.userTranscript.trim()
  ) {
    try {
      const res = await withTimeout(
        fetch('/api/agent-a2', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userTranscript: input.userTranscript,
            speechRecognitionAlternatives: input.speechRecognitionAlternatives,
            scenarioContext: {
              scenarioId: input.scenario.scenarioId,
              title: input.scenario.title,
              level: input.scenario.level,
              targetVocabulary: input.scenario.targetVocabulary,
            },
          }),
        }),
        12000
      );

      if (res.ok) {
        const remoteData = (await res.json()) as RemoteA2Response;
        if (remoteData.remoteUsed) {
          a2Result = combineNeuralAndLocalA2(localA2Result, remoteData, input.userTranscript);
          if (input.a2State && input.a2State.recentErrorTypes.length > 0) {
            input.a2State.recentErrorTypes[input.a2State.recentErrorTypes.length - 1] = [
              ...a2Result.toA3.errorTypes,
            ];
            if (a2Result.toA3.shouldPause) {
              input.a2State.lastPauseTurn = input.a2State.turnCount;
            }
          }
        }
      }
    } catch {
      // Automatic silent fallback to localA2Result
    }
  }

  const workspaceA2 = toWorkspaceA2Analysis(input.userTranscript, a2Result);
  callbacks?.onA2Analyzed?.(a2Result, workspaceA2);

  if (a2Result.toA3.shouldPause) {
    callbacks?.onStateChange?.('PAUSED_BY_A3');
    callbacks?.onStateChange?.('A3_EXPLAINING');

    const { result: a3Result, usedFallback } = await callAgentA3({
      userTranscript: input.userTranscript,
      errorsInline: a2Result.errorsInline,
      pauseReason: a2Result.toA3.pauseReason,
      scenarioTopic: input.scenario.title,
      correctedSentence: a2Result.correctedSentence,
      trigger: 'auto_pause',
      apiKey: input.apiKeyA3,
      model: input.model,
      timeoutMs: input.timeoutMs,
    });

    const a3Intervention = toWorkspaceA3Intervention(
      input.messageId,
      input.userTranscript,
      a2Result,
      a3Result
    );

    callbacks?.onStateChange?.('PAUSED_BY_A3');
    callbacks?.onA3Explanation?.(a3Result, a3Intervention, usedFallback);

    return {
      finalState: 'PAUSED_BY_A3',
      a1Locked: true,
      a2Result,
      workspaceA2,
      a3Result,
      a3Intervention,
      a3UsedFallback: usedFallback,
    };
  }

  const a1Output = await callAgentA1({
    scenario: input.scenario,
    history: input.history,
    userMessage: input.userTranscript,
    apiKey: input.apiKeyA1,
    model: input.model,
    timeoutMs: input.timeoutMs,
  });

  if (callbacks?.onA1Reply) {
    callbacks.onA1Reply(a1Output.reply, a1Output.usedFallback);
  } else {
    callbacks?.onStateChange?.('IDLE');
  }

  return {
    finalState: 'IDLE',
    a1Locked: false,
    a2Result,
    workspaceA2,
    a1Reply: a1Output.reply,
    a1UsedFallback: a1Output.usedFallback,
    ...(a1Output.errorDetail ? { a1Error: a1Output.errorDetail } : {}),
  };
}

/**
 * Manual "Explain Error" trigger for any user message.
 * Calls Agent A3 regardless of `shouldPause` and locks the session in `PAUSED_BY_A3`.
 */
export async function explainMessageError(
  input: ExplainErrorInput
): Promise<{
  finalState: SessionState;
  a3Result: AgentA3Output;
  a3Intervention: A3Intervention;
  usedFallback: boolean;
}> {
  const { callbacks } = input;
  callbacks?.onStateChange?.('A3_EXPLAINING');

  const { result: a3Result, usedFallback } = await callAgentA3({
    userTranscript: input.userTranscript,
    errorsInline: input.a2Result.errorsInline,
    pauseReason: input.a2Result.toA3.pauseReason || 'Manual explanation requested.',
    scenarioTopic: input.scenario.title,
    correctedSentence: input.a2Result.correctedSentence,
    trigger: 'manual_explain',
    apiKey: input.apiKeyA3,
    model: input.model,
    timeoutMs: input.timeoutMs,
  });

  const a3Intervention = toWorkspaceA3Intervention(
    input.messageId,
    input.userTranscript,
    input.a2Result,
    a3Result
  );

  callbacks?.onStateChange?.('PAUSED_BY_A3');
  callbacks?.onA3Explanation?.(a3Result, a3Intervention, usedFallback);

  return {
    finalState: 'PAUSED_BY_A3',
    a3Result,
    a3Intervention,
    usedFallback,
  };
}

/**
 * Resumes the scenario conversation after an A3 pause:
 * Transitions `RESUMING` -> calls Agent A1 -> hands reply to `onA1Reply` for TTS/IDLE.
 */
export async function resumeConversationWithA1(
  input: ResumeConversationInput
): Promise<{
  finalState: SessionState;
  a1Reply: string;
  usedFallback: boolean;
}> {
  const { callbacks } = input;

  callbacks?.onStateChange?.('RESUMING');

  const a1Output = await callAgentA1({
    scenario: input.scenario,
    history: input.history,
    apiKey: input.apiKeyA1,
    model: input.model,
    timeoutMs: input.timeoutMs,
  });

  if (callbacks?.onA1Reply) {
    callbacks.onA1Reply(a1Output.reply, a1Output.usedFallback);
  } else {
    callbacks?.onStateChange?.('IDLE');
  }

  return {
    finalState: 'IDLE',
    a1Reply: a1Output.reply,
    usedFallback: a1Output.usedFallback,
  };
}
