export type SwipeDirection = 'next' | 'prev' | null;

/**
 * Xác định hướng lướt ngang trên màn hình cảm ứng hoặc chuột kéo.
 * Chỉ kích hoạt chuyển thẻ khi độ lệch ngang vượt ngưỡng và lớn hơn độ lệch dọc
 * để không cản trở thao tác cuộn dọc trên điện thoại.
 */
export function resolveSwipeNavigation(
  deltaX: number,
  deltaY: number,
  thresholdPx = 48
): SwipeDirection {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < thresholdPx) return null;
  if (absX <= absY * 1.15) return null;
  return deltaX < 0 ? 'next' : 'prev';
}

/**
 * Giới hạn chỉ số trang an toàn trong khoảng [1, totalPages].
 */
export function clampPageNumber(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(safeTotal, Math.floor(page));
}
