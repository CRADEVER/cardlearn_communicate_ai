import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function getAgentA1Key(): string | undefined {
  return (
    process.env.GEMINI_API_KEY_A1 ||
    process.env.A1_GEMINI_API_KEY ||
    process.env.VITE_API_KEY_A1
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = getAgentA1Key();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'a1_key_missing', message: 'Agent A1 API key is not configured.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { systemInstruction, contents, model } = body as {
      systemInstruction?: string;
      contents?: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
      model?: string;
    };

    if (!Array.isArray(contents) || contents.length === 0) {
      return NextResponse.json({ error: 'invalid_contents' }, { status: 400 });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: model || process.env.GEMINI_MODEL || DEFAULT_MODEL,
      contents: contents.slice(-5),
      config: {
        systemInstruction: systemInstruction ?? '',
        temperature: 0.7,
        maxOutputTokens: 220,
      },
    });

    const reply = response.text?.trim() ?? '';
    if (!reply) {
      return NextResponse.json({ error: 'empty_response' }, { status: 502 });
    }

    return NextResponse.json({ reply });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 429) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    return NextResponse.json(
      { error: 'a1_request_failed', details: err?.message ?? 'Unknown error' },
      { status: 500 }
    );
  }
}
