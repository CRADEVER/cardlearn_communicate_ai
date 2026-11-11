// crypto.randomUUID() không có trên Safari cũ (trước 15.4) và khi mở bằng http:// qua mạng LAN
export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}