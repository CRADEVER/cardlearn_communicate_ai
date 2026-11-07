import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export async function POST(req: NextRequest) {
  try {
    const { messages, systemPrompt } = await req.json()
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

    let prompt = `System: ${systemPrompt}\n\n`
    if (Array.isArray(messages)) {
      messages.forEach((m: { role: string; content: string }) => {
        prompt += `${m.role}: ${m.content}\n`
      })
    }

    const result = await model.generateContent(prompt)
    const responseText = result.response.text()

    return NextResponse.json({ text: responseText })
  } catch (error) {
    console.error('Error calling Gemini API:', error)
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    )
  }
}