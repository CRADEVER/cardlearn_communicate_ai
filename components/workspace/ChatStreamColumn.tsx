'use client';

import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Mic,
  Square,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types/workspace';

interface ChatStreamColumnProps {
  messages: ChatMessage[];
  characterName: string;
  activeTtsMessageId?: string | null;
  ttsMuted?: boolean;
  onExplainError: (message: ChatMessage) => void;
  onReplayMessage?: (message: ChatMessage) => void;
  onToggleMute?: () => void;
}

function InlineA2CorrectionCard({
  message,
  onExplainError,
}: {
  message: ChatMessage;
  onExplainError: (message: ChatMessage) => void;
}) {
  const analysis = message.a2Analysis;
  const [expanded, setExpanded] = useState(true);

  if (!analysis) return null;

  if (!analysis.hasErrors) {
    return (
      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-purple-700">
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        <span>A2: Natural phrasing</span>
      </div>
    );
  }

  return (
    <div className="mt-1.5 ml-auto max-w-[92%] rounded-xl border border-pink-200 bg-pink-50/80 text-left">
      <div className="px-2 py-1 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-1 flex-wrap text-left min-w-0"
        >
          <span className="rounded-xl bg-pink-200/90 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-pink-950 shrink-0">
            A2
          </span>
          {analysis.errorTags.map((tag, idx) => (
            <span
              key={`${tag.category}-${idx}`}
              className="rounded-xl border border-pink-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-pink-900">
            >
              {tag.category}
            </span>
          ))}
          {expanded ? (
            <ChevronUp className="h-3 w-3 text-pink-700 shrink-0" />
          ) : (
            <ChevronDown className="h-3 w-3 text-pink-700 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onExplainError(message)}
          className="inline-flex items-center gap-1 rounded-xl border border-pink-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-pink-900 hover:bg-pink-100 transition-colors shrink-0"
        >
          <HelpCircle className="h-2.5 w-2.5" />
          Ask A3 to Explain
        </button>
      </div>

      {expanded && (
        <div className="border-t border-pink-200/70 px-2 py-1.5 space-y-1">
          {analysis.errorTags.map((tag, idx) => (
            <div
              key={`${tag.original}-${idx}`}
              className="flex flex-wrap items-center gap-1 text-[11px] leading-tight"
            >
              <span className="rounded-xl bg-pink-100 px-1 py-0.5 text-pink-800 line-through">
                {tag.original}
              </span>
              <ArrowRight className="h-3 w-3 text-purple-400 shrink-0" />
              <span className="rounded-xl bg-purple-100 px-1 py-0.5 font-medium text-purple-900">
                {tag.suggestion}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChatStreamColumn({
  messages,
  characterName,
  activeTtsMessageId,
  ttsMuted = false,
  onExplainError,
  onReplayMessage,
  onToggleMute,
}: ChatStreamColumnProps) {
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  return (
    <section
      aria-label="Conversation Stream"
      className="flex-1 min-w-0 min-h-0 flex flex-col border-b md:border-b-0 md:border-r border-purple-200 bg-white"
    >
      {/* Column Subheader */}
      <div className="h-10 shrink-0 border-b border-purple-200 bg-white px-3 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-600">
          Voice + Text Stream
        </span>
        <span className="text-[11px] text-purple-400 tabular-nums">
          {messages.length} {messages.length === 1 ? 'turn' : 'turns'}
        </span>
      </div>

      {/* Scrollable Chat Feed */}
      <div
        ref={feedRef}
        className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3 space-y-3"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          if (!isUser) {
            const isPlayingThis = activeTtsMessageId === msg.id;
            return (
              <div key={msg.id} className="flex flex-col items-start">
                <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-purple-400">
                  <span className="font-semibold text-purple-800">
                    {characterName} (A1)
                  </span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                  {onReplayMessage && (
                    <button
                      type="button"
                      onClick={() => onReplayMessage(msg)}
                      title={isPlayingThis ? 'Stop A1 audio' : 'Replay A1 message'}
                      className="inline-flex items-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-medium text-purple-700 hover:bg-purple-200/70 transition-colors"
                    >
                      {isPlayingThis ? (
                        <Square className="h-2.5 w-2.5 fill-current" />
                      ) : (
                        <Volume2 className="h-2.5 w-2.5" />
                      )}
                      <span>{isPlayingThis ? 'Stop' : 'Replay'}</span>
                    </button>
                  )}
                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={onToggleMute}
                      title={ttsMuted ? 'Unmute TTS' : 'Mute TTS'}
                      className="inline-flex items-center rounded-xl p-0.5 text-purple-400 hover:bg-purple-200/70 hover:text-purple-700 transition-colors"
                    >
                      {ttsMuted ? (
                        <VolumeX className="h-2.5 w-2.5 text-rose-500" />
                      ) : (
                        <Volume2 className="h-2.5 w-2.5" />
                      )}
                    </button>
                  )}
                </div>
                <div className="max-w-[90%] rounded-xl rounded-tl-none border border-purple-200 bg-white px-3 py-2 text-[13px] leading-snug text-charcoal-800 shadow-sm">
                  {msg.text}
                </div>
              </div>
            );
          }

          const isPlayingUser = activeTtsMessageId === msg.id;
          return (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-purple-400">
                {onReplayMessage && (
                  <button
                    type="button"
                    onClick={() => onReplayMessage(msg)}
                    title={isPlayingUser ? 'Stop audio' : 'Replay message'}
                    className="inline-flex items-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-medium text-purple-600 hover:bg-purple-200/70 transition-colors"
                  >
                    {isPlayingUser ? (
                      <Square className="h-2.5 w-2.5 fill-current" />
                    ) : (
                      <Volume2 className="h-2.5 w-2.5" />
                    )}
                  </button>
                )}
                <span className="inline-flex items-center gap-1 rounded-xl bg-purple-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                  {msg.inputMode === 'Voice' ? (
                    <Mic className="h-2.5 w-2.5 text-rose-600" />
                  ) : (
                    <Type className="h-2.5 w-2.5 text-purple-700" />
                  )}
                  {msg.inputMode ?? 'Text'}
                </span>
                <span>•</span>
                <span>{msg.timestamp}</span>
              </div>

              <div className="max-w-[90%] rounded-xl rounded-tr-none bg-purple-600 px-3 py-2 text-[13px] leading-snug text-white shadow-sm">
                {msg.text}
              </div>

              <InlineA2CorrectionCard
                message={msg}
                onExplainError={onExplainError}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
