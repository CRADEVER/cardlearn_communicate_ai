export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export interface ChatContext {
  id: string
  title: string
  description: string
  category: string
  difficulty: Difficulty
  system_prompt: string
  icon: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}
