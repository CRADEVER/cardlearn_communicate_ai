import { VIEW_DISTANCE } from './layout'

export const HUB_RADIUS = Math.max(16, VIEW_DISTANCE + 8)

// Các bảng đứng trên một cung tròn 200° quay mặt vào tâm. Người chơi bắt đầu ở gốc,
// nhìn về phía -z, nên 2 bảng giữa nằm ngay trước mặt, 2 bảng còn lại ở hai bên.
// Thứ tự từ trái sang phải = thứ tự trong STATIONS.
const STEP = (66 * Math.PI) / 180

export function stationSlot(i, n) {
  const a = Math.PI - (i - (n - 1) / 2) * STEP
  return {
    position: [Math.sin(a) * HUB_RADIUS, 0, Math.cos(a) * HUB_RADIUS],
    // +z cục bộ của bảng hướng về tâm; Controls đặt camera tại position + (sin, cos)(rotationY) * dist
    rotationY: a + Math.PI,
  }
}
