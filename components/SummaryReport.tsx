'use client'

import { useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Printer, X } from 'lucide-react'
import type { ChatContext, Message } from '@/types/chat'
import { CRITERIA, ERROR_META, bandLabel, buildSummary, formatBand } from '@/lib/ielts'

interface SummaryReportProps {
  context: ChatContext
  messages: Message[]
  startedAt: number | null
  onClose: () => void
  onRestart: () => void
}

const formatDuration = (sec: number) => {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="field-label">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold text-slate-900">{value}</dd>
    </div>
  )
}

export default function SummaryReport({ context, messages, startedAt, onClose, onRestart }: SummaryReportProps) {
  const summary = useMemo(() => buildSummary(messages), [messages])
  const durationSec = startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0
  const maxErrorCount = summary?.errorCounts[0]?.count ?? 1

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      id="report-portal"
      role="dialog"
      aria-modal="true"
      aria-label="Speaking performance report"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-100"
    >
      {/* Thanh công cụ */}
      <div className="print-hide pt-safe sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-navy-900 px-4 py-2.5 text-white">
        <p className="text-sm font-medium">Session report</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn border-navy-600 bg-transparent px-3 py-1.5 text-xs text-white hover:bg-navy-800"
          >
            <Printer aria-hidden className="h-3.5 w-3.5" /> Print or save as PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to session"
            className="btn border-navy-600 bg-transparent px-2 py-1.5 text-white hover:bg-navy-800"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-4xl space-y-6 bg-white px-5 py-8 sm:px-10 print:px-0">
        <header className="border-b border-slate-200 pb-5">
          <h1 className="font-serif text-3xl font-bold leading-tight text-navy-900">Speaking performance report</h1>
          <p className="mt-1 text-sm text-slate-600">
            {context.category}: {context.title}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Date" value={new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />
            <Stat label="Session length" value={startedAt ? formatDuration(durationSec) : '–'} />
            <Stat label="Answers scored" value={String(summary?.answers ?? 0)} />
            <Stat label="Words spoken" value={String(summary?.totalWords ?? 0)} />
          </dl>
        </header>

        {!summary ? (
          <p className="rounded border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            No answers were scored in this session, so there is nothing to report yet. Return to the session and record
            at least one answer.
          </p>
        ) : (
          <>
            {/* Điểm */}
            <section aria-label="Estimated bands" className="print-avoid-break grid gap-6 sm:grid-cols-[14rem_1fr]">
              <div className="border-slate-200 sm:border-r sm:pr-6">
                <p className="field-label">Estimated overall band</p>
                <p className="mt-1 font-serif text-7xl font-semibold leading-none text-navy-900">
                  {formatBand(summary.overall)}
                </p>
                <p className="mt-2 text-sm text-slate-600">{bandLabel(summary.overall)}</p>
                {summary.avgWpm !== null && (
                  <p className="mt-4 text-sm text-slate-600">
                    Average speech rate: <span className="font-semibold text-slate-900">{summary.avgWpm} words per minute</span>
                  </p>
                )}
              </div>
              <div className="space-y-4">
                {CRITERIA.map((c) => {
                  const v = summary.scores[c.key]
                  return (
                    <div key={c.key}>
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm text-slate-800">{c.label}</span>
                        <span className="font-serif text-xl font-semibold text-navy-900">{formatBand(v)}</span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-navy-700"
                          style={{ width: `${v === null ? 0 : (v / 9) * 100}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            {summary.reliableAnswers < summary.answers && (
              <p className="rounded border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                {summary.reliableAnswers > 0
                  ? `Bands are averaged over the ${summary.reliableAnswers} answer${summary.reliableAnswers === 1 ? '' : 's'} long enough to score reliably. Very short answers are listed below but not averaged.`
                  : 'Every answer was very short, so these bands are low confidence. Aim for 2 to 4 sentences per Part 1 answer and 150 words or more in Part 2.'}
              </p>
            )}

            {/* Diễn tiến theo từng câu */}
            {summary.trend.length > 1 && (
              <section aria-label="Progress across answers" className="print-avoid-break">
                <h2 className="text-base font-semibold text-slate-900">Progress across answers</h2>
                <div className="mt-3 flex h-28 items-end gap-2 border-b border-slate-200">
                  {summary.trend.map((t) => (
                    <div key={t.index} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-xs font-medium text-slate-700">{formatBand(t.overall)}</span>
                      <div
                        className={`w-full max-w-[2.5rem] rounded-t-sm ${t.reliable ? 'bg-navy-700' : 'bg-slate-300'}`}
                        style={{ height: `${t.overall === null ? 0 : (t.overall / 9) * 70}%` }}
                        title={t.reliable ? undefined : 'Short answer, low confidence'}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex gap-2">
                  {summary.trend.map((t) => (
                    <span key={t.index} className="flex-1 text-center text-xs text-slate-500">
                      {t.index}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">Grey bars are short answers with low scoring confidence.</p>
              </section>
            )}

            {/* Hồ sơ lỗi */}
            <section aria-label="Error profile" className="print-avoid-break">
              <h2 className="text-base font-semibold text-slate-900">Error profile</h2>
              {summary.totalErrors === 0 ? (
                <p className="mt-2 text-sm text-slate-700">No errors were recorded in this session.</p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-slate-600">
                    {summary.totalErrors} errors recorded.{' '}
                    <span className="font-medium text-slate-900">{summary.l1Errors}</span> follow patterns typical of Vietnamese
                    speakers of English (sound, stress, articles, plurals and word order).
                  </p>
                  <ul className="mt-3 space-y-2">
                    {summary.errorCounts.map(({ type, count }) => (
                      <li key={type} className="grid grid-cols-[minmax(0,12rem)_1fr_1.5rem] items-center gap-3 text-sm">
                        <span className="truncate text-slate-800">
                          {ERROR_META[type].label}
                          {ERROR_META[type].l1 && <span className="ml-1.5 text-xs text-amber-800">L1</span>}
                        </span>
                        <span className="h-2 rounded-full bg-slate-100">
                          <span
                            className={`block h-full rounded-full ${
                              ERROR_META[type].category === 'pronunciation' ? 'bg-amber-500' : 'bg-navy-600'
                            }`}
                            style={{ width: `${(count / maxErrorCount) * 100}%` }}
                          />
                        </span>
                        <span className="text-right font-medium text-slate-700">{count}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-slate-500">Amber bars are pronunciation errors, navy bars are grammar, vocabulary and fluency.</p>
                </>
              )}
            </section>

            {/* Lỗi lặp lại */}
            {summary.recurring.length > 0 && (
              <section aria-label="Most frequent errors" className="print-avoid-break">
                <h2 className="text-base font-semibold text-slate-900">Errors to fix first</h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-300 text-xs font-medium text-slate-500">
                        <th className="py-2 pr-3 font-medium">Said</th>
                        <th className="py-2 pr-3 font-medium">Target</th>
                        <th className="py-2 pr-3 font-medium">Type</th>
                        <th className="py-2 pr-3 text-right font-medium">Count</th>
                        <th className="py-2 font-medium">Tip</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recurring.map((e, i) => (
                        <tr key={`${e.type}-${e.said}-${i}`} className="border-b border-slate-100 align-top">
                          <td className="py-2 pr-3 text-slate-500 line-through decoration-slate-300">{e.said || '–'}</td>
                          <td className="py-2 pr-3 font-semibold text-slate-900">
                            {e.target || '–'}
                            {e.ipa && <span className="ipa ml-1.5 font-normal text-slate-600">{e.ipa}</span>}
                          </td>
                          <td className="py-2 pr-3 text-slate-700">{ERROR_META[e.type].label}</td>
                          <td className="py-2 pr-3 text-right text-slate-700">{e.count}</td>
                          <td lang="vi" className="py-2 text-xs leading-relaxed text-slate-600">{e.tipVi ?? e.explanation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Điểm mạnh, ưu tiên, bài tập */}
            <section aria-label="Recommendations" className="grid gap-6 sm:grid-cols-2">
              <div className="print-avoid-break">
                <h2 className="text-base font-semibold text-slate-900">Strengths</h2>
                {summary.strengths.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {summary.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">No strengths were recorded.</p>
                )}
              </div>
              <div className="print-avoid-break">
                <h2 className="text-base font-semibold text-slate-900">Priorities for the next session</h2>
                {summary.focus.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {summary.focus.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">No priorities were recorded.</p>
                )}
              </div>
            </section>

            {summary.drills.length > 0 && (
              <section aria-label="Recommended practice" className="print-avoid-break">
                <h2 className="text-base font-semibold text-slate-900">Recommended practice</h2>
                <ul className="mt-2 space-y-3">
                  {summary.drills.map((d) => (
                    <li key={d.type} className="border-l-2 border-navy-700 pl-3">
                      <p className="text-sm font-semibold text-slate-900">{ERROR_META[d.type].label}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{d.text}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <footer className="border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
          Estimated by an AI model against the public IELTS Speaking band descriptors. This is practice feedback, not an
          official IELTS result. Pronunciation is judged from a speech-recognition transcript and its confidence score, not
          from the audio signal.
        </footer>

        <div className="print-hide flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="btn">
            Back to session
          </button>
          <button type="button" onClick={onRestart} className="btn btn-primary">
            Start a new session
          </button>
        </div>
      </article>
    </div>,
    document.body
  )
}
