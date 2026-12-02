'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Globe,
  Headphones,
  Loader2,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_BOOKS } from '@/src/data/books';
import { ALL_PODCASTS } from '@/src/data/podcasts';
import { lookupWordOffline } from '@/src/data/learningContent';
import { lookupOxfordWord } from '@/src/data/vocabulary';
import { speakPracticePhrase } from '@/src/services/speechService';

interface PodcastAndBookReaderViewProps {
  mode: 'podcast' | 'book';
  onClose: () => void;
  savedWords?: string[];
  onSaveWordToDeck?: (word: string, meaningVi?: string, ipa?: string) => void;
}

interface ImportedMedia {
  title: string;
  sourceType: 'youtube' | 'web';
  sentences: string[];
}

interface SelectedWordInfo {
  word: string;
  ipa: string;
  pos: string;
  meaningVi: string;
  exampleEn?: string;
  exampleVi?: string;
}

export default function PodcastAndBookReaderView({
  mode,
  onClose,
  savedWords = [],
  onSaveWordToDeck,
}: PodcastAndBookReaderViewProps) {
  const [selectedPodcastId, setSelectedPodcastId] = useState(
    ALL_PODCASTS[0]?.id ?? ''
  );
  const [selectedChapterId, setSelectedChapterId] = useState(
    ALL_BOOKS[0]?.id ?? ''
  );
  const [speed, setSpeed] = useState(0.95);
  const [showVi, setShowVi] = useState(true);
  const [selectedWord, setSelectedWord] = useState<SelectedWordInfo | null>(
    null
  );

  // Nhập từ YouTube / Web
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importedMedia, setImportedMedia] = useState<ImportedMedia | null>(
    null
  );

  const podcast =
    ALL_PODCASTS.find((p) => p.id === selectedPodcastId) ?? ALL_PODCASTS[0];
  const chapter =
    ALL_BOOKS.find((b) => b.id === selectedChapterId) ?? ALL_BOOKS[0];

  const handleWordClick = (rawToken: string) => {
    const clean = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (!clean || clean.length < 2) return;

    const oxford = lookupOxfordWord(clean);
    if (oxford) {
      setSelectedWord({
        word: oxford.word,
        ipa: oxford.ipa,
        pos: oxford.pos,
        meaningVi: oxford.meaningVi,
        exampleEn: oxford.exampleEn,
        exampleVi: oxford.exampleVi,
      });
      speakPracticePhrase(oxford.word, { accent: 'US', speed: 0.95 });
      return;
    }

    const offline = lookupWordOffline(clean);
    setSelectedWord({
      word: offline.word || clean,
      ipa: offline.ipa || '/.../',
      pos: offline.pos || 'từ vựng',
      meaningVi:
        offline.meaningVi && !offline.meaningVi.startsWith('Từ vựng')
          ? offline.meaningVi
          : `Nghĩa tiếng Việt của "${clean.toLowerCase()}" (từ trong bài đọc)`,
      exampleEn: offline.exampleEn,
      exampleVi: offline.exampleVi,
    });
    speakPracticePhrase(clean, { accent: 'US', speed: 0.95 });
  };

  const renderClickableText = (text: string) => {
    const tokens = text.split(/(\s+)/);
    return tokens.map((token, idx) => {
      if (/^\s+$/.test(token)) {
        return <span key={idx}>{token}</span>;
      }
      const clean = token.replace(/[^a-zA-Z'-]/g, '');
      const isSelected =
        selectedWord &&
        clean.toLowerCase() === selectedWord.word.toLowerCase();

      if (!clean) {
        return <span key={idx}>{token}</span>;
      }

      return (
        <button
          key={idx}
          type="button"
          onClick={() => handleWordClick(clean)}
          className={`inline rounded-md px-0.5 transition hover:bg-indigo-100 hover:text-indigo-800 ${
            isSelected
              ? 'bg-indigo-600 font-bold text-white hover:bg-indigo-600 hover:text-white'
              : ''
          }`}
          title="Nhấn để dịch và lưu từ"
        >
          {token}
        </button>
      );
    });
  };

  const handleImportMedia = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    setImportError('');
    try {
      const res = await fetch('/api/media-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || 'Không thể tải nội dung từ đường dẫn này.');
      } else {
        setImportedMedia(data);
      }
    } catch {
      setImportError('Lỗi kết nối máy chủ khi tải nội dung.');
    } finally {
      setImporting(false);
    }
  };

  const isCurrentWordSaved = selectedWord
    ? savedWords.some(
        (w) => w.toLowerCase() === selectedWord.word.toLowerCase()
      )
    : false;

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-8">
      {/* Thanh tiêu đề */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVi((prev) => !prev)}
            className={`rounded-2xl border-b-[3px] px-3.5 py-2 text-xs sm:text-sm font-bold shadow-sm transition ${
              showVi
                ? 'border-indigo-800 bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {showVi ? 'Đang hiện dịch Việt' : 'Chỉ hiện tiếng Anh'}
          </button>

          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm"
          >
            <option value={0.8}>0.8x Chậm</option>
            <option value={0.95}>0.95x Vừa</option>
            <option value={1.1}>1.1x Nhanh</option>
          </select>
        </div>
      </div>

      {/* Bộ chọn nội dung (Sách hoặc Podcast) - lướt ngang trên mobile */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x touch-pan-x pb-1">
        {mode === 'podcast'
          ? ALL_PODCASTS.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  setSelectedPodcastId(ep.id);
                  setImportedMedia(null);
                }}
                className={`snap-start rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold shadow-sm transition whitespace-nowrap shrink-0 ${
                  selectedPodcastId === ep.id && !importedMedia
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {ep.title}
              </button>
            ))
          : ALL_BOOKS.map((bk) => (
              <button
                key={bk.id}
                type="button"
                onClick={() => {
                  setSelectedChapterId(bk.id);
                  setImportedMedia(null);
                  setSelectedWord(null);
                }}
                className={`snap-start rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold shadow-sm transition whitespace-nowrap shrink-0 ${
                  selectedChapterId === bk.id && !importedMedia
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {bk.bookTitle}
              </button>
            ))}
      </div>

      {/* Thẻ dịch từ nhanh khi bấm vào từng từ */}
      {selectedWord && (
        <div className="sticky top-2.5 z-20 rounded-3xl border-2 border-indigo-200 bg-white p-4 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold text-slate-900">
                  {selectedWord.word}
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  {selectedWord.ipa}
                </span>
                <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                  {selectedWord.pos}
                </span>
              </div>
              <p className="text-sm font-bold text-emerald-700">
                {selectedWord.meaningVi}
              </p>
              {selectedWord.exampleEn && (
                <p className="text-xs font-semibold text-slate-600">
                  {selectedWord.exampleEn}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(selectedWord.word, {
                    accent: 'US',
                    speed: 0.9,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-100 px-3 py-2 text-xs sm:text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                <Volume2 className="h-4 w-4" />
                Nghe
              </button>

              {onSaveWordToDeck && (
                <button
                  type="button"
                  disabled={isCurrentWordSaved}
                  onClick={() =>
                    onSaveWordToDeck(
                      selectedWord.word,
                      selectedWord.meaningVi,
                      selectedWord.ipa
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold shadow-sm transition ${
                    isCurrentWordSaved
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {isCurrentWordSaved ? (
                    <>
                      <BookmarkCheck className="h-4 w-4" />
                      Đã lưu
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-4 w-4" />
                      Lưu từ
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedWord(null)}
                className="rounded-2xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nội dung Sách / Podcast / Trang nhập */}
      {importedMedia ? (
        <div className="space-y-3.5 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {importedMedia.title}
            </h2>
            <button
              type="button"
              onClick={() => setImportedMedia(null)}
              className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              Đóng bài nhập
            </button>
          </div>
          <div className="space-y-2.5">
            {importedMedia.sentences.map((s, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5"
              >
                <p className="text-sm sm:text-base font-semibold leading-relaxed text-slate-800">
                  {renderClickableText(s)}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakPracticePhrase(s, { accent: 'US', speed })
                  }
                  className="shrink-0 rounded-xl bg-white p-2 text-indigo-600 shadow-sm hover:bg-indigo-50"
                  title="Nghe câu này"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : mode === 'podcast' && podcast ? (
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <Headphones className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-violet-600">
                  {podcast.series} · {podcast.level}
                </p>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {podcast.title}
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                speakPracticePhrase(
                  podcast.lines.map((l) => l.en).join('. '),
                  { accent: 'UK', speed }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-violet-800 bg-violet-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-violet-700"
            >
              <Volume2 className="h-4 w-4" />
              Nghe toàn bài
            </button>
          </div>

          <div className="space-y-2.5">
            {podcast.lines.map((line, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5"
              >
                <div className="space-y-1">
                  <span className="inline-block rounded-lg bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-800">
                    {line.speaker}
                  </span>
                  <p className="text-sm sm:text-base font-bold text-slate-900">
                    {renderClickableText(line.en)}
                  </p>
                  {showVi && (
                    <p className="text-xs sm:text-sm font-medium text-slate-600">
                      {line.vi}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakPracticePhrase(line.en, { accent: 'UK', speed })
                  }
                  className="shrink-0 rounded-xl bg-white p-2 text-violet-600 shadow-sm hover:bg-violet-50"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : chapter ? (
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-700">
                  {chapter.bookTitle} · {chapter.author} · {chapter.level}
                </p>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {chapter.chapterTitle}
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                speakPracticePhrase(
                  chapter.paragraphs.map((p) => p.en).join(' '),
                  { accent: 'US', speed }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-emerald-800 bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Volume2 className="h-4 w-4" />
              Nghe cả chương
            </button>
          </div>

          <div className="space-y-3">
            {chapter.paragraphs.map((para, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 sm:p-4"
              >
                <div className="space-y-1.5">
                  <p className="text-sm sm:text-base font-bold leading-relaxed text-slate-900">
                    {renderClickableText(para.en)}
                  </p>
                  {showVi && (
                    <p className="text-xs sm:text-sm font-medium text-slate-600">
                      {para.vi}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakPracticePhrase(para.en, { accent: 'US', speed })
                  }
                  className="shrink-0 rounded-xl bg-white p-2 text-emerald-600 shadow-sm hover:bg-emerald-50"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs sm:text-sm font-bold text-emerald-900">
            Bài học rút ra: {chapter.moralVi}
          </div>
        </div>
      ) : null}

      {/* Nhập bài từ YouTube hoặc trang web */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
        <div className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Globe className="h-4 w-4 text-indigo-600" />
          Nhập từ YouTube hoặc Web
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="url"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="Dán link bài báo hoặc video YouTube tiếng Anh..."
            className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            disabled={importing || !importUrl.trim()}
            onClick={handleImportMedia}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {importing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Tải nội dung'
            )}
          </button>
        </div>
        {importError && (
          <p className="mt-2 text-xs sm:text-sm font-bold text-rose-600">
            {importError}
          </p>
        )}
      </div>
    </div>
  );
}
