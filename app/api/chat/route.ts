import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Server error: GEMINI_API_KEY is missing in environment variables' },
        { status: 500 }
      )
    }

    const { message, systemPrompt, conversationHistory } = await req.json()
    
    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      )
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    // Sử dụng model chuẩn, không dùng systemInstruction ở đây để tránh xung đột phiên bản
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

    // Xây dựng lịch sử chat an toàn và đưa systemPrompt vào như ngữ cảnh đầu tiên
    const history: Array<{ role: string; parts: Array<{ text: string }> }> = []
    
    if (systemPrompt) {
      history.push({
        role: 'user',
        parts: [{ text: `[System Context/Role]: ${systemPrompt}` }]
      })
      history.push({
        role: 'model',
        parts: [{ text: 'Understood. I am ready to act in this role.' }]
      })
    }

    if (Array.isArray(conversationHistory)) {
      conversationHistory.forEach((m: { role: string; content: string }) => {
        history.push({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }]
        })
      })
    }

    const chat = model.startChat({ history })
    const result = await chat.sendMessage(message)
    const responseText = result.response.text()

    return NextResponse.json({ response: responseText })
  } catch (error: any) {
    console.error('Error calling Gemini API:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process request', 
        details: error?.message || String(error) 
      },
      { status: 500 }
    )
  }
}