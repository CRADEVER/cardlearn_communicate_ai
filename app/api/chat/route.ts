import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export async function POST(req: NextRequest) {
  try {
    const { message, systemPrompt, conversationHistory } = await req.json()
    
    if (!message || !systemPrompt) {
      return NextResponse.json(
        { error: 'Message and system prompt are required' },
        { status: 400 }
      )
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

    let prompt = `System: ${systemPrompt}\n\n`
    
    if (Array.isArray(conversationHistory)) {
      conversationHistory.forEach((m: { role: string; content: string }) => {
        prompt += `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}\n\n`
      })
    }
    
    prompt += `User: ${message}\n\nAssistant:`

    const result = await model.generateContent(prompt)
    const responseText = result.response.text()

    return NextResponse.json({ response: responseText })
  } catch (error) {
    console.error('Error calling Gemini API:', error)
    console.error('Error details:', error instanceof Error ? error.message : String(error))
    return NextResponse.json(
      { error: 'Failed to process request', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}