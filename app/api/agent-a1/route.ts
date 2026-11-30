import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function getAgentA1Key(): string | undefined {
  return (
    process.env.GEMINI_API_KEY_A1 ||
    process.env.A1_GEMINI_API_KEY ||
    process.env.VITE_API_KEY_A1 ||
    process.env.GEMINI_API_KEY
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = getAgentA1Key();
    if (!apiKey) {
      console.error('[Agent A1] Missing API key. Set GEMINI_API_KEY_A1 (or VITE_API_KEY_A1) in environment.');
      return NextResponse.json(
        { error: 'a1_key_missing', message: 'Agent A1 API key is not configured.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { systemInstruction, scenario, contents, model } = body as {
      systemInstruction?: string;
      scenario?: {
        title?: string;
        userRole?: string;
        aiRole?: string;
        toneAndStyle?: string;
        context?: string;
        a1RolePrompt?: string;
      };
      contents?: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
      model?: string;
    };

    if (!Array.isArray(contents) || contents.length === 0) {
      return NextResponse.json({ error: 'invalid_contents' }, { status: 400 });
    }

    const effectiveInstruction =
      systemInstruction?.trim() ||
      [
        scenario?.title ? `Scene: "${scenario.title}"` : '',
        scenario?.aiRole ? `YOUR ASSIGNED ROLE (AI / Agent A1): ${scenario.aiRole}` : '',
        scenario?.userRole ? `THE USER'S ASSIGNED ROLE: ${scenario.userRole}` : '',
        scenario?.a1RolePrompt ? `Role Directive: ${scenario.a1RolePrompt}` : '',
        scenario?.toneAndStyle ? `Tone & Style: ${scenario.toneAndStyle}` : '',
        scenario?.context ? `Setting & Context: ${scenario.context}` : '',
        'CRITICAL ROLE-LOCK: Always speak strictly from your assigned role. Never flip into the user role, never act as a teacher/tutor, and keep replies to 1-3 natural sentences.',
      ]
        .filter(Boolean)
        .join('\n');

    const resolvedModel = process.env.GEMINI_MODEL || model || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: resolvedModel,
      contents: contents.slice(-10),
      config: {
        systemInstruction: effectiveInstruction,
        temperature: 0.7,
        maxOutputTokens: 220,
      },
    });

    const reply = response.text?.trim() ?? '';
    if (!reply) {
      console.error(`[Agent A1] Empty response from Gemini (model=${resolvedModel}).`);
      return NextResponse.json({ error: 'empty_response' }, { status: 502 });
    }

    return NextResponse.json({ reply });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    console.error(`[Agent A1] Gemini request failed: status=${err?.status ?? 'unknown'} message=${err?.message ?? String(error)}`);
    if (err?.status === 429) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    return NextResponse.json(
      { error: 'a1_request_failed', details: err?.message ?? 'Unknown error' },
      { status: 500 }
    );
  }
}
