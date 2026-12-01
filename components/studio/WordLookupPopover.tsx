'use client';

import { useEffect, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Sparkles, Volume2, X } from 'lucide-react';
import { lookupWordOffline, type DictionaryEntry } from '@/src/data/learningContent';
import { speakPracticePhrase } from '@/src/services/speechService';

interface WordLookupPopoverProps {
  word: string;
  contextSentence?: string;
  anchorRect?: { top: number; left: number; bottom: number } | null;
  savedWords: Set<string>;
  onSaveToDeck: (entry: DictionaryEntry) => void;
  onClose: () => void;
}

export default function WordLookupPopover({
  word,
  contextSentence,
  anchorRect,
  savedWords,
  onSaveToDeck,
  onClose,
}: WordLookupPopoverProps) {
  const [entry, setEntry] = useState<DictionaryEntry>(() => lookupWordOffline(word));
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichNote, setEnrichNote] = useState<string | null>(null);

  useEffect(() => {
    setEntry(lookupWordOffline(word));
    setEnrichNote(null);
  }, [word]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isSaved = savedWords.has(entry.word.toLowerCase());

  const handleEnrichAi = async () => {
    setIsEnriching(true);
    setEnrichNote(null);
    try {
      const res = await fetch('/api/learning-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dictionary',
          word: entry.word,
          contextSentence,
        }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        entry?: Partial<DictionaryEntry>;
      };
      if (res.ok && data.entry && !data.fallback) {
        setEntry((prev) => ({
          ...prev,
          id: `ai-${(data.entry?.word ?? prev.word).toLowerCase().replace(/\s+/g, '-')}`,
          word: data.entry?.word || prev.word,
          ipa: data.entry?.ipa || prev.ipa,
          pos: data.entry?.pos || prev.pos,
          level: (data.entry?.level as DictionaryEntry['level']) || prev.level,
          meaningVi: data.entry?.meaningVi || prev.meaningVi,
          exampleEn: data.entry?.exampleEn || prev.exampleEn,
          exampleVi: data.entry?.exampleVi || prev.exampleVi,
          collocations: Array.isArray(data.entry?.collocations)
            ? data.entry.collocations
            : prev.collocations,
          vnTrapNote: data.entry?.vnTrapNote || prev.vnTrapNote,
        }));
      } else {
        setEnrichNote('Đang dùng từ điển offline tích hợp (chưa có Gemini API key).');
      }
    } catch {
      setEnrichNote('Không thể kết nối AI, giữ bản từ điển chuẩn offline.');
    } finally {
      setIsEnriching(false);
    }
  };

  // Clamp positioning cleanly within desktop viewport
  const stylePosition = anchorRect
    ? {
        top: `${Math.min(
          typeof window !== 'undefined' ? window.innerHeight - 340 : 420,
          Math.max(72, anchorRect.bottom + 8)
        )}px`,
        left: `${Math.min(
          typeof window !== 'undefined' ? window.innerWidth - 372 : 800,
          Math.max(16, anchorRect.left)
        )}px`,
      }
    : { top: '80px', right: '24px' };

  return (
    <div
      role="dialog"
      aria-label={`Word lookup for ${entry.word}`}
      style={stylePosition}
      className="fixed z-50 w-[356px] max-w-[calc(100vw-2rem)] rounded-2xl border border-purple-400/50 bg-charcoal-900 text-charcoal-50 shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-charcoal-700 bg-charcoal-950/70 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="text-base font-bold text-white tracking-tight">
              {entry.word}
            </h3>
            <span className="ipa text-xs text-pink-300">{entry.ipa}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-charcoal-300">
            {entry.pos} · CEFR {entry.level}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dictionary popup"
          className="rounded-lg p-1 text-charcoal-300 hover:bg-charcoal-800 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3 text-xs">
        {/* Audio pronunciation controls (US / UK) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => speakPracticePhrase(entry.word, { accent: 'US', speed: 0.95 })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-charcoal-800 px-2.5 py-1 text-[11px] font-semibold text-purple-200 hover:bg-purple-600 hover:text-white transition-colors"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>US</span>
          </button>
          <button
            type="button"
            onClick={() => speakPracticePhrase(entry.word, { accent: 'UK', speed: 0.95 })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-pink-500/40 bg-charcoal-800 px-2.5 py-1 text-[11px] font-semibold text-pink-200 hover:bg-pink-600 hover:text-white transition-colors"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>UK</span>
          </button>

          <button
            type="button"
            onClick={() => void handleEnrichAi()}
            disabled={isEnriching}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-800 px-2.5 py-1 text-[11px] font-medium text-charcoal-200 hover:border-purple-400 hover:text-white transition-colors disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-pink-400" />
            <span>{isEnriching ? 'Loading…' : 'Enrich AI'}</span>
          </button>
        </div>

        {/* Meaning */}
        <div className="rounded-xl border border-charcoal-700 bg-charcoal-800/70 px-3 py-2">
          <p className="text-[11px] font-semibold text-purple-300">Nghĩa tiếng Việt</p>
          <p className="mt-0.5 text-sm font-medium text-white leading-snug">
            {entry.meaningVi}
          </p>
        </div>

        {/* Example */}
        <div className="space-y-1">
          <p className="text-charcoal-100 leading-relaxed">&ldquo;{entry.exampleEn}&rdquo;</p>
          <p className="text-charcoal-400">{entry.exampleVi}</p>
        </div>

        {/* Collocations */}
        {entry.collocations.length > 0 && (
          <p className="text-[11px] text-charcoal-300">
            <span className="font-semibold text-pink-300">Cụm từ:</span>{' '}
            {entry.collocations.join(' · ')}
          </p>
        )}

        {/* VN Trap Note */}
        {entry.vnTrapNote && (
          <div className="rounded-xl border border-pink-500/35 bg-pink-950/35 px-3 py-2 text-[11px] text-pink-100 leading-relaxed">
            <span className="font-semibold text-pink-300">Lưu ý người Việt:</span>{' '}
            {entry.vnTrapNote}
          </div>
        )}

        {enrichNote && (
          <p className="text-[11px] text-charcoal-400">{enrichNote}</p>
        )}
      </div>

      {/* Footer CTA */}
      <div className="px-4 py-2.5 border-t border-charcoal-700 bg-charcoal-950/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSaveToDeck(entry)}
          disabled={isSaved}
          className={`w-full inline-flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-colors ${
            isSaved
              ? 'bg-charcoal-800 text-purple-300 border border-purple-500/30 cursor-default'
              : 'bg-purple-600 text-white hover:bg-purple-500'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Saved in SM-2 Deck</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save to SM-2 Deck</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
