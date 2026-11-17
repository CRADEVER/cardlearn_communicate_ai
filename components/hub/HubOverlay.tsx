'use client'

import { ChevronLeft, ChevronRight, Compass, Video, X } from 'lucide-react'
import type { RefObject } from 'react'
import type { Station } from '@/lib/stations'

interface Props {
  station: Station | null
  index: number
  total: number
  view: 'first' | 'third'
  hudRef: RefObject<HTMLDivElement>
  dockRef: RefObject<HTMLDivElement>
  onEnter: () => void
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onOverview: () => void
  onToggleView: () => void
}

export default function HubOverlay(p: Props) {
  const s = p.station
  return (
    <>
      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="rounded border border-navy-950 bg-navy-900/90 px-3 py-2 text-white">
          <p className="text-sm font-semibold leading-tight">CradLearn Campus</p>
          <p className="text-xs text-navy-200">Choose a speaking station</p>
        </div>
        <p className="hidden rounded border border-slate-300 bg-white/90 px-3 py-1.5 text-xs text-slate-600 lg:block">
          Drag to look · WASD to walk · V to switch view · Enter to open a station
        </p>
      </div>

      {s && (
        <div
          ref={p.hudRef}
          className="panel absolute bottom-28 left-3 z-20 w-[calc(100vw-1.5rem)] max-w-xs p-4 md:bottom-4 md:left-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="chip">
                {s.code} · {p.index + 1}/{p.total}
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-bold leading-tight text-navy-900">{s.title}</h2>
              <p className="text-xs text-slate-500">{s.tagline}</p>
            </div>
            <button type="button" onClick={p.onClose} aria-label="Close" className="btn px-1.5 py-1.5">
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{s.blurb}</p>
          <button type="button" onClick={p.onEnter} className="btn btn-primary mt-3 w-full">
            Enter station
          </button>
        </div>
      )}

      <div ref={p.dockRef} className="pb-safe absolute bottom-4 right-3 z-20 flex flex-col items-end gap-2 sm:right-4">
        <button
          type="button"
          onClick={p.onToggleView}
          title="Switch between 1st and 3rd person (V)"
          aria-label={`Camera view: ${p.view} person. Press to switch`}
          className="btn"
        >
          <Video aria-hidden className="h-4 w-4" />
          <span className="hidden sm:inline">View:</span> {p.view === 'first' ? '1st' : '3rd'}
        </button>
        <nav aria-label="Station navigation" className="flex items-center gap-2">
          <button type="button" onClick={p.onPrev} className="btn px-2.5" aria-label="Previous station">
            <ChevronLeft aria-hidden className="h-4 w-4" />
          </button>
          <button type="button" onClick={p.onOverview} className="btn">
            <Compass aria-hidden className="h-4 w-4" /> Overview
          </button>
          <button type="button" onClick={p.onNext} className="btn px-2.5" aria-label="Next station">
            <ChevronRight aria-hidden className="h-4 w-4" />
          </button>
        </nav>
      </div>
    </>
  )
}
