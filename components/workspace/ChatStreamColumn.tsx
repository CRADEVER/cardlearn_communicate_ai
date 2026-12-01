'use client';

import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types/workspace';

export interface WordAnchorRect {
  top: number;
  left: number;
  bottom: number;
}

interface ChatStreamColumnProps {
  messages: ChatMessage[];
  characterName: string;
  activeTtsMessageId?: string | null;
  ttsMuted?: boolean;
  onExplainError: (message: ChatMessage) => void;
  onReplayMessage?: (message: ChatMessage) => void;
  onToggleMute?: () => void;
  onLookupWord?: (
    word: string,
    contextSentence: string,
    anchorRect: WordAnchorRect
  ) => void;
}

function formatCategoryName(cat: string): string {
  return cat.replace(/_/g, ' ');
}

function ClickableSentenceWords({
  text,
  onWordClick,
}: {
  text: string;
  onWordClick?: (word: string, rect: WordAnchorRect) => void;
}) {
  if (!onWordClick) return <>{text}</>;
  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((part, idx) => {
        if (/^\s+$/.test(part) || !/[a-zA-Z]/.test(part)) {
          return <span key={idx}>{part}</span>;
        }
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onWordClick(part, { top: r.top, left: r.left, bottom: r.bottom });
            }}
            title="Click to view IPA, Vietnamese meaning & save to SM-2 deck"
            className="inline rounded px-0.5 -mx-0.5 text-left hover:bg-purple-100 hover:text-purple-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-purple-500"
          >
            {part}
          </button>
        );
      })}
    </>
  );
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
      <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] font-medium text-purple-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>A2 Check · Natural phrasing</span>
      </div>
    );
  }

  const categorySummary = Array.from(
    new Set(analysis.errorTags.map((t) => formatCategoryName(t.category)))
  ).join(' · ');

  return (
    <div className="mt-2 ml-auto max-w-[92%] rounded-2xl border border-pink-300 bg-white text-left shadow-sm overflow-hidden">
      <div className="bg-pink-50 px-3 py-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-1.5 text-left min-w-0 text-[11px] font-semibold text-pink-900 hover:text-pink-700 transition-colors"
        >
          <span className="truncate">
            {analysis.shouldPause ? 'A2 Strict Review' : 'A2 Style Note'} · {categorySummary}
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-pink-700 shrink-0" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-pink-700 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onExplainError(message)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-pink-700 transition-colors shrink-0 whitespace-nowrap"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Ask A3</span>
        </button>
      </div>

      {expanded && (
        <div className="border-t border-pink-200/80 px-3 py-2.5 space-y-2 bg-white">
          {analysis.errorTags.map((tag, idx) => (
            <div
              key={`${tag.original}-${idx}`}
              className="flex flex-wrap items-center gap-1.5 text-xs leading-snug"
            >
              <span className="rounded-lg bg-pink-100 px-2 py-0.5 font-medium text-pink-800 line-through">
                {tag.original}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-charcoal-400 shrink-0" />
              <span className="rounded-lg bg-purple-100 px-2 py-0.5 font-semibold text-purple-900">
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
  onLookupWord,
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
      className="flex-1 min-w-0 min-h-0 flex flex-col rounded-3xl border border-purple-300/40 bg-charcoal-50 shadow-xl overflow-hidden"
    >
      {/* Column Subheader */}
      <div className="h-11 shrink-0 border-b border-charcoal-200 bg-white px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold tracking-wide text-charcoal-900 truncate">
            Conversation Stream
          </span>
          {onLookupWord && (
            <span className="hidden xl:inline text-[11px] text-charcoal-500 truncate">
              · Click any AI word for IPA &amp; SM-2
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-purple-700 tabular-nums shrink-0">
          {messages.length} {messages.length === 1 ? 'turn' : 'turns'}
        </span>
      </div>

      {/* Scrollable Chat Feed */}
      <div
        ref={feedRef}
        className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 space-y-4"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          if (!isUser) {
            const isPlayingThis = activeTtsMessageId === msg.id;
            return (
              <div key={msg.id} className="flex flex-col items-start">
                <div className="mb-1 flex items-center gap-2 text-[11px] text-charcoal-500">
                  <span className="font-semibold text-purple-800">
                    {characterName} · A1
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{msg.timestamp}</span>
                  {onReplayMessage && (
                    <button
                      type="button"
                      onClick={() => onReplayMessage(msg)}
                      title={isPlayingThis ? 'Stop A1 audio' : 'Replay A1 message'}
                      className="inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] font-medium text-purple-700 hover:bg-purple-100 transition-colors"
                    >
                      {isPlayingThis ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                      <span>{isPlayingThis ? 'Stop' : 'Replay'}</span>
                    </button>
                  )}
                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={onToggleMute}
                      title={ttsMuted ? 'Unmute voice output' : 'Mute voice output'}
                      className="inline-flex items-center rounded-xl p-1 text-charcoal-400 hover:bg-purple-100 hover:text-purple-700 transition-colors"
                    >
                      {ttsMuted ? (
                        <VolumeX className="h-3 w-3 text-pink-600" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>
                <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-charcoal-200 bg-white px-4 py-2.5 text-[13.5px] leading-relaxed text-charcoal-900 shadow-sm">
                  <ClickableSentenceWords
                    text={msg.text}
                    onWordClick={
                      onLookupWord
                        ? (word, rect) => onLookupWord(word, msg.text, rect)
                        : undefined
                    }
                  />
                </div>
              </div>
            );
          }

          const isPlayingUser = activeTtsMessageId === msg.id;
          return (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-charcoal-500">
                {onReplayMessage && (
                  <button
                    type="button"
                    onClick={() => onReplayMessage(msg)}
                    title={isPlayingUser ? 'Stop audio' : 'Replay message'}
                    className="inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] font-medium text-purple-700 hover:bg-purple-100 transition-colors"
                  >
                    {isPlayingUser ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                  </button>
                )}
                <span className="font-medium text-charcoal-700">
                  {msg.inputMode ?? 'Text'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{msg.timestamp}</span>
              </div>

              <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-purple-700 to-purple-600 px-4 py-2.5 text-[13.5px] leading-relaxed text-white shadow-sm">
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
