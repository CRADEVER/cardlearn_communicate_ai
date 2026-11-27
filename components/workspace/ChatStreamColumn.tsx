'use client';

import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Mic,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage } from '@/types/workspace';

interface ChatStreamColumnProps {
  messages: ChatMessage[];
  characterName: string;
  onExplainError: (message: ChatMessage) => void;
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
      <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>A2 Check: Natural phrasing</span>
      </div>
    );
  }

  return (
    <div className="mt-1.5 ml-auto max-w-[92%] rounded border border-amber-200 bg-amber-50/70 text-left">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-900 hover:bg-amber-100/50 transition-colors"
      >
        <span className="flex items-center gap-1.5 flex-wrap">
          <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
            A2
          </span>
          {analysis.errorTags.map((tag, idx) => (
            <span
              key={`${tag.category}-${idx}`}
              className="rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
            >
              {tag.category}
            </span>
          ))}
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-amber-200/80 px-2.5 py-2 space-y-1.5">
          <p className="text-xs text-slate-800">
            <span className="font-semibold text-emerald-800">Suggested: </span>
            {analysis.correctedSentence}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-slate-500">
              {analysis.shouldPause
                ? 'Major L1 pattern detected'
                : 'Minor inline suggestion'}
            </span>
            <button
              type="button"
              onClick={() => onExplainError(message)}
              className="inline-flex items-center gap-1 rounded bg-white border border-amber-300 px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
            >
              <HelpCircle className="h-3 w-3" />
              Explain Error
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatStreamColumn({
  messages,
  characterName,
  onExplainError,
}: ChatStreamColumnProps) {
  return (
    <section
      aria-label="Conversation Stream"
      className="w-full md:w-[58.8235%] flex-1 min-h-0 flex flex-col border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50"
    >
      {/* Column Subheader */}
      <div className="h-10 shrink-0 border-b border-slate-200 bg-white px-3.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Voice + Text Stream
        </span>
        <span className="text-[11px] text-slate-400">
          {messages.length} {messages.length === 1 ? 'turn' : 'turns'}
        </span>
      </div>

      {/* Scrollable Chat Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3.5 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          if (!isUser) {
            return (
              <div key={msg.id} className="flex flex-col items-start">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-semibold text-navy-800">
                    {characterName} (A1)
                  </span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>
                <div className="max-w-[88%] rounded-lg rounded-tl-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {msg.inputMode === 'Voice' ? (
                    <Mic className="h-2.5 w-2.5 text-rose-600" />
                  ) : (
                    <Type className="h-2.5 w-2.5 text-navy-700" />
                  )}
                  {msg.inputMode ?? 'Text'}
                </span>
                <span>•</span>
                <span>{msg.timestamp}</span>
              </div>

              <div className="max-w-[88%] rounded-lg rounded-tr-none bg-navy-800 px-3.5 py-2.5 text-sm text-white shadow-sm">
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
