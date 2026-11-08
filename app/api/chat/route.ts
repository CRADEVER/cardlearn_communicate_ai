import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { getContextById } from '@/lib/contexts'

// Cần Node runtime vì lib/contexts.ts đọc file bằng fs
export const runtime = 'nodejs'

// ---------- Cấu hình ----------
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'
const MAX_HISTORY = 20          // số tin gần nhất gửi lên AI
const MAX_MESSAGE_CHARS = 1000  // độ dài tối đa 1 tin nhắn
const MAX_OUTPUT_TOKENS = 1024  // dư một chút, phòng model "suy nghĩ" tốn token
const LIMIT_PER_MINUTE = 10     // số request / phút / IP
const LIMIT_PER_DAY = 150       // số request / ngày / IP
const IS_DEV = process.env.NODE_ENV !== 'production'

type ClientMsg = { role: string; content: string }
type Content = { role: 'user' | 'model'; parts: { text: string }[] }

// ---------- Giới hạn theo IP (lưu trong bộ nhớ) ----------
// Lưu ý: trên Vercel mỗi instance có bộ nhớ riêng và bị xóa khi cold start,
// nên đây chỉ là lớp chặn cơ bản. Muốn chặt chẽ hơn hãy dùng Upstash Redis.
type Bucket = { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number }
const buckets = new Map<string, Bucket>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const b = buckets.get(ip) ?? { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 }

  if (now - b.minuteStart > 60_000) { b.minuteStart = now; b.minuteCount = 0 }
  if (now - b.dayStart > 86_400_000) { b.dayStart = now; b.dayCount = 0 }

  b.minuteCount++
  b.dayCount++
  buckets.set(ip, b)

  if (buckets.size > 5000) buckets.clear()

  return b.minuteCount <= LIMIT_PER_MINUTE && b.dayCount <= LIMIT_PER_DAY
}

function getIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
}

// ---------- Route ----------
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      console.error('GEMINI_API_KEY is missing')
      return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 })
    }

    if (!checkRateLimit(getIp(req))) {
      return NextResponse.json(
        { error: 'rate_limited', message: 'Bạn gửi hơi nhanh rồi, đợi một chút nhé.' },
        { status: 429 }
      )
    }

    const { message, contextId, conversationHistory } = await req.json()

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json(
        { error: 'message_too_long', message: `Tin nhắn tối đa ${MAX_MESSAGE_CHARS} ký tự.` },
        { status: 400 }
      )
    }

    // Prompt do server tự tra, client không được gửi prompt tùy ý
    const context = typeof contextId === 'string' ? await getContextById(contextId) : null
    if (!context) {
      return NextResponse.json({ error: 'invalid_context' }, { status: 400 })
    }

    // Chuyển lịch sử về định dạng Gemini
    const history: Content[] = (Array.isArray(conversationHistory) ? conversationHistory : [])
      .filter((m: ClientMsg) => typeof m?.content === 'string' && m.content.trim())
      .slice(-MAX_HISTORY)
      .map((m: ClientMsg): Content => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content.slice(0, MAX_MESSAGE_CHARS) }],
      }))

    // Hội thoại phải bắt đầu bằng 'user'
    if (history.length > 0 && history[0].role === 'model') {
      history.unshift({ role: 'user', parts: [{ text: '(Start the conversation)' }] })
    }

    const contents: Content[] = [
      ...history,
      { role: 'user', parts: [{ text: message }] },
    ]

    const ai = new GoogleGenAI({ apiKey })
    const result = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: context.system_prompt,
        temperature: 0.8,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
    })