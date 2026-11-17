import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { getContextById } from '@/lib/contexts'
import {
  buildSystemInstruction,
  buildTurn,
  countWords,
  parseModelReply,
  validateEvaluation,
  type InputMode,
} from '@/lib/examiner'

// Cần Node runtime vì lib/contexts.ts đọc file bằng fs
export const runtime = 'nodejs'

// ---------- Cấu hình ----------
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'
const MAX_HISTORY = 20
const MAX_MESSAGE_CHARS = 3000 // Part 2 nói 1-2 phút, dài hơn câu chat thường
const MAX_OUTPUT_TOKENS = 2048 // chừa chỗ cho JSON chấm điểm
const LIMIT_PER_MINUTE = 10
const LIMIT_PER_DAY = 150
const IS_DEV = process.env.NODE_ENV !== 'production'

type ClientMsg = { role: string; content: string }
type Content = { role: 'user' | 'model'; parts: { text: string }[] }

// ---------- Giới hạn theo IP (lưu trong bộ nhớ) ----------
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

const finiteOrNull = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null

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
        { error: 'rate_limited', message: 'Too many requests. Please wait a moment.' },
        { status: 429 }
      )
    }

    const body = await req.json()
    const { message, contextId, conversationHistory } = body
    const begin = body.begin === true
    const inputMode: InputMode = body.inputMode === 'text' ? 'text' : 'speech'
    const asrConfidence = finiteOrNull(body.asrConfidence, 0, 1)
    const durationSec = finiteOrNull(body.durationSec, 0, 600)

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json(
        { error: 'message_too_long', message: `Answers are limited to ${MAX_MESSAGE_CHARS} characters.` },
        { status: 400 }
      )
    }

    // Prompt do server tự tra, client không được gửi prompt tùy ý
    const context = typeof contextId === 'string' ? await getContextById(contextId) : null
    if (!context) {
      return NextResponse.json({ error: 'invalid_context' }, { status: 400 })
    }

    const history: Content[] = (Array.isArray(conversationHistory) ? conversationHistory : [])
      .filter((m: ClientMsg) => typeof m?.content === 'string' && m.content.trim())
      .slice(-MAX_HISTORY)
      .map((m: ClientMsg): Content => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content.slice(0, MAX_MESSAGE_CHARS) }],
      }))

    // Hội thoại phải bắt đầu bằng 'user' (giám khảo là người mở đầu nên lượt đầu là 'model')
    if (history.length > 0 && history[0].role === 'model') {
      history.unshift({ role: 'user', parts: [{ text: '[BEGIN TEST]' }] })
    }

    const turn = buildTurn({ begin, message, inputMode, asrConfidence, durationSec })
    const contents: Content[] = [...history, { role: 'user', parts: [{ text: turn }] }]

    const ai = new GoogleGenAI({ apiKey })
    const result = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(context.system_prompt),
        temperature: 0.4, // thấp để điểm số ổn định giữa các lần chấm
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        responseMimeType: 'application/json',
      },
    })

    const parsed = parseModelReply(result.text?.trim() ?? '')
    const reply = parsed.reply.trim()
    const evaluation = begin
      ? undefined
      : validateEvaluation(parsed.evaluation, { inputMode, wordCount: countWords(message) })

    if (!reply) {
      console.warn('Empty response from Gemini', result.candidates?.[0]?.finishReason)
      return NextResponse.json(
        { error: 'empty_response', message: 'The examiner did not respond. Please try again.' },
        { status: 502 }
      )
    }

    return NextResponse.json({ response: reply, ...(evaluation && { evaluation }) })
  } catch (error: any) {
    console.error('Error calling Gemini API:', error?.status, error?.message)

    if (error?.status === 429) {
      return NextResponse.json(
        { error: 'rate_limited', message: 'The AI service is busy. Try again in a few seconds.' },
        { status: 429 }
      )
    }

    return NextResponse.json(
      {
        error: 'Failed to process request',
        ...(IS_DEV && { details: error?.message || String(error) }),
      },
      { status: 500 }
    )
  }
}
