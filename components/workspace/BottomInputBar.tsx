'use client';

import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SessionState } from '@/types/workspace';

interface BottomInputBarProps {
  sessionState: SessionState;
  isRecording: boolean;
  recordingSeconds: number;
  interimTranscript?: string;
  ttsEnabled: boolean;
  ttsSpeed: number;
  onSendText: (text: string) => void;
  onToggleMic: () => void;
  onToggleTts: () => void;
  onCycleTtsSpeed: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function BottomInputBar({
  sessionState,
  isRecording,
  recordingSeconds,
  interimTranscript,
  ttsEnabled,
  ttsSpeed,
  onSendText,
  onToggleMic,
  onToggleTts,
  onCycleTtsSpeed,
}: BottomInputBarProps) {
  const [draft, setDraft] = useState('');
  const isPausedByA3 =
    sessionState === 'PAUSED_BY_A3' || sessionState === 'A3_EXPLAINING';
  const isBusy =
    sessionState === 'A2_ANALYZING' ||
    sessionState === 'A1_SPEAKING' ||
    sessionState === 'RESUMING';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isPausedByA3 || isBusy) return;
    onSendText(trimmed);
    setDraft('');
  };

  return (
    <footer className="shrink-0 border-t border-slate-200 bg-white px-3 py-2.5">
      {isRecording && (
        <div className="mb-2 flex items-center gap-2 rounded border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs text-rose-900">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
          <span className="font-semibold shrink-0">Live transcript:</span>
          <span className="truncate italic text-slate-700">
            {interimTranscript?.trim() || 'Listening... speak in English'}
          </span>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2"
      >
        {/* Text Input */}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isPausedByA3 || isBusy}
          placeholder={
            isPausedByA3
              ? 'Paused by Agent A3 — review explanation or click Resume...'
              : 'Type your response in English or use the microphone...'
          }
          className="h-9 flex-1 min-w-0 rounded border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-600 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        />

        {/* Send Button */}
        <button
          type="submit"
          disabled={!draft.trim() || isPausedByA3 || isBusy}
          className="inline-flex h-9 items-center gap-1.5 rounded bg-navy-800 px-3 text-xs font-semibold text-white hover:bg-navy-700 disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Send</span>
        </button>

        {/* Hold / Toggle Microphone Button with Live Recording Timer */}
        <button
          type="button"
          onClick={onToggleMic}
          disabled={isPausedByA3 || isBusy}
          className={`inline-flex h-9 items-center gap-1.5 rounded border px-3 text-xs font-semibold transition-colors shrink-0 ${
            isRecording
              ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          } disabled:cursor-not-allowed disabled:opacity-50`}
          title={isRecording ? 'Stop recording' : 'Start voice input'}
        >
          {isRecording ? (
            <>
              <MicOff className="h-3.5 w-3.5 animate-pulse" />
              <span className="font-mono tabular-nums">
                {formatTimer(recordingSeconds)}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 text-navy-700" />
              <span className="hidden sm:inline">Voice</span>
            </>
          )}
        </button>

        {/* TTS Voice Toggle + Examiner Speed Toggle */}
        <div className="flex items-center rounded border border-slate-300 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onToggleTts}
            className={`inline-flex h-9 items-center gap-1 px-2.5 text-xs font-medium transition-colors ${
              ttsEnabled ? 'text-navy-800' : 'text-slate-400'
            }`}
            title={ttsEnabled ? 'Mute A1 voice' : 'Enable A1 voice'}
          >
            {ttsEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">TTS</span>
          </button>

          <button
            type="button"
            onClick={onCycleTtsSpeed}
            className="h-9 border-l border-slate-300 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 tabular-nums"
            title="Cycle examiner speaking speed"
          >
            {ttsSpeed.toFixed(2).replace(/\.00$/, '')}x
          </button>
        </div>
      </form>
    </footer>
  );
}
