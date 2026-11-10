import 'server-only'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import type { AvatarConfig, SceneConfig, VoiceConfig } from '@/types/chat'

const CHATS_DIR = join(process.cwd(), 'chats')
// Dev: đọc lại file mỗi lần để sửa config thấy ngay. Production: cache.
const USE_CACHE = process.env.NODE_ENV === 'production'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

// Phần được phép gửi cho trình duyệt
export type PublicContext = {
  id: string
  title: string
  description: string
  category: string
  difficulty: string
  icon: string
  voice?: VoiceConfig
  avatar?: AvatarConfig
  scene?: SceneConfig
}

export type ServerContext = PublicContext & {
  system_prompt: string // chỉ dùng ở server
  order: number
}

export function toPublic(c: ServerContext): PublicContext {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    difficulty: c.difficulty,
    icon: c.icon,
    voice: c.voice,
    avatar: c.avatar,
    scene: c.scene,
  }
}

function parseVoice(raw: any): VoiceConfig | undefined {
  if (!raw || (raw.gender !== 'female' && raw.gender !== 'male')) return undefined
  return {
    gender: raw.gender,
    pitch: typeof raw.pitch === 'number' ? raw.pitch : undefined,
    rate: typeof raw.rate === 'number' ? raw.rate : undefined,
    preferred: Array.isArray(raw.preferred)
      ? raw.preferred.filter((x: unknown): x is string => typeof x === 'string')
      : undefined,
  }
}

function parseAvatar(raw: any): AvatarConfig | undefined {
  if (!raw || typeof raw.model !== 'string' || !raw.model.startsWith('/')) return undefined
  return {
    model: raw.model,
    cameraY: typeof raw.cameraY === 'number' ? raw.cameraY : undefined,
    cameraDistance: typeof raw.cameraDistance === 'number' ? raw.cameraDistance : undefined,
  }
}

function parseScene(raw: any): SceneConfig | undefined {
  if (!raw || typeof raw.backgrounds !== 'object' || raw.backgrounds === null) return undefined

  const backgrounds: SceneConfig['backgrounds'] = {}
  for (const [key, value] of Object.entries<any>(raw.backgrounds)) {
    if (value && typeof value.image === 'string' && value.image.startsWith('/')) {
      backgrounds[key] = {
        image: value.image,
        description: typeof value.description === 'string' ? value.description : key,
      }
    }
  }

  const keys = Object.keys(backgrounds)
  if (keys.length === 0) return undefined

  return {
    defaultBackground: keys.includes(raw.defaultBackground) ? raw.defaultBackground : keys[0],
    defaultTime:
      typeof raw.defaultTime === 'string' && TIME_RE.test(raw.defaultTime) ? raw.defaultTime : '12:00',
    backgrounds,
  }
}

let cache: ServerContext[] | null = null

export async function loadContexts(): Promise<ServerContext[]> {
  if (USE_CACHE && cache) return cache

  let entries
  try {
    entries = await readdir(CHATS_DIR, { withFileTypes: true })
  } catch (error) {
    throw new Error(
      `Không đọc được thư mục "chats/". Nếu lỗi chỉ xảy ra trên Vercel, ` +
        `hãy kiểm tra outputFileTracingIncludes trong next.config.js. (${(error as Error).message})`
    )
  }

  const folders = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.'))

  const results = await Promise.all(
    folders.map(async (folder): Promise<ServerContext | null> => {
      try {
        const raw = await readFile(join(CHATS_DIR, folder.name, 'config.json'), 'utf-8')
        const c = JSON.parse(raw)

        if (!c.id || !c.title || !c.systemPrompt) {
          console.warn(`Skip "${folder.name}": thiếu id, title hoặc systemPrompt`)
          return null
        }

        return {
          id: String(c.id),
          title: String(c.title),
          description: c.description ?? '',
          category: c.category ?? 'General',
          difficulty: c.difficulty ?? '',
          icon: c.icon ?? '💬',
          voice: parseVoice(c.voice),
          system_prompt: String(c.systemPrompt),
          order: typeof c.order === 'number' ? c.order : 999,
          avatar: parseAvatar(c.avatar),
          scene: parseScene(c.scene),
        }
      } catch (error) {
        console.error(`Error reading config for ${folder.name}:`, error)
        return null
      }
    })
  )

  const sorted = results
    .filter((c): c is ServerContext => c !== null)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))

  // Bỏ id trùng (giữ cái xếp trước) và cảnh báo
  const seen = new Set<string>()
  const unique = sorted.filter((c) => {
    if (seen.has(c.id)) {
      console.warn(`Trùng id "${c.id}", bỏ qua bản sau`)
      return false
    }
    seen.add(c.id)
    return true
  })

  if (USE_CACHE && unique.length > 0) cache = unique

  return unique
}

export async function getContextById(id: string) {
  const all = await loadContexts()
  return all.find((c) => c.id === id) ?? null
}