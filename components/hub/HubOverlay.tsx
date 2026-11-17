'use client'

import { useEffect, useState, type RefObject } from 'react'
import { ChevronLeft, ChevronRight, Compass, Keyboard, Video, Volume2, VolumeX, X } from 'lucide-react'
import type { Station } from '@/lib/stations'

interface Props {
  station: Station | null // station currently focused (card open)
  near: Station | null // station the avatar is standing at (enter prompt)
  index: number
  total: number
  view: 'first' | 'third'
  muted: boolean
  hudRef: RefObject<HTMLDivElement>
  dockRef: RefObject<HTMLDivElement>
  onEnter: () => void
  onEnterNear: () => void
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onOverview: () => void
  onToggleView: () => void
  onToggleMute: () => void
}

const GLASS =
  'border border-white/15 bg-navy-950/55 text-white shadow-[0_8px_32px_rgba(2,8,30,0.45)] backdrop-blur-xl'
const DOCK_BTN =
  'inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-cyan-300 aria-pressed:bg-white/20 aria-expanded:bg-white/20'

const HELP: [string, string][] = [
  ['Drag', 'Look around'],
  ['W A S D', 'Walk'],
  ['V', 'Switch view'],
  ['E', 'Enter station'],
  ['M', 'Mute sound'],
]

export default function HubOverlay(p: Props) {
  const s = p.station
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    if (!helpOpen) return
    const onKey = (e: KeyboardEvent) => e.code === 'Escape' && setHelpOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen])

  return (
    <>
      {/* Station card (bottom-left) */}
      {s && (
        <div
          ref={p.hudRef}
          style={{ borderLeftColor: s.accent }}
          className={`${GLASS} absolute bottom-24 left-3 z-20 w-[calc(100vw-1.5rem)] max-w-xs rounded-2xl border-l-4 p-4 md:bottom-4 md:left-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white/80">
                {s.code} · {p.index + 1}/{p.total}
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-bold leading-tight">{s.title}</h2>
              <p className="text-xs text-white/60">{s.tagline}</p>
            </div>
            <button type="button" onClick={p.onClose} aria-label="Close" className={`${DOCK_BTN} h-8 min-w-8 px-1.5`}>
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-white/80">{s.blurb}</p>
          <button
            type="button"
            onClick={p.onEnter}
            className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-white px-3 py-2 text-sm font-semibold text-navy-900 transition-colors hover:bg-cyan-100"
          >
            Enter station
          </button>
        </div>
      )}

      {/* Proximity prompt: appears when the avatar stands at a station and no card is open */}
      {!s && p.near && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-3 md:bottom-6">
          <button
            type="button"
            onClick={p.onEnterNear}
            aria-live="polite"
            className={`${GLASS} pointer-events-auto inline-flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-white/15`}
          >
            <kbd className="rounded-md border border-white/25 bg-white/10 px-1.5 py-0.5 font-sans text-xs font-semibold">E</kbd>
            <span>
              Enter <span className="font-semibold">{p.near.title}</span>
            </span>
          </button>
        </div>
      )}

      {/* All controls: one glass dock, bottom-right */}
      <div ref={p.dockRef} className="pb-safe absolute bottom-4 right-3 z-20 sm:right-4">
        <div className="relative">
          {helpOpen && (
            <div
              id="hub-help"
              role="dialog"
              aria-label="Controls"
              className={`${GLASS} absolute bottom-full right-0 mb-2 w-64 rounded-2xl p-3 text-xs`}
            >
              <ul className="space-y-1.5">
                {HELP.map(([key, label]) => (
                  <li key={label} className="flex items-center justify-between gap-3">
                    <span className="text-white/75">{label}</span>
                    <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-sans font-medium text-white">
                      {key}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <nav aria-label="Campus controls" className={`${GLASS} flex items-center gap-0.5 rounded-2xl p-1.5`}>
            <button
              type="button"
              onClick={p.onToggleView}
              title="Switch between 1st and 3rd person (V)"
              aria-label={`Camera view: ${p.view} person. Press to switch`}
              className={DOCK_BTN}
            >
              <Video aria-hidden className="h-4 w-4" />
              <span className="text-xs">{p.view === 'first' ? '1st' : '3rd'}</span>
            </button>

            <span aria-hidden className="mx-1 h-5 w-px bg-white/15" />

            <button type="button" onClick={p.onPrev} className={DOCK_BTN} aria-label="Previous station" title="Previous station">
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </button>
            <button type="button" onClick={p.onOverview} className={DOCK_BTN} aria-label="Overview" title="Overview">
              <Compass aria-hidden className="h-4 w-4" />
              <span className="hidden text-xs sm:inline">Overview</span>
            </button>
            <button type="button" onClick={p.onNext} className={DOCK_BTN} aria-label="Next station" title="Next station">
              <ChevronRight aria-hidden className="h-4 w-4" />
            </button>

            <span aria-hidden className="mx-1 h-5 w-px bg-white/15" />

            <button
              type="button"
              onClick={p.onToggleMute}
              aria-pressed={p.muted}
              aria-label={p.muted ? 'Unmute sound' : 'Mute sound'}
              title={p.muted ? 'Unmute (M)' : 'Mute (M)'}
              className={DOCK_BTN}
            >
              {p.muted ? <VolumeX aria-hidden className="h-4 w-4" /> : <Volume2 aria-hidden className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(o => !o)}
              aria-expanded={helpOpen}
              aria-controls="hub-help"
              aria-label="Show controls"
              title="Controls"
              className={DOCK_BTN}
            >
              <Keyboard aria-hidden className="h-4 w-4" />
            </button>
          </nav>
        </div>
      </div>
    </>
  )
}
