// Giọng đọc của giám khảo (giọng có sẵn của trình duyệt)
export interface VoiceConfig {
  gender: 'female' | 'male'
  pitch?: number       // 1 = bình thường
  rate?: number        // tốc độ riêng, 1 = bình thường
  preferred?: string[] // tên giọng ưa thích nếu máy có, ví dụ ["Aria", "Guy"]
}

// Một module của bài thi gửi cho trình duyệt. KHÔNG có system_prompt.
export interface ChatContext {
  id: string
  title: string
  description: string
  category: string   // "Part 1" | "Part 2" | "Part 3" | "Academic"
  difficulty: string // nhãn band mục tiêu, ví dụ "Band 5.0 - 6.5"
  voice?: VoiceConfig
}

/* ---------------- Kết quả chấm ---------------- */

// Mỗi loại lỗi thuộc đúng một nhóm (xem ERROR_META trong lib/ielts.ts)
export const ERROR_TYPES = [
  // Phát âm
  'final_consonant',
  'dental_fricative',
  'word_stress',
  'vowel_length',
  'consonant_cluster',
  'intonation',
  'other_sound',
  // Ngữ pháp
  'tense',
  'agreement',
  'article',
  'plural',
  'preposition',
  'word_order',
  'other_grammar',
  // Từ vựng
  'word_choice',
  'collocation',
  'other_vocab',
  // Lưu loát
  'hesitation',
  'coherence',
] as const

export type ErrorType = (typeof ERROR_TYPES)[number]
export type ErrorCategory = 'pronunciation' | 'grammar' | 'vocabulary' | 'fluency'
export type CriterionKey = 'fluency' | 'lexical' | 'grammar' | 'pronunciation'

// null = không đánh giá được (ví dụ câu trả lời gõ tay thì không có phát âm)
export type Scores = Record<CriterionKey, number | null>

export interface SpeakingError {
  category: ErrorCategory
  type: ErrorType
  said: string        // thí sinh đã nói gì
  target: string      // dạng đúng / đích
  ipa?: string        // chỉ với lỗi phát âm
  explanation: string // 1 câu tiếng Anh
  tipVi?: string      // mẹo ngắn bằng tiếng Việt
  confidence: 'likely' | 'possible'
}

export interface Evaluation {
  scores: Scores
  overall: number | null
  errors: SpeakingError[]
  strengths: string[]
  focus: string
  wordCount: number
  reliable: boolean // false nếu câu trả lời quá ngắn để chấm đáng tin
  inputMode: 'speech' | 'text'
}

export interface SpeechMeta {
  durationSec: number
  wpm: number | null
  asrConfidence: number | null // 0..1 từ SpeechRecognition (có thể không có)
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  speech?: SpeechMeta
  evaluation?: Evaluation // chỉ gắn vào lượt của thí sinh
}
