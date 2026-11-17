// Dùng được ở cả server lẫn trình duyệt (không có 'server-only').
import type {
  CriterionKey,
  ErrorCategory,
  ErrorType,
  Message,
  Scores,
  SpeakingError,
} from '@/types/chat'

// Khóa sessionStorage cho từng module. page.tsx và SpeakingSession.tsx cùng dùng.
export const sessionKey = (contextId: string) => `ielts:${contextId}`

export const CRITERIA: { key: CriterionKey; label: string }[] = [
  { key: 'fluency', label: 'Fluency and Coherence' },
  { key: 'lexical', label: 'Lexical Resource' },
  { key: 'grammar', label: 'Grammatical Range and Accuracy' },
  { key: 'pronunciation', label: 'Pronunciation' },
]

export const roundHalf = (x: number) => Math.round(x * 2) / 2

export const formatBand = (b: number | null | undefined) =>
  typeof b === 'number' ? b.toFixed(1) : '–'

// Quy tắc làm tròn của IELTS: trung bình các tiêu chí, làm tròn đến 0,5
// (.25 lên .5, .75 lên số nguyên kế tiếp). Bỏ qua tiêu chí null.
export function overallBand(scores: Partial<Record<CriterionKey, number | null>>): number | null {
  const vals = Object.values(scores).filter((v): v is number => typeof v === 'number')
  if (vals.length === 0) return null
  return roundHalf(vals.reduce((a, b) => a + b, 0) / vals.length)
}

// Mô tả mức band theo thang IELTS chính thức
export function bandLabel(b: number | null): string {
  if (b === null) return 'Not rated'
  if (b >= 9) return 'Expert user'
  if (b >= 8) return 'Very good user'
  if (b >= 7) return 'Good user'
  if (b >= 6) return 'Competent user'
  if (b >= 5) return 'Modest user'
  if (b >= 4) return 'Limited user'
  return 'Extremely limited user'
}

/* ---------------- Siêu dữ liệu loại lỗi ---------------- */
// l1 = lỗi điển hình do ảnh hưởng tiếng Việt (L1 transfer)
export const ERROR_META: Record<
  ErrorType,
  { label: string; category: ErrorCategory; l1: boolean; drill: string }
> = {
  final_consonant: {
    label: 'Final consonant dropped',
    category: 'pronunciation',
    l1: true,
    drill:
      'Release every final consonant. Drill minimal pairs (bus/bun, walk/walked) and read aloud while marking plural -s, third-person -s and past -ed endings.',
  },
  dental_fricative: {
    label: 'Dental fricative /θ, ð/',
    category: 'pronunciation',
    l1: true,
    drill:
      'Put the tongue tip lightly between the teeth. Practise think/sink, three/tree, this/dis and they/day in front of a mirror, then in full sentences.',
  },
  word_stress: {
    label: 'Word stress',
    category: 'pronunciation',
    l1: true,
    drill:
      'Mark the stressed syllable of every new multi-syllable word. Say it with a longer, louder, higher stressed syllable and reduce the others to a schwa.',
  },
  vowel_length: {
    label: 'Vowel length / quality',
    category: 'pronunciation',
    l1: true,
    drill:
      'Contrast tense and lax vowels in pairs (sheep/ship, fool/full, bat/bet). Record yourself and compare with a dictionary model.',
  },
  consonant_cluster: {
    label: 'Consonant cluster',
    category: 'pronunciation',
    l1: true,
    drill:
      'Build clusters step by step (s-t-r-ee-t, then street). Do not drop or insert sounds, and keep the final cluster in words like asked and texts.',
  },
  intonation: {
    label: 'Intonation / sentence stress',
    category: 'pronunciation',
    l1: true,
    drill:
      'Shadow short model answers. Copy the pitch movement and stress the key content words instead of giving every syllable equal weight.',
  },
  other_sound: {
    label: 'Other sound error',
    category: 'pronunciation',
    l1: false,
    drill:
      'Isolate the sound with minimal pairs and compare your recording with dictionary audio.',
  },
  tense: {
    label: 'Verb tense',
    category: 'grammar',
    l1: false,
    drill:
      'Retell past events in Part 2 style and check every verb for tense consistency before moving on.',
  },
  agreement: {
    label: 'Subject-verb agreement',
    category: 'grammar',
    l1: false,
    drill: 'Write ten present-simple sentences with he/she/it and read them aloud with the -s clearly audible.',
  },
  article: {
    label: 'Articles',
    category: 'grammar',
    l1: true,
    drill:
      'Vietnamese has no articles. Practise a/an/the with a short passage: decide for each noun whether it is first mention, specific or general.',
  },
  plural: {
    label: 'Plural marking',
    category: 'grammar',
    l1: true,
    drill:
      'Vietnamese does not mark plurals. After any number or quantity word, check the noun carries -s.',
  },
  preposition: {
    label: 'Prepositions',
    category: 'grammar',
    l1: false,
    drill: 'Learn prepositions inside fixed phrases (interested in, depend on) rather than one by one.',
  },
  word_order: {
    label: 'Word order',
    category: 'grammar',
    l1: true,
    drill:
      'Watch for word-for-word translation from Vietnamese. Rebuild the sentence in subject-verb-object order and compare.',
  },
  other_grammar: {
    label: 'Other grammar',
    category: 'grammar',
    l1: false,
    drill: 'Review the corrected sentences from this report and say each one aloud three times.',
  },
  word_choice: {
    label: 'Word choice',
    category: 'vocabulary',
    l1: false,
    drill: 'Keep a topic vocabulary list with an example sentence for each word and use at least three new words per answer.',
  },
  collocation: {
    label: 'Collocation',
    category: 'vocabulary',
    l1: true,
    drill: 'Learn verb + noun pairs as units (make a decision, not do a decision). Check each in a collocation dictionary.',
  },
  other_vocab: {
    label: 'Other vocabulary',
    category: 'vocabulary',
    l1: false,
    drill: 'Paraphrase the examiner’s question in your own words before answering to widen your range.',
  },
  hesitation: {
    label: 'Hesitation / fillers',
    category: 'fluency',
    l1: false,
    drill: 'Use short linking phrases (Well, to be honest, as far as I know) instead of long silences or repeated fillers.',
  },
  coherence: {
    label: 'Coherence',
    category: 'fluency',
    l1: false,
    drill: 'Structure answers as answer, reason, example. Practise with a 30-second timer.',
  },
}

/* ---------------- Báo cáo tổng kết buổi luyện ---------------- */
export interface RecurringError extends SpeakingError {
  count: number
}

export interface SessionSummary {
  answers: number
  reliableAnswers: number
  totalWords: number
  avgWpm: number | null
  scores: Scores
  overall: number | null
  trend: { index: number; overall: number | null; reliable: boolean }[]
  errorCounts: { type: ErrorType; count: number }[]
  recurring: RecurringError[]
  totalErrors: number
  l1Errors: number
  strengths: string[]
  focus: string[]
  drills: { type: ErrorType; text: string }[]
}

function uniqueRecent(items: string[], max: number): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (let i = items.length - 1; i >= 0 && out.length < max; i--) {
    const key = items[i].trim().toLowerCase()
    if (key && !seen.has(key)) {
      seen.add(key)
      out.push(items[i].trim())
    }
  }
  return out
}

export function buildSummary(messages: Message[]): SessionSummary | null {
  const evaluated = messages.filter((m) => m.role === 'user' && m.evaluation)
  if (evaluated.length === 0) return null

  // Câu quá ngắn chấm không đáng tin: nếu có câu đủ dài thì chỉ tính điểm trên các câu đó
  const reliable = evaluated.filter((m) => m.evaluation!.reliable)
  const basis = reliable.length > 0 ? reliable : evaluated

  const scores = {} as Scores
  for (const { key } of CRITERIA) {
    const vals = basis
      .map((m) => m.evaluation!.scores[key])
      .filter((v): v is number => typeof v === 'number')
    scores[key] = vals.length ? roundHalf(vals.reduce((a, b) => a + b, 0) / vals.length) : null
  }

  const allErrors = evaluated.flatMap((m) => m.evaluation!.errors)

  const counts = new Map<ErrorType, number>()
  const recurring = new Map<string, RecurringError>()
  for (const e of allErrors) {
    counts.set(e.type, (counts.get(e.type) ?? 0) + 1)
    const key = `${e.type}|${e.said.toLowerCase()}|${e.target.toLowerCase()}`
    const prev = recurring.get(key)
    if (prev) prev.count++
    else recurring.set(key, { ...e, count: 1 })
  }

  const errorCounts = [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)

  const wpms = evaluated
    .map((m) => m.speech?.wpm)
    .filter((v): v is number => typeof v === 'number')

  return {
    answers: evaluated.length,
    reliableAnswers: reliable.length,
    totalWords: evaluated.reduce((n, m) => n + m.evaluation!.wordCount, 0),
    avgWpm: wpms.length ? Math.round(wpms.reduce((a, b) => a + b, 0) / wpms.length) : null,
    scores,
    overall: overallBand(scores),
    trend: evaluated.map((m, i) => ({
      index: i + 1,
      overall: m.evaluation!.overall,
      reliable: m.evaluation!.reliable,
    })),
    errorCounts,
    recurring: [...recurring.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    totalErrors: allErrors.length,
    l1Errors: allErrors.filter((e) => ERROR_META[e.type].l1).length,
    strengths: uniqueRecent(evaluated.flatMap((m) => m.evaluation!.strengths), 4),
    focus: uniqueRecent(evaluated.map((m) => m.evaluation!.focus), 3),
    drills: errorCounts.slice(0, 3).map(({ type }) => ({ type, text: ERROR_META[type].drill })),
  }
}
