export type SessionState =
  | 'IDLE'
  | 'LISTENING'
  | 'A2_ANALYZING'
  | 'A1_SPEAKING'
  | 'PAUSED_BY_A3'
  | 'A3_EXPLAINING'
  | 'RESUMING';

export type InputMode = 'Voice' | 'Text';

export interface A2ErrorTag {
  category: string;
  original: string;
  suggestion: string;
}

export interface A2Analysis {
  hasErrors: boolean;
  shouldPause: boolean;
  errorTags: A2ErrorTag[];
  correctedSentence: string;
  confidenceNote?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'a1' | 'user';
  text: string;
  timestamp: string;
  inputMode?: InputMode;
  a2Analysis?: A2Analysis;
}

export interface A3Intervention {
  messageId: string;
  userText: string;
  correctedText: string;
  explanation: string;
  errorCategories: string[];
  vietnameseTip: string;
}

export interface VietnameseErrorStat {
  category: string;
  count: number;
  example: string;
}
