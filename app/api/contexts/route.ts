import { NextResponse } from 'next/server'
import { ChatContext } from '@/types/chat'
import fs from 'fs'
import path from 'path'

export async function GET() {
  const chatDir = path.join(process.cwd(), 'Chat')
  
  if (!fs.existsSync(chatDir)) {
    return NextResponse.json([])
  }

  const contextDirs = fs.readdirSync(chatDir, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name)

  const contexts: ChatContext[] = []

  for (const contextDir of contextDirs) {
    const contextPath = path.join(chatDir, contextDir)
    
    try {
      const metadataPath = path.join(contextPath, 'metadata.json')
      const promptPath = path.join(contextPath, 'prompt.txt')
      const modelPath = path.join(contextPath, 'model.json')

      if (!fs.existsSync(metadataPath) || !fs.existsSync(promptPath) || !fs.existsSync(modelPath)) {
        continue
      }

      const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'))
      const systemPrompt = fs.readFileSync(promptPath, 'utf-8')
      const modelConfig = JSON.parse(fs.readFileSync(modelPath, 'utf-8'))

      contexts.push({
        id: metadata.id,
        title: metadata.title,
        description: metadata.description,
        icon: metadata.icon,
        systemPrompt,
        modelConfig
      })
    } catch (error) {
      console.error(`Error loading context ${contextDir}:`, error)
    }
  }

  return NextResponse.json(contexts)
}
