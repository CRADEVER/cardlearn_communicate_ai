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
    <footer className="shrink-0 w-full rounded-2xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
      {isRecording && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-900">
          <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse shrink-0" />
          <span className="font-bold shrink-0">Đang nghe:</span>
          <span className="truncate italic text-slate-700">
            {interimTranscript?.trim() || 'Hãy nói tiếng Anh...'}
          </span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 min-w-0">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isPausedByA3 || isBusy}
          placeholder={
            isPausedByA3 ? 'Nhấn Tiếp tục để nói tiếp...' : 'Nhập câu trả lời...'
          }
          className="h-9 flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 transition-colors"
        />

        <button
          type="submit"
          disabled={!draft.trim() || isPausedByA3 || isBusy}
          title="Gửi"
          aria-label="Gửi"
          className="inline-flex h-9 items-center gap-1 rounded-xl border-b-[3px] border-indigo-800 bg-indigo-600 px-3 sm:px-4 text-xs sm:text-sm font-bold text-white hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-400 transition-all shrink-0 whitespace-nowrap shadow-sm"
        >
          <Send className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Gửi</span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          disabled={isPausedByA3 || isBusy}
          className={`inline-flex h-9 items-center gap-1 rounded-xl border-b-[3px] px-3 sm:px-3.5 text-xs sm:text-sm font-bold transition-all shrink-0 whitespace-nowrap shadow-sm ${
            isRecording
              ? 'border-rose-800 bg-rose-600 text-white hover:bg-rose-700'
              : 'border-slate-950 bg-slate-800 text-white hover:-translate-y-0.5 hover:bg-slate-900 active:translate-y-0'
          } disabled:cursor-not-allowed disabled:opacity-45`}
          title={isRecording ? 'Dừng ghi âm' : 'Nói tiếng Anh'}
          aria-label={isRecording ? 'Dừng ghi âm' : 'Nói tiếng Anh'}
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
              <Mic className="h-3.5 w-3.5 text-rose-300" />
              <span className="hidden sm:inline">Nói</span>
            </>
          )}
        </button>

        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0">
          <button
            type="button"
            onClick={onToggleTts}
            className={`inline-flex h-9 w-8 items-center justify-center transition-colors ${
              ttsEnabled
                ? 'text-indigo-700 hover:bg-indigo-50'
                : 'text-slate-400 hover:bg-slate-100'
            }`}
            title={ttsEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={ttsEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {ttsEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-rose-600" />
            )}
          </button>

          <button
            type="button"
            onClick={onCycleTtsSpeed}
            className="h-9 border-l border-slate-200 px-2 text-[11px] font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 tabular-nums transition-colors"
            title="Tốc độ đọc"
          >
            {ttsSpeed.toFixed(2).replace(/\.00$/, '')}x
          </button>
        </div>
      </form>
    </footer>
  );
}
