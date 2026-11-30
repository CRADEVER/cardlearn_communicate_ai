import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function getAgentA3Key(): string | undefined {
  return (
    process.env.GEMINI_API_KEY_A3 ||
    process.env.A3_GEMINI_API_KEY ||
    process.env.VITE_API_KEY_A3 ||
    process.env.GEMINI_API_KEY
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = getAgentA3Key();
    if (!apiKey) {
      console.error('[Agent A3] Missing API key. Set GEMINI_API_KEY_A3 (or VITE_API_KEY_A3) in environment.');
      return NextResponse.json(
        { error: 'a3_key_missing', message: 'Agent A3 API key is not configured.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { systemInstruction, promptPayload, model } = body as {
      systemInstruction?: string;
      promptPayload?: string;
      model?: string;
    };

    if (!promptPayload || typeof promptPayload !== 'string') {
      return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
    }

    const resolvedModel = process.env.GEMINI_MODEL || model || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: resolvedModel,
      contents: [{ role: 'user', parts: [{ text: promptPayload }] }],
      config: {
        systemInstruction: systemInstruction ?? '',
        temperature: 0.3,
        maxOutputTokens: 300,
        responseMimeType: 'application/json',
      },
    });

    const text = response.text?.trim() ?? '';
    if (!text) {
      console.error(`[Agent A3] Empty response from Gemini (model=${resolvedModel}).`);
      return NextResponse.json({ error: 'empty_response' }, { status: 502 });
    }

    return NextResponse.json({ text });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    console.error(`[Agent A3] Gemini request failed: status=${err?.status ?? 'unknown'} message=${err?.message ?? String(error)}`);
    if (err?.status === 429) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    return NextResponse.json(
      { error: 'a3_request_failed', details: err?.message ?? 'Unknown error' },
      { status: 500 }
    );
  }
}
