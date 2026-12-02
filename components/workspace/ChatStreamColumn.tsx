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
            title="Tra từ & lưu vào bộ nhớ"
            className="inline rounded px-0.5 -mx-0.5 text-left hover:bg-indigo-100 hover:text-indigo-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500"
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
      <div className="mt-1 flex items-center justify-end gap-1 text-[11px] font-bold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Đạt</span>
      </div>
    );
  }

  return (
    <div className="mt-1.5 ml-auto max-w-[92%] rounded-2xl border border-rose-200 bg-white text-left shadow-sm overflow-hidden">
      <div className="bg-rose-50 px-3 py-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-1 text-left min-w-0 text-[11px] font-bold text-rose-800 hover:text-rose-600 transition-colors"
        >
          <span className="truncate">
            Cần sửa ({analysis.errorTags.length})
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-rose-700 shrink-0" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-rose-700 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onExplainError(message)}
          className="inline-flex items-center gap-1 rounded-xl border-b-2 border-indigo-800 bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 transition-colors shrink-0 whitespace-nowrap"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Giải thích</span>
        </button>
      </div>

      {expanded && (
        <div className="border-t border-rose-100 px-3 py-2 space-y-1.5 bg-white">
          {analysis.errorTags.map((tag, idx) => (
            <div
              key={`${tag.original}-${idx}`}
              className="flex flex-wrap items-center gap-1.5 text-xs leading-snug"
            >
              <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-medium text-rose-800 line-through">
                {tag.original}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="rounded-lg bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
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
      aria-label="Khung hội thoại"
      className="flex-1 min-w-0 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      {/* Danh sách tin nhắn sạch sẽ, bỏ thanh tiêu đề tĩnh để tiết kiệm không gian */}
      <div
        ref={feedRef}
        className="flex-1 min-h-0 overflow-y-auto scrollbar-thin touch-pan-y p-3 sm:p-4 space-y-3"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          if (!isUser) {
            const isPlayingThis = activeTtsMessageId === msg.id;
            return (
              <div key={msg.id} className="flex flex-col items-start">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-bold text-indigo-700">
                    {characterName}
                  </span>
                  {onReplayMessage && (
                    <button
                      type="button"
                      onClick={() => onReplayMessage(msg)}
                      title={isPlayingThis ? 'Dừng đọc' : 'Nghe lại'}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 transition-colors"
                    >
                      {isPlayingThis ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                      <span>{isPlayingThis ? 'Dừng' : 'Nghe'}</span>
                    </button>
                  )}
                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={onToggleMute}
                      title={ttsMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                      aria-label={ttsMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                      className="inline-flex items-center rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-700 transition-colors"
                    >
                      {ttsMuted ? (
                        <VolumeX className="h-3.5 w-3.5 text-rose-600" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm leading-relaxed text-slate-900">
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
              {onReplayMessage && (
                <div className="mb-1 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onReplayMessage(msg)}
                    title={isPlayingUser ? 'Dừng đọc' : 'Nghe lại câu của bạn'}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 transition-colors"
                  >
                    {isPlayingUser ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                    <span>{isPlayingUser ? 'Dừng' : 'Nghe'}</span>
                  </button>
                </div>
              )}

              <div className="max-w-[92%] rounded-2xl rounded-tr-sm bg-indigo-600 px-3.5 py-2 text-sm leading-relaxed text-white shadow-sm">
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
