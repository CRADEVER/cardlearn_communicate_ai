import 'server-only'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'

const CHATS_DIR = join(process.cwd(), 'chats')
// Dev: đọc lại file mỗi lần để sửa config thấy ngay. Production: cache.
const USE_CACHE = process.env.NODE_ENV === 'production'

export type ServerContext = {
  id: string
  title: string
  description: string
  category: string
  difficulty: string
  icon: string
  first_message: string
  system_prompt: string // chỉ dùng ở server
  order: number
}

// Danh sách trường ĐƯỢC PHÉP gửi cho trình duyệt
export type PublicContext = Pick<
  ServerContext,
  'id' | 'title' | 'description' | 'category' | 'difficulty' | 'icon' | 'first_message'
>

export function toPublic(c: ServerContext): PublicContext {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    difficulty: c.difficulty,
    icon: c.icon,
    first_message: c.first_message,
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
          first_message: c.firstMessage ?? '',
          system_prompt: String(c.systemPrompt),
          order: typeof c.order === 'number' ? c.order : 999,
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

  // Không cache danh sách rỗng, để lần gọi sau còn cơ hội đọc lại
  if (USE_CACHE && unique.length > 0) cache = unique

  return unique
}

export async function getContextById(id: string) {
  const all = await loadContexts()
  return all.find((c) => c.id === id) ?? null
}