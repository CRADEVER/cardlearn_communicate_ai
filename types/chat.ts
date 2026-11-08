// Ngữ cảnh gửi cho trình trình duyệt. KHÔNG có system_prompt
// (prompt chỉ nằm ở server, xem lib/contexts.ts)
export interface ChatContext {
  id: string
  title: string
  description: string
  category: string
  difficulty: string
  icon: string
  first_message: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

// Giữ lại để file nào còn import cũ không bị lỗi
export type Difficulty = string