'use client';

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { resolveSwipeNavigation } from '@/src/utils/swipeHelpers';

interface UseHorizontalSwipeOptions {
  onNext: () => void;
  onPrev: () => void;
  thresholdPx?: number;
}

export function useHorizontalSwipe({
  onNext,
  onPrev,
  thresholdPx = 48,
}: UseHorizontalSwipeOptions) {
  const startRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [dragOffsetX, setDragOffsetX] = useState(0);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    // Không chặn nếu người dùng bấm trực tiếp vào nút con bên trong
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a, input, select, textarea')) {
      return;
    }
    startRef.current = { x: e.clientX, y: e.clientY, active: true };
    setDragOffsetX(0);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (!startRef.current.active) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
      setDragOffsetX(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const finishSwipe = (e: ReactPointerEvent<HTMLElement>) => {
    if (!startRef.current.active) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    startRef.current.active = false;
    setDragOffsetX(0);

    const direction = resolveSwipeNavigation(dx, dy, thresholdPx);
    if (direction === 'next') onNext();
    else if (direction === 'prev') onPrev();
  };

  const cancelSwipe = () => {
    startRef.current.active = false;
    setDragOffsetX(0);
  };

  return {
    dragOffsetX,
    swipeHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishSwipe,
      onPointerCancel: cancelSwipe,
    },
  };
}
