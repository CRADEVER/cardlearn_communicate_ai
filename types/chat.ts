export interface AvatarConfig {
  model: string
  cameraY?: number        // độ cao camera (mét), chỉnh nếu khung hình lệch
  cameraDistance?: number // khoảng cách camera tới nhân vật
}

export interface SceneBackground {
  image: string
  description: string // để AI biết nền này là nơi nào
}

export interface SceneConfig {
  defaultBackground: string
  defaultTime: string // "HH:MM" 24 giờ
  backgrounds: Record<string, SceneBackground>
}

// Giọng đọc của nhân vật (giọng có sẵn của trình duyệt)
export interface VoiceConfig {
  gender: 'female' | 'male'
  pitch?: number       // cao độ, 1 = bình thường (0.5 trầm ... 1.5 cao)
  rate?: number        // tốc độ riêng của nhân vật, 1 = bình thường
  preferred?: string[] // tên giọng ưa thích nếu máy có, ví dụ ["Aria", "Jenny"]
}

// Ngữ cảnh gửi cho trình duyệt. KHÔNG có system_prompt.
// Không có first_message: người dùng luôn là người nói trước.
export interface ChatContext {
  id: string
  title: string
  description: string
  category: string
  difficulty: string
  icon: string
  voice?: VoiceConfig
  avatar?: AvatarConfig
  scene?: SceneConfig
}

// Chỉ dẫn chuyển cảnh do AI đề xuất (đã được server kiểm tra)
export interface SceneChange {
  time?: string
  background?: string
  caption?: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export type Difficulty = string
