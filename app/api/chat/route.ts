import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

const apiKey = process.env.GEMINI_API_KEY || ''
const genAI = new GoogleGenerativeAI(apiKey)

export async function POST(req: NextRequest) {
  try {
    const { message, systemPrompt, conversationHistory } = await req.json()
    
    if (!message || !systemPrompt) {
      return NextResponse.json(
        { error: 'Message and system prompt are required' },
        { status: 400 }
      )
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Server error: GEMINI_API_KEY is missing in environment variables' },
        { status: 500 }
      )
    }

    // 1. Sử dụng model chuẩn và truyền systemInstruction vào đây
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      systemInstruction: systemPrompt // Đã tích hợp system prompt chính xác
    })

    // Build conversation history for Gemini
    const history: Array<{ role: string; parts: Array<{ text: string }> }> = []
    if (Array.isArray(conversationHistory)) {
      conversationHistory.forEach((m: { role: string; content: string }) => {
        history.push({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }]
        })
      })
    }

    // Generate content with history
    const chat = model.startChat({ history })
    const result = await chat.sendMessage(message)
    const responseText = result.response.text()

    return NextResponse.json({ response: responseText })
  } catch (error) {
    console.error('Error calling Gemini API:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process request', 
        details: error instanceof Error ? error.message : String(error) 
      },
      { status: 500 }
    )
  }
}