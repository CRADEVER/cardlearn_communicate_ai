import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { getContextById } from '@/lib/contexts'
import type { SceneChange, SceneConfig } from '@/types/chat'

// Cần Node runtime vì lib/contexts.ts đọc file bằng fs
export const runtime = 'nodejs'

// ---------- Cấu hình ----------
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'
const MAX_HISTORY = 20
const MAX_MESSAGE_CHARS = 1000
const MAX_OUTPUT_TOKENS = 1024
const MAX_OUTPUT_TOKENS_SCENE = 1500 // chế độ có cảnh cần dư chỗ cho JSON
const LIMIT_PER_MINUTE = 10
const LIMIT_PER_DAY = 150
const IS_DEV = process.env.NODE_ENV !== 'production'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

type ClientMsg = { role: string; content: string }
type Content = { role: 'user' | 'model'; parts: { text: string }[] }
type SceneState = { time: string; background: string }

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

// ---------- Điều khiển cảnh ----------
function hasBackground(scene: SceneConfig, key: unknown): key is string {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(scene.backgrounds, key)
}

function buildSceneInstruction(scene: SceneConfig, current: SceneState): string {
  const list = Object.entries(scene.backgrounds)
    .map(([key, b]) => `- "${key}": ${b.description}`)
    .join('\n')

  return `SCENE CONTROL
You also control the visual scene behind your character. Respond with ONLY a JSON object (no markdown) in this shape:
{"reply": "<what your character says out loud>", "scene": {"time": "HH:MM", "background": "<key>", "caption": "<short caption>"}}

Rules:
- "reply": plain spoken text only, 1-3 short sentences. No markdown, no stage directions, no emojis.
- Include "scene" ONLY when the story clearly moves to a different time or a different place (for example the learner agrees to meet at 9 PM, or must wait until tonight). Otherwise leave "scene" out completely.
- "time": the new time in 24-hour "HH:MM" format. Leave it out if the time does not change.
- "background": a key from the list below. Leave it out if the place does not change. Never invent keys.
- "caption": a short title card of at most 8 words in English, for example "9:00 PM - Mai's birthday party".
- If the new place has no matching background, keep the current background and only change "time".

Available backgrounds:
${list}

Current scene: time ${current.time}, background "${current.background}".`
}

// Tách JSON do AI trả về, có cách cứu khi JSON bị cắt dở
function parseSceneReply(text: string): { reply: string; scene?: unknown } {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    const obj = JSON.parse(cleaned)
    if (obj && typeof obj.reply === 'string') return { reply: obj.reply, scene: obj.scene }
  } catch {
    // rơi xuống cách cứu bên dưới
  }
  const m = cleaned.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  if (m) {
    try {
      return { reply: JSON.parse(`"${m[1]}"`) }
    } catch {
      // bỏ qua
    }
  }
  return { reply: cleaned.startsWith('{') ? '' : cleaned }
}

// Chỉ nhận những gì hợp lệ: giờ đúng định dạng, nền có trong danh sách, và phải khác hiện tại
function validateSceneChange(
  raw: unknown,
  scene: SceneConfig,
  current: SceneState
): SceneChange | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const out: SceneChange = {}

  if (typeof r.time === 'string' && TIME_RE.test(r.time) && r.time !== current.time) {
    out.time = r.time
  }
  if (hasBackground(scene, r.background) && r.background !== current.background) {
    out.background = r.background
  }
  if (!out.time && !out.background) return undefined

  if (typeof r.caption === 'string' && r.caption.trim()) {
    out.caption = r.caption.trim().slice(0, 60)
  }
  return out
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

    const { message, contextId, conversationHistory, withScene, sceneState } = await req.json()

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

    // Chế độ cảnh: chỉ bật khi client yêu cầu VÀ tình huống có cấu hình scene
    const scene = context.scene
    let current: SceneState = { time: '', background: '' }
    let sceneInstruction = ''
    if (withScene === true && scene) {
      current = {
        time:
          typeof sceneState?.time === 'string' && TIME_RE.test(sceneState.time)
            ? sceneState.time
            : scene.defaultTime,
        background: hasBackground(scene, sceneState?.background)
          ? sceneState.background
          : scene.defaultBackground,
      }
      sceneInstruction = buildSceneInstruction(scene, current)
    }
    const sceneMode = sceneInstruction !== ''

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
        systemInstruction: sceneMode
          ? `${context.system_prompt}\n\n${sceneInstruction}`
          : context.system_prompt,
        temperature: 0.8,
        maxOutputTokens: sceneMode ? MAX_OUTPUT_TOKENS_SCENE : MAX_OUTPUT_TOKENS,
        ...(sceneMode && { responseMimeType: 'application/json' }),
      },
    })

    const rawText = result.text?.trim() ?? ''
    let reply = rawText
    let sceneChange: SceneChange | undefined

    if (sceneMode && scene) {
      const parsed = parseSceneReply(rawText)
      reply = parsed.reply.trim()
      sceneChange = validateSceneChange(parsed.scene, scene, current)
    }

    if (!reply) {
      console.warn('Empty response from Gemini', result.candidates?.[0]?.finishReason)
      return NextResponse.json(
        { error: 'empty_response', message: 'AI chưa trả lời được, bạn thử nói lại nhé.' },
        { status: 502 }
      )
    }

    return NextResponse.json({ response: reply, ...(sceneChange && { scene: sceneChange }) })
  } catch (error: any) {
    console.error('Error calling Gemini API:', error?.status, error?.message)

    if (error?.status === 429) {
      return NextResponse.json(
        { error: 'rate_limited', message: 'AI đang bận, thử lại sau vài giây nhé.' },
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