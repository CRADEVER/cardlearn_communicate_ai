'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'
import HubOverlay from '@/components/hub/HubOverlay'
import LabShell from '@/components/lab/LabShell'
import { STATIONS, type Station } from '@/lib/stations'
import { useAvatar } from '@/hooks/useAvatar'
import { useFootsteps } from '@/hooks/useFootsteps'

// three.js không bao giờ chạy trên server và được tách khỏi bundle của Lab
const HubCanvas = dynamic(() => import('@/components/hub/HubCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-navy-950 text-sm text-slate-300">Loading campus…</div>
  ),
})

// hub -> entering (mờ dần sang Lab) -> lab -> leaving (mờ ngược lại) -> hub
type Mode = 'hub' | 'entering' | 'lab' | 'leaving'
type Focus = null | { kind: 'station'; index: number } | { kind: 'overview' }
const FADE_MS = 450

export default function Home() {
  const [mode, setMode] = useState<Mode>('hub')
  const [labOpaque, setLabOpaque] = useState(false)
  const [focus, setFocus] = useState<Focus>(null)
  const [station, setStation] = useState<Station | null>(null)
  const [view, setView] = useState<'first' | 'third'>('first')
  const [nearIndex, setNearIndex] = useState<number | null>(null)

  const { avatar } = useAvatar()
  // Âm thanh chỉ hoạt động ở hub: khi Lab mở, AudioContext bị tạm dừng nên không lẫn vào micro
  const { onStep, muted, toggleMute, playChime } = useFootsteps({ enabled: mode === 'hub' })
  const playerRef = useRef({ x: 0, z: 0, facing: 0, speed: 0, phase: 0, visible: false, tp: 0 })
  const hudRef = useRef<HTMLDivElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => () => clearTimeout(timer.current), [])

  const enter = useCallback((s: Station) => {
    clearTimeout(timer.current)
    setStation(s)
    setMode('entering')
    timer.current = setTimeout(() => setMode('lab'), FADE_MS)
  }, [])

  const leave = useCallback(() => {
    clearTimeout(timer.current)
    setMode('leaving')
    timer.current = setTimeout(() => setMode('hub'), FADE_MS)
  }, [])

  // Lab hiện dần ở khung hình sau khi mount, mờ đi khi rời
  useEffect(() => {
    if (mode === 'entering') {
      const id = requestAnimationFrame(() => setLabOpaque(true))
      return () => cancelAnimationFrame(id)
    }
    if (mode === 'leaving') setLabOpaque(false)
  }, [mode])

  const focusedIndex = focus?.kind === 'station' ? focus.index : null

  // Gần một trạm: đổi state (hiếm, có độ trễ chống chớp) và phát tiếng chuông nhẹ
  const onNearChange = useCallback(
    (i: number | null) => {
      setNearIndex(i)
      if (i !== null) playChime()
    },
    [playChime]
  )

  // Bấm lần đầu: bay tới bảng. Bấm lại bảng đang được chọn: vào trạm
  const onBoardClick = useCallback(
    (i: number) => (focusedIndex === i ? enter(STATIONS[i]) : setFocus({ kind: 'station', index: i })),
    [focusedIndex, enter]
  )

  const step = (dir: 1 | -1) => {
    const n = STATIONS.length
    const cur = focusedIndex ?? (dir === 1 ? -1 : 0)
    setFocus({ kind: 'station', index: (cur + dir + n) % n })
  }

  // Chiều cao (px) phần UI phía dưới mà camera phải chừa ra khi căn khung bảng
  const getReservedBottom = useCallback(() => {
    const H = window.innerHeight
    let top = H
    for (const ref of [hudRef, dockRef]) {
      const el = ref.current
      if (el) top = Math.min(top, el.getBoundingClientRect().top)
    }
    return H - top
  }, [])

  const enterIndex = focusedIndex ?? nearIndex

  // Phím tắt chỉ có hiệu lực ở hub (gỡ bỏ khi Lab mở nên gõ chữ không bao giờ kích hoạt chúng)
  useEffect(() => {
    if (mode !== 'hub') return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target
      if (el instanceof HTMLElement && el.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const onControl = el instanceof HTMLElement && !!el.closest('button, a')

      if (e.code === 'KeyV') setView((v) => (v === 'first' ? 'third' : 'first'))
      else if (e.code === 'KeyM') toggleMute()
      else if (e.code === 'KeyE' && enterIndex !== null) enter(STATIONS[enterIndex])
      // Enter trên một nút đã có hành vi bấm riêng, đừng kích hoạt hai lần
      else if (e.code === 'Enter' && !onControl && enterIndex !== null) enter(STATIONS[enterIndex])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, enterIndex, enter, toggleMute])

  return (
    <div className="relative h-full w-full overflow-hidden bg-navy-950">
      {/* HUB: luôn được mount, vòng lặp render tạm dừng khi Lab mở */}
      <div
        className={`absolute inset-0 transition-[opacity,transform] duration-[450ms] ease-out ${
          mode === 'hub' ? '' : 'pointer-events-none'
        }`}
        style={{
          opacity: labOpaque ? 0 : 1,
          transform: labOpaque ? 'scale(1.05)' : 'none',
          visibility: mode === 'lab' ? 'hidden' : 'visible',
        }}
      >
        <HubCanvas
          active={mode !== 'lab'}
          enabled={mode === 'hub'}
          stations={STATIONS}
          focus={focus}
          onBoardClick={onBoardClick}
          view={view}
          avatar={avatar}
          playerRef={playerRef}
          onStep={onStep}
          getReservedBottom={getReservedBottom}
          nearIndex={nearIndex}
          onNearChange={onNearChange}
        />
        <HubOverlay
          station={focusedIndex !== null ? STATIONS[focusedIndex] : null}
          near={nearIndex !== null ? STATIONS[nearIndex] : null}
          index={focusedIndex ?? 0}
          total={STATIONS.length}
          view={view}
          muted={muted}
          hudRef={hudRef}
          dockRef={dockRef}
          onEnter={() => focusedIndex !== null && enter(STATIONS[focusedIndex])}
          onEnterNear={() => nearIndex !== null && enter(STATIONS[nearIndex])}
          onClose={() => setFocus(null)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onOverview={() => setFocus({ kind: 'overview' })}
          onToggleView={() => setView((v) => (v === 'first' ? 'third' : 'first'))}
          onToggleMute={toggleMute}
        />
      </div>

      {/* LAB: chỉ mount khi đang hiển thị, nên micro, nhận giọng và giọng đọc dừng khi bạn rời đi */}
      {mode !== 'hub' && station && (
        <div
          className="absolute inset-0 z-40 transition-opacity duration-[450ms]"
          style={{ opacity: labOpaque ? 1 : 0 }}
        >
          <LabShell key={station.id} station={station} onBackToHub={leave} />
        </div>
      )}
    </div>
  )
}
