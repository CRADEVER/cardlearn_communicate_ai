// Kiểu dữ liệu dùng chung cho client và server.
// (Dựng lại từ cách các file khác sử dụng; nếu bạn đã có types/chat.ts riêng, hãy giữ bản của bạn.)

export interface VoiceConfig {
  gender: 'female' | 'male'
  pitch?: number
  rate?: number
  preferred?: string[]
}

export interface ChatContext {
  id: string
  title: string
  description: string
  category: string // 'Part 1' | 'Part 2' | 'Part 3' | 'Pronunciation' | ...
  difficulty: string
  voice?: VoiceConfig
}

export type CriterionKey = 'fluency' | 'lexical' | 'grammar' | 'pronunciation'
export type Scores = Record<CriterionKey, number | null>

export type ErrorCategory = 'pronunciation' | 'grammar' | 'vocabulary' | 'fluency'

export const ERROR_TYPES = [
  // pronunciation
  'final_consonant',
  'dental_fricative',
  'word_stress',
  'vowel_length',
  'consonant_cluster',
  'intonation',
  'other_sound',
  // grammar
  'tense',
  'agreement',
  'article',
  'plural',
  'preposition',
  'word_order',
  'other_grammar',
  // vocabulary
  'word_choice',
  'collocation',
  'other_vocab',
  // fluency
  'hesitation',
  'coherence',
] as const

export type ErrorType = (typeof ERROR_TYPES)[number]

export interface SpeakingError {
  category: ErrorCategory
  type: ErrorType
  said: string
  target: string
  ipa?: string
  explanation: string
  tipVi?: string
  confidence: 'likely' | 'possible'
}

export interface Evaluation {
  scores: Scores
  overall: number | null
  errors: SpeakingError[]
  strengths: string[]
  focus: string
  wordCount: number
  reliable: boolean
  inputMode: 'speech' | 'text'
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  speech?: {
    durationSec: number
    wpm: number | null
    asrConfidence: number | null
  }
  evaluation?: Evaluation
}
