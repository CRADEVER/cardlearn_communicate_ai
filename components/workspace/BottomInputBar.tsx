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
    <footer className="shrink-0 w-full rounded-2xl border border-purple-300/40 bg-white px-2.5 py-2 shadow-lg">
      {isRecording && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-2.5 py-1.5 text-[11px] text-pink-950">
          <span className="h-2 w-2 rounded-full bg-pink-600 animate-pulse shrink-0" />
          <span className="font-semibold shrink-0">Listening:</span>
          <span className="truncate italic text-charcoal-700">
            {interimTranscript?.trim() || 'Speak in English...'}
          </span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 min-w-0">
        {/* Compact Text Input */}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isPausedByA3 || isBusy}
          placeholder={
            isPausedByA3
              ? 'Paused by A3 — click Resume...'
              : 'Reply in English...'
          }
          className="h-8 flex-1 min-w-0 rounded-xl border border-charcoal-200 bg-charcoal-50 px-2.5 text-xs text-charcoal-900 placeholder:text-charcoal-400 focus:border-purple-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:cursor-not-allowed disabled:bg-charcoal-100 disabled:text-charcoal-400 transition-colors"
        />

        {/* Nút gửi bo tròn nổi */}
        <button
          type="submit"
          disabled={!draft.trim() || isPausedByA3 || isBusy}
          title="Gửi câu trả lời"
          aria-label="Gửi câu trả lời"
          className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 text-sm font-bold text-white hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-400 transition-all shrink-0 whitespace-nowrap shadow-sm"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Gửi</span>
        </button>

        {/* Nút Micro bo tròn nổi */}
        <button
          type="button"
          onClick={onToggleMic}
          disabled={isPausedByA3 || isBusy}
          className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border-b-[3px] px-4 text-sm font-bold transition-all shrink-0 whitespace-nowrap shadow-sm ${
            isRecording
              ? 'border-rose-800 bg-rose-600 text-white hover:bg-rose-700'
              : 'border-slate-300 bg-slate-800 text-white hover:-translate-y-0.5 hover:bg-slate-900 active:translate-y-0'
          } disabled:cursor-not-allowed disabled:opacity-45`}
          title={isRecording ? 'Dừng ghi âm' : 'Bấm để nói tiếng Anh'}
          aria-label={isRecording ? 'Dừng ghi âm' : 'Bấm để nói tiếng Anh'}
        >
          {isRecording ? (
            <>
              <MicOff className="h-4 w-4 animate-pulse" />
              <span className="font-mono tabular-nums">
                {formatTimer(recordingSeconds)}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4 text-rose-300" />
              <span className="hidden sm:inline">Nói</span>
            </>
          )}
        </button>

        {/* Compact TTS Voice Toggle + Speed */}
        <div className="flex items-center rounded-xl border border-charcoal-200 bg-charcoal-50 overflow-hidden shrink-0">
          <button
            type="button"
            onClick={onToggleTts}
            className={`inline-flex h-8 w-8 items-center justify-center transition-colors ${
              ttsEnabled
                ? 'text-purple-700 hover:bg-purple-50'
                : 'text-charcoal-400 hover:bg-charcoal-100'
            }`}
            title={ttsEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
            aria-label={ttsEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
          >
            {ttsEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-pink-600" />
            )}
          </button>

          <button
            type="button"
            onClick={onCycleTtsSpeed}
            className="h-8 border-l border-charcoal-200 px-2 text-[11px] font-semibold text-charcoal-800 hover:bg-purple-50 hover:text-purple-700 tabular-nums transition-colors"
            title="Cycle speaking speed"
          >
            {ttsSpeed.toFixed(2).replace(/\.00$/, '')}x
          </button>
        </div>
      </form>
    </footer>
  );
}
