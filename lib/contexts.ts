import { readdir, readFile } from 'fs/promises'
import { join } from 'path'

const CHATS_DIR = join(process.cwd(), 'chats')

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

let cache: ServerContext[] | null = null

export async function loadContexts(): Promise<ServerContext[]> {
  if (cache) return cache

  const entries = await readdir(CHATS_DIR, { withFileTypes: true })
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

  cache = results
    .filter((c): c is ServerContext => c !== null)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))

  return cache
}

export async function getContextById(id: string) {
  const all = await loadContexts()
  return all.find((c) => c.id === id) ?? null
}