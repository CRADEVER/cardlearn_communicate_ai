export interface ChatContext {
  id: string
  title: string
  description: string
  icon: string
  systemPrompt: string
  modelConfig: ModelConfig
}

export interface ModelConfig {
  type: '3d' | 'vtuber'
  modelPath?: string
  color?: string
  animation?: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}
