// Chạy Kokoro (TTS 82M tham số) trong Web Worker để không làm đơ giao diện / animation VRM.
import { KokoroTTS } from 'kokoro-js'

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX'

type InMsg =
  | { type: 'init' }
  | { type: 'generate'; id: number; text: string; voice: string; speed: number }
  | { type: 'cancel'; upTo: number }

// Không dùng lib "webworker" vì nó xung đột kiểu với "dom" khi tsc build cả project
const ctx = self as unknown as {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((e: MessageEvent<InMsg>) => void) | null
}

let tts: KokoroTTS | null = null
let cancelledUpTo = 0
let chain: Promise<void> = Promise.resolve()

// Tách câu để phát được ngay câu đầu trong lúc các câu sau còn đang sinh
function splitSentences(text: string): string[] {
  const raw = (text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  let carry = ''
  for (const s of raw) {
    const merged = carry ? `${carry} ${s}` : s
    if (merged.length < 10) carry = merged // câu quá ngắn thì gộp với câu sau
    else {
      out.push(merged)
      carry = ''
    }
  }
  if (carry) out.push(carry)
  return out
}

async function load(): Promise<'webgpu' | 'wasm'> {
  const files = new Map<string, { loaded: number; total: number }>()
  const progress_callback = (p: any) => {
    if (p?.status === 'progress' && p.file) {
      files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
      let l = 0
      let t = 0
      files.forEach((f) => {
        l += f.loaded
        t += f.total
      })
      if (t > 0) ctx.postMessage({ type: 'progress', value: Math.min(1, l / t) })
    }
  }

  // "Chạy thử" một câu ngắn ngay khi tải xong: lần đầu ONNX phải biên dịch/khởi tạo rất lâu,
  // làm sẵn ở đây thì câu trả lời đầu tiên của AI không phải chờ phần đó.
  const warmUp = async (model: KokoroTTS) => {
    await model.generate('Hello.', { voice: 'af_heart' as any, speed: 1 })
  }

  // 1) Ưu tiên card đồ họa (WebGPU): nhanh hơn CPU rất nhiều. Cần model fp32 (~320 MB, tải 1 lần rồi được cache).
  try {
    const gpu = (self as any).navigator?.gpu
    if (gpu && (await gpu.requestAdapter())) {
      const model = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'fp32',
        device: 'webgpu',
        progress_callback,
      })
      await warmUp(model)
      tts = model
      return 'webgpu'
    }
  } catch (e) {
    console.warn('WebGPU không dùng được, chuyển sang CPU:', e)
    files.clear()
  }

  // 2) Dự phòng: CPU (WASM), model q8 ~90 MB, chạy được trên mọi trình duyệt
  const model = await KokoroTTS.from_pretrained(MODEL_ID, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback,
  })
  await warmUp(model)
  tts = model
  return 'wasm'
}

async function generate(msg: Extract<InMsg, { type: 'generate' }>) {
  const { id, text, voice, speed } = msg
  try {
    if (!tts) throw new Error('Kokoro chưa sẵn sàng')
    for (const sentence of splitSentences(text)) {
      if (id <= cancelledUpTo) return
      const result = await tts.generate(sentence, { voice: voice as any, speed })
      if (id <= cancelledUpTo) return
      const audio = result.audio as Float32Array
      ctx.postMessage({ type: 'chunk', id, audio, sampleRate: result.sampling_rate }, [audio.buffer as ArrayBuffer])
    }
    ctx.postMessage({ type: 'done', id })
  } catch (e) {
    ctx.postMessage({ type: 'error', id, message: String((e as Error)?.message ?? e) })
  }
}

ctx.onmessage = (e) => {
  const msg = e.data
  if (msg.type === 'init') {
    load()
      .then((backend) => ctx.postMessage({ type: 'ready', backend }))
      .catch((err) => ctx.postMessage({ type: 'error', id: 0, message: String(err?.message ?? err) }))
  } else if (msg.type === 'generate') {
    chain = chain.then(() => generate(msg))
  } else if (msg.type === 'cancel') {
    cancelledUpTo = Math.max(cancelledUpTo, msg.upTo)
  }
}
