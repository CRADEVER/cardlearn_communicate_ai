'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Globe,
  Headphones,
  Loader2,
  Volume2,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  PODCAST_EPISODES,
} from '@/src/data/lexiCoursesData';
import { speakPracticePhrase } from '@/src/services/speechService';

interface PodcastAndBookReaderViewProps {
  mode: 'podcast' | 'book';
  onClose: () => void;
}

interface ImportedMedia {
  title: string;
  sourceType: 'youtube' | 'web';
  sentences: string[];
}

export default function PodcastAndBookReaderView({
  mode,
  onClose,
}: PodcastAndBookReaderViewProps) {
  const [selectedPodcastId, setSelectedPodcastId] = useState(
    PODCAST_EPISODES[0].id
  );
  const [selectedChapterId, setSelectedChapterId] = useState(
    BOOK_CHAPTERS[0].id
  );
  const [speed, setSpeed] = useState(0.95);
  const [showVi, setShowVi] = useState(true);

  // Nhập từ YouTube / Web
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importedMedia, setImportedMedia] = useState<ImportedMedia | null>(null);

  const activePodcast =
    PODCAST_EPISODES.find((p) => p.id === selectedPodcastId) ??
    PODCAST_EPISODES[0];
  const activeChapter =
    BOOK_CHAPTERS.find((c) => c.id === selectedChapterId) ?? BOOK_CHAPTERS[0];

  const handleImportUrl = async () => {
    const trimmed = importUrl.trim();
    if (!trimmed) return;
    setImporting(true);
    setImportError('');
    try {
      const res = await fetch('/api/media-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as Partial<ImportedMedia> & {
        error?: string;
      };
      if (!res.ok || !data.sentences?.length) {
        setImportError(data.error ?? 'Không thể trích xuất nội dung từ đường dẫn này.');
      } else {
        setImportedMedia({
          title: data.title ?? 'Nội dung đã nhập',
          sourceType: data.sourceType === 'youtube' ? 'youtube' : 'web',
          sentences: data.sentences,
        });
      }
    } catch {
      setImportError('Lỗi kết nối khi tải nội dung từ mạng.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 border-b-[3px] bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVi((prev) => !prev)}
            className={`rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all ${
              showVi
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            {showVi ? 'Ẩn dịch tiếng Việt' : 'Hiện dịch tiếng Việt'}
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1">
            {[0.8, 0.95, 1.1].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeed(spd)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  speed === spd
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Nhập bài đọc / Podcast trực tiếp từ YouTube hoặc trang web */}
      <div className="rounded-3xl border border-indigo-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-extrabold text-slate-900">
            Lấy bài đọc / phụ đề từ YouTube hoặc trang web tiếng Anh
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="Dán link YouTube hoặc bài báo tiếng Anh (https://...)"
            className="flex-1 h-11 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            disabled={importing || !importUrl.trim()}
            onClick={() => void handleImportUrl()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border-b-[3px] border-indigo-800 bg-indigo-600 px-5 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-all shrink-0"
          >
            {importing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang tải...
              </>
            ) : (
              'Tải nội dung'
            )}
          </button>
        </div>

        {importError && (
          <p className="text-xs font-bold text-rose-600">{importError}</p>
        )}

        {importedMedia && (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-slate-900">
                {importedMedia.title}
              </span>
              <button
                type="button"
                onClick={() =>
                  speakPracticePhrase(importedMedia.sentences.join(' '), {
                    speed,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
              >
                <Volume2 className="h-4 w-4" />
                Nghe tất cả
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto scrollbar-thin pr-1">
              {importedMedia.sentences.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <p className="text-sm font-semibold text-slate-800">{s}</p>
                  <button
                    type="button"
                    onClick={() => speakPracticePhrase(s, { speed })}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {mode === 'podcast' ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
                <Headphones className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase text-purple-600">
                  Podcast · {activePodcast.series}
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {activePodcast.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {PODCAST_EPISODES.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setSelectedPodcastId(ep.id)}
                  className={`rounded-2xl border px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                    ep.id === activePodcast.id
                      ? 'border-purple-600 bg-purple-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {ep.title}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              speakPracticePhrase(
                activePodcast.lines.map((l) => l.en).join(' '),
                { speed }
              )
            }
            className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-purple-800 bg-purple-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 hover:bg-purple-700 transition-all"
          >
            <Volume2 className="h-5 w-5" />
            Nghe toàn bộ Podcast
          </button>

          <div className="space-y-3 pt-2">
            {activePodcast.lines.map((line, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <span className="text-xs font-extrabold uppercase text-indigo-700">
                    {line.speaker}
                  </span>
                  <p className="text-base font-bold text-slate-900">{line.en}</p>
                  {showVi && (
                    <p className="text-sm text-slate-600">{line.vi}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakPracticePhrase(line.en, { speed })}
                  title="Nghe câu này"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 hover:bg-indigo-50"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <BookOpen className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase text-emerald-700">
                  Sách của tuần · {activeChapter.bookTitle}
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {activeChapter.chapterTitle}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {BOOK_CHAPTERS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChapterId(ch.id)}
                  className={`rounded-2xl border px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                    ch.id === activeChapter.id
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {ch.chapterTitle}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {activeChapter.paragraphs.map((p, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-base font-bold text-slate-900 leading-relaxed">
                    {p.en}
                  </p>
                  {showVi && (
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {p.vi}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakPracticePhrase(p.en, { speed })}
                  title="Nghe đoạn này"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-700 hover:bg-emerald-50"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-extrabold text-amber-900">
            {activeChapter.moralVi}
          </div>
        </div>
      )}
    </div>
  );
}
