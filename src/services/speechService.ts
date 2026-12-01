import type { SpeechRecognitionAlternative } from './agentA2';

export type TtsRole = 'a1' | 'a3';

export interface SpeechRecognitionResultPayload {
  transcript: string;
  alternatives: SpeechRecognitionAlternative[];
}

export interface SpeechRecognizerOptions {
  lang?: string;
  maxAlternatives?: number;
  continuous?: boolean;
  onInterimTranscript?: (interimText: string, finalTextSoFar: string) => void;
  onFinalResult?: (payload: SpeechRecognitionResultPayload) => void;
  onError?: (errorCode: string, message: string) => void;
  onEnd?: () => void;
}

export interface SpeechRecognizerController {
  start: () => boolean;
  stop: () => void;
  abort: () => void;
  isListening: () => boolean;
}

export interface TtsSpeakOptions {
  messageId?: string;
  characterName?: string;
  speedMultiplier?: number;
  lang?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface TtsPlaybackState {
  isSpeaking: boolean;
  isMuted: boolean;
  activeMessageId: string | null;
  activeRole: TtsRole | null;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const FEMALE_CHARACTER_HINTS = [
  'emma',
  'maya',
  'claire',
  'sophia',
  'sarah',
  'lin',
  'anna',
  'olivia',
  'emily',
];

const MALE_CHARACTER_HINTS = [
  'alex',
  'carter',
  'david',
  'john',
  'mark',
  'liam',
  'daniel',
  'james',
  'michael',
];

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const TTS_PROFILES: Record<TtsRole, { baseRate: number; pitch: number; defaultLang: string }> = {
  a1: { baseRate: 1.0, pitch: 1.03, defaultLang: 'en-US' },
  a3: { baseRate: 0.86, pitch: 0.98, defaultLang: 'en-US' },
};

let ttsState: TtsPlaybackState = {
  isSpeaking: false,
  isMuted: false,
  activeMessageId: null,
  activeRole: null,
};

const ttsListeners = new Set<(state: TtsPlaybackState) => void>();

function notifyTtsListeners(): void {
  const snapshot: TtsPlaybackState = { ...ttsState };
  ttsListeners.forEach((listener) => listener(snapshot));
}

export function subscribeTtsState(
  listener: (state: TtsPlaybackState) => void
): () => void {
  ttsListeners.add(listener);
  listener({ ...ttsState });
  return () => {
    ttsListeners.delete(listener);
  };
}

export function getTtsState(): TtsPlaybackState {
  return { ...ttsState };
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Creates a Web Speech API (`SpeechRecognition`) controller with `interimResults = true`
 * for live bottom-bar transcription and `maxAlternatives` capture so Agent A2 can
 * inspect dropped final consonants (`/s, z, t, d/`) and mispronounced words.
 */
export function createSpeechRecognizer(
  options: SpeechRecognizerOptions
): SpeechRecognizerController {
  let recognition: BrowserSpeechRecognition | null = null;
  let listening = false;
  let finalSegments: string[] = [];
  const collectedAlternatives = new Map<string, number>();

  const emitFinalAndReset = () => {
    const transcript = finalSegments.join(' ').replace(/\s+/g, ' ').trim();
    const alternatives: SpeechRecognitionAlternative[] = Array.from(
      collectedAlternatives.entries()
    )
      .sort((a, b) => b[1] - a[1])
      .map(([altText, confidence]) => ({
        transcript: altText,
        confidence,
      }));

    finalSegments = [];
    collectedAlternatives.clear();

    if (transcript) {
      options.onFinalResult?.({ transcript, alternatives });
    }
  };

  return {
    start: () => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        options.onError?.(
          'unsupported',
          'SpeechRecognition is not supported in this browser.'
        );
        return false;
      }

      if (listening && recognition) {
        return true;
      }

      finalSegments = [];
      collectedAlternatives.clear();

      recognition = new RecognitionCtor();
      recognition.lang = options.lang ?? 'en-US';
      recognition.interimResults = true;
      recognition.continuous = options.continuous ?? true;
      recognition.maxAlternatives = options.maxAlternatives ?? 5;

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const primary = result[0]?.transcript?.trim() ?? '';

          if (result.isFinal) {
            if (primary) {
              finalSegments.push(primary);
            }
            for (let j = 0; j < result.length; j++) {
              const alt = result[j];
              const altText = alt?.transcript?.trim();
              if (!altText) continue;
              const prevConf = collectedAlternatives.get(altText) ?? -1;
              if ((alt.confidence ?? 0) > prevConf) {
                collectedAlternatives.set(altText, alt.confidence ?? 0);
              }
            }
          } else if (primary) {
            interim = interim ? `${interim} ${primary}` : primary;
          }
        }

        const finalSoFar = finalSegments.join(' ').replace(/\s+/g, ' ').trim();
        options.onInterimTranscript?.(interim.trim(), finalSoFar);
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        listening = false;
        const msg =
          event.error === 'not-allowed'
            ? 'Microphone permission was denied.'
            : event.error === 'no-speech'
              ? 'No speech was detected.'
              : event.message || `Speech recognition error: ${event.error}`;
        options.onError?.(event.error, msg);
      };

      recognition.onend = () => {
        listening = false;
        emitFinalAndReset();
        options.onEnd?.();
      };

      try {
        listening = true;
        recognition.start();
        return true;
      } catch {
        listening = false;
        options.onError?.('start_failed', 'Could not start speech recognition.');
        return false;
      }
    },

    stop: () => {
      if (recognition && listening) {
        recognition.stop();
      }
    },

    abort: () => {
      if (recognition) {
        listening = false;
        finalSegments = [];
        collectedAlternatives.clear();
        recognition.abort();
      }
    },

    isListening: () => listening,
  };
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isTtsSupported()) return [];
  return window.speechSynthesis.getVoices();
}

function scoreVoiceForCharacter(
  voice: SpeechSynthesisVoice,
  role: TtsRole,
  characterName?: string,
  targetLang = 'en-US'
): number {
  let score = 0;
  const vLang = voice.lang.toLowerCase();
  const vName = voice.name.toLowerCase();

  if (vLang === targetLang.toLowerCase()) score += 40;
  else if (vLang.startsWith(targetLang.slice(0, 2).toLowerCase())) score += 25;

  if (vName.includes('natural') || vName.includes('google') || vName.includes('aria') || vName.includes('jenny') || vName.includes('guy')) {
    score += 15;
  }

  if (role === 'a1' && characterName) {
    const lowerChar = characterName.toLowerCase();
    const wantsFemale = FEMALE_CHARACTER_HINTS.some((h) => lowerChar.includes(h));
    const wantsMale = MALE_CHARACTER_HINTS.some((h) => lowerChar.includes(h));
    if (wantsFemale && /(female|aria|jenny|samantha|victoria|zira|karen|susan)/.test(vName)) {
      score += 20;
    }
    if (wantsMale && /(male|guy|david|mark|daniel|alex|george|ryan)/.test(vName)) {
      score += 20;
    }
  }

  if (role === 'a3' && /(google|microsoft|natural|zira|samantha|linh|an)/.test(vName)) {
    score += 10;
  }

  return score;
}

export function selectVoiceForRole(
  role: TtsRole,
  characterName?: string,
  targetLang = 'en-US'
): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;

  const sorted = [...voices].sort(
    (a, b) =>
      scoreVoiceForCharacter(b, role, characterName, targetLang) -
      scoreVoiceForCharacter(a, role, characterName, targetLang)
  );
  return sorted[0] ?? null;
}

export function stopSpeaking(): void {
  if (isTtsSupported()) {
    window.speechSynthesis.cancel();
  }
  ttsState = {
    ...ttsState,
    isSpeaking: false,
    activeMessageId: null,
    activeRole: null,
  };
  notifyTtsListeners();
}

export function setTtsMuted(muted: boolean): void {
  ttsState = {
    ...ttsState,
    isMuted: muted,
  };
  if (muted) {
    stopSpeaking();
  } else {
    notifyTtsListeners();
  }
}

export function toggleTtsMuted(): boolean {
  const next = !ttsState.isMuted;
  setTtsMuted(next);
  return next;
}

function speakWithProfile(
  text: string,
  role: TtsRole,
  options?: TtsSpeakOptions
): boolean {
  const trimmed = text.trim();
  if (!trimmed || !isTtsSupported() || ttsState.isMuted) {
    return false;
  }

  window.speechSynthesis.cancel();

  const profile = TTS_PROFILES[role];
  const hasVietnamese = VIETNAMESE_CHAR_REGEX.test(trimmed);
  const lang =
    options?.lang ??
    (role === 'a3' && hasVietnamese ? 'vi-VN' : profile.defaultLang);

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = lang;
  const multiplier = options?.speedMultiplier ?? 1.0;
  utterance.rate = Math.min(1.5, Math.max(0.65, profile.baseRate * multiplier));
  utterance.pitch = profile.pitch;

  const voice = selectVoiceForRole(role, options?.characterName, lang);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => {
    ttsState = {
      ...ttsState,
      isSpeaking: true,
      activeMessageId: options?.messageId ?? null,
      activeRole: role,
    };
    notifyTtsListeners();
    options?.onStart?.();
  };

  utterance.onend = () => {
    ttsState = {
      ...ttsState,
      isSpeaking: false,
      activeMessageId: null,
      activeRole: null,
    };
    notifyTtsListeners();
    options?.onEnd?.();
  };

  utterance.onerror = (event) => {
    ttsState = {
      ...ttsState,
      isSpeaking: false,
      activeMessageId: null,
      activeRole: null,
    };
    notifyTtsListeners();
    options?.onError?.(event.error ?? 'tts_error');
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

/**
 * Speaks Agent A1's conversational reply using a natural English voice
 * matched to the scenario character.
 */
export function speakAsA1(text: string, options?: TtsSpeakOptions): boolean {
  return speakWithProfile(text, 'a1', options);
}

/**
 * Speaks Agent A3's bilingual tutor explanation using a clear, slightly slower
 * instructional voice.
 */
export function speakAsA3(text: string, options?: TtsSpeakOptions): boolean {
  return speakWithProfile(text, 'a3', options);
}

/**
 * Replays or stops a specific message's TTS playback.
 * If the same `messageId` is already speaking, stops playback cleanly.
 */
export function replayMessageTts(
  messageId: string,
  text: string,
  role: TtsRole,
  options?: Omit<TtsSpeakOptions, 'messageId'>
): boolean {
  if (ttsState.isSpeaking && ttsState.activeMessageId === messageId) {
    stopSpeaking();
    return false;
  }
  if (ttsState.isMuted) {
    setTtsMuted(false);
  }
  return speakWithProfile(text, role, { ...options, messageId });
}

/**
 * Plays a vocabulary word or shadowing sentence in US or UK English at the chosen speed.
 */
export function speakPracticePhrase(
  text: string,
  options?: {
    accent?: 'US' | 'UK';
    speed?: number;
    messageId?: string;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  const trimmed = text.trim();
  if (!trimmed || !isTtsSupported()) return false;
  const targetLang = options?.accent === 'UK' ? 'en-GB' : 'en-US';
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = targetLang;
  utterance.rate = Math.min(1.4, Math.max(0.65, options?.speed ?? 1.0));
  utterance.pitch = 1.0;

  const voice = selectVoiceForRole('a1', undefined, targetLang);
  if (voice) utterance.voice = voice;

  utterance.onstart = () => {
    ttsState = {
      ...ttsState,
      isSpeaking: true,
      activeMessageId: options?.messageId ?? null,
      activeRole: 'a1',
    };
    notifyTtsListeners();
    options?.onStart?.();
  };

  utterance.onend = () => {
    ttsState = {
      ...ttsState,
      isSpeaking: false,
      activeMessageId: null,
      activeRole: null,
    };
    notifyTtsListeners();
    options?.onEnd?.();
  };

  utterance.onerror = () => {
    ttsState = {
      ...ttsState,
      isSpeaking: false,
      activeMessageId: null,
      activeRole: null,
    };
    notifyTtsListeners();
    options?.onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
  return true;
}
