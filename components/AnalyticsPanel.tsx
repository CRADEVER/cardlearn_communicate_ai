'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import type { Message, Scores, SpeakingError } from '@/types/chat'
import { CRITERIA, ERROR_META, bandLabel, buildSummary, formatBand } from '@/lib/ielts'

interface AnalyticsPanelProps {
  messages: Message[]
  isScoring: boolean
}

type View = 'latest' | 'average'
type ShownError = SpeakingError & { count?: number }

function ScoreRow({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-slate-700">{label}</span>
        <span className="font-serif text-xl font-semibold leading-none text-navy-900">
          {formatBand(value)}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 rounded-full bg-slate-100"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={9}
        aria-valuenow={value ?? undefined}
      >
        <div
          className="h-full rounded-full bg-navy-700 transition-[width] duration-500"
          style={{ width: `${value === null ? 0 : (value / 9) * 100}%` }}
        />
      </div>
    </div>
  )
}

function PronunciationAlert({ e }: { e: ShownError }) {
  const meta = ERROR_META[e.type]
  return (
    <li className="rounded border border-amber-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-semibold text-slate-900">{meta.label}</span>
        {meta.l1 && <span className="chip border-amber-300 bg-amber-100 text-amber-900">Vietnamese L1</span>}
        {e.confidence === 'possible' && <span className="chip">Possible</span>}
        {e.count && e.count > 1 && <span className="chip">×{e.count}</span>}
      </div>
      <p className="mt-1.5 text-sm text-slate-800">
        <span className="text-slate-500 line-through decoration-slate-300">{e.said || '—'}</span>
        {e.target && (
          <>
            <span className="mx-1.5 text-slate-400">→</span>
            <span className="font-semibold">{e.target}</span>
          </>
        )}
        {e.ipa && <span className="ipa ml-2 text-slate-600">{e.ipa}</span>}
      </p>
      {e.explanation && <p className="mt-1 text-xs leading-relaxed text-slate-600">{e.explanation}</p>}
      {e.tipVi && (
        <p lang="vi" className="mt-1.5 border-l-2 border-amber-300 pl-2 text-xs leading-relaxed text-slate-700">
          {e.tipVi}
        </p>
      )}
    </li>
  )
}

function LanguageIssue({ e }: { e: ShownError }) {
  const meta = ERROR_META[e.type]
  return (
    <li className="border-t border-slate-100 py-2.5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="chip">{meta.category}</span>
        <span className="text-xs font-medium text-slate-700">{meta.label}</span>
        {e.count && e.count > 1 && <span className="chip">×{e.count}</span>}
      </div>
      <p className="mt-1 text-sm text-slate-800">
        <span className="text-slate-500 line-through decoration-slate-300">{e.said || '—'}</span>
        {e.target && (
          <>
            <span className="mx-1.5 text-slate-400">→</span>
            <span className="font-semibold">{e.target}</span>
          </>
        )}
      </p>
      {e.explanation && <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{e.explanation}</p>}
    </li>
  )
}

export default function AnalyticsPanel({ messages, isScoring }: AnalyticsPanelProps) {
  const [view, setView] = useState<View>('latest')

  const evaluated = useMemo(() => messages.filter((m) => m.role === 'user' && m.evaluation), [messages])
  const latest = evaluated[evaluated.length - 1]?.evaluation
  const summary = useMemo(() => buildSummary(messages), [messages])

  const hasData = evaluated.length > 0
  const scores: Scores | undefined = view === 'latest' ? latest?.scores : summary?.scores
  const overall = view === 'latest' ? latest?.overall ?? null : summary?.overall ?? null
  const errors: ShownError[] = view === 'latest' ? latest?.errors ?? [] : summary?.recurring ?? []

  const pronErrors = errors.filter((e) => e.category === 'pronunciation')
  const otherErrors = errors.filter((e) => e.category !== 'pronunciation')

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Evaluation</h2>
          <p className="text-xs text-slate-500">
            {isScoring ? 'Scoring the latest answer…' : `${evaluated.length} answer${evaluated.length === 1 ? '' : 's'} scored`}
          </p>
        </div>
        <div role="tablist" aria-label="Evaluation view" className="flex rounded border border-slate-300 p-0.5 text-xs font-medium">
          {(['latest', 'average'] as const).map((v) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-sm px-2.5 py-1 transition-colors ${
                view === v ? 'bg-navy-800 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {v === 'latest' ? 'Latest answer' : 'Session average'}
            </button>
          ))}
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Điểm tổng */}
        <section aria-label="Estimated overall band" className="flex items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="field-label">Estimated overall band</p>
            <p className="mt-1 font-serif text-5xl font-semibold leading-none text-navy-900">{formatBand(overall)}</p>
          </div>
          <p className="pb-1 text-right text-sm text-slate-600">{hasData ? bandLabel(overall) : 'Awaiting first answer'}</p>
        </section>

        {view === 'latest' && latest && !latest.reliable && (
          <div className="flex gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-600">
            <Info aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>Short answer ({latest.wordCount} words): there is little evidence to score, so treat these bands as low confidence.</p>
          </div>
        )}
        {view === 'latest' && latest?.inputMode === 'text' && (
          <div className="flex gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-600">
            <Info aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>Typed answer: Fluency and Pronunciation need spoken input and are not rated.</p>
          </div>
        )}

        {/* 4 tiêu chí */}
        <section aria-label="Criteria" className="space-y-3.5">
          {CRITERIA.map((c) => (
            <ScoreRow key={c.key} label={c.label} value={scores ? scores[c.key] : null} />
          ))}
        </section>

        {/* Hộp cảnh báo lỗi phát âm của người Việt */}
        <section
          aria-label="Pronunciation warnings for Vietnamese speakers"
          className="rounded border border-amber-300 bg-amber-50"
        >
          <div className="flex items-center gap-2 border-b border-amber-200 px-3 py-2.5">
            <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-amber-700" />
            <h3 className="text-sm font-semibold text-amber-950">Pronunciation warnings: Vietnamese speakers</h3>
            {pronErrors.length > 0 && (
              <span className="ml-auto rounded bg-amber-200 px-1.5 text-xs font-semibold text-amber-950">
                {pronErrors.length}
              </span>
            )}
          </div>
          <div className="space-y-2 p-3">
            {!hasData ? (
              <p className="text-sm text-slate-600">
                Alerts for dropped final consonants (/s, z, t, d/), word stress and the dental fricatives /θ, ð/ appear here after your first answer.
              </p>
            ) : pronErrors.length === 0 ? (
              <p className="text-sm text-slate-700">
                No pronunciation issues were detected {view === 'latest' ? 'in this answer' : 'in this session'}.
              </p>
            ) : (
              <ul className="space-y-2">
                {pronErrors.map((e, i) => (
                  <PronunciationAlert key={`${e.type}-${e.said}-${i}`} e={e} />
                ))}
              </ul>
            )}
            <p className="text-xs leading-relaxed text-slate-600">
              Estimated from the speech-recognition transcript and its confidence, not from acoustic analysis. Recognisers
              often correct accented speech, so some real errors cannot be detected.
            </p>
          </div>
        </section>

        {/* Ngữ pháp, từ vựng, lưu loát */}
        {hasData && (
          <section aria-label="Grammar, vocabulary and fluency issues" className="panel p-3">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              Grammar, vocabulary and fluency
              {view === 'average' && <span className="ml-1.5 font-normal text-slate-500">(most frequent)</span>}
            </h3>
            {otherErrors.length === 0 ? (
              <p className="text-sm text-slate-600">No issues recorded.</p>
            ) : (
              <ul>
                {otherErrors.map((e, i) => (
                  <LanguageIssue key={`${e.type}-${e.said}-${i}`} e={e} />
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Điểm mạnh và việc cần làm tiếp */}
        {view === 'latest' && latest && (latest.strengths.length > 0 || latest.focus) && (
          <section aria-label="Feedback" className="space-y-3 text-sm">
            {latest.strengths.length > 0 && (
              <div>
                <h3 className="font-semibold text-slate-900">Strengths</h3>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                  {latest.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
            {latest.focus && (
              <div>
                <h3 className="font-semibold text-slate-900">Next focus</h3>
                <p className="mt-1 text-slate-700">{latest.focus}</p>
              </div>
            )}
          </section>
        )}
        {view === 'average' && summary && summary.focus.length > 0 && (
          <section aria-label="Focus areas" className="text-sm">
            <h3 className="font-semibold text-slate-900">Recent focus areas</h3>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
              {summary.focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
