import { NextResponse } from 'next/server'
import { ChatContext } from '@/types/chat'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'

export async function GET() {
  try {
    const chatsDir = join(process.cwd(), 'chats')
    const folders = await readdir(chatsDir)

    const contexts: ChatContext[] = []
    
    for (const folder of folders) {
      try {
        const configPath = join(chatsDir, folder, 'config.json')
        const configContent = await readFile(configPath, 'utf-8')
        const config = JSON.parse(configContent)
        
        contexts.push({
          id: config.id,
          title: config.title,
          description: config.description,
          category: config.category,
          difficulty: config.difficulty,
          system_prompt: config.systemPrompt,
          icon: config.icon
        })
      } catch (error) {
        console.error(`Error reading config for ${folder}:`, error)
      }
    }

    return NextResponse.json(contexts)
  } catch (error) {
    console.error('Error fetching contexts:', error)
    return NextResponse.json({ error: 'Failed to fetch contexts' }, { status: 500 })
  }
}
