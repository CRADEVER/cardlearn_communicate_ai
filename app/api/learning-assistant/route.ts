import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function getLearningAssistantKey(): string | undefined {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_A3 ||
    process.env.A3_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_A1 ||
    process.env.A1_GEMINI_API_KEY
  );
}

interface DictionaryBody {
  action: 'dictionary';
  word: string;
  contextSentence?: string;
}

interface WritingReviewBody {
  action: 'writing_review';
  text: string;
  targetCefr?: string;
}

interface GenerateDrillsBody {
  action: 'generate_drills';
  topic: string;
  level?: string;
}

type RequestBody = DictionaryBody | WritingReviewBody | GenerateDrillsBody;

function extractJsonObject(raw: string): unknown | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = getLearningAssistantKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          fallback: true,
          error: 'gemini_key_missing',
          message: 'No Gemini API key configured; using local offline engine.',
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as RequestBody;
    const resolvedModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
    const ai = new GoogleGenAI({ apiKey });

    if (body.action === 'dictionary') {
      const word = (body.word ?? '').trim().slice(0, 80);
      if (!word) {
        return NextResponse.json({ error: 'invalid_word' }, { status: 400 });
      }
      const prompt = [
        `Word/phrase: "${word}"`,
        body.contextSentence ? `Context sentence: "${body.contextSentence}"` : '',
        'Return ONLY compact valid JSON matching this schema:',
        '{"word":"...","ipa":"/../","pos":"noun|verb|adj|...","level":"A2|B1|B2|C1","meaningVi":"concise Vietnamese meaning","exampleEn":"natural sentence","exampleVi":"Vietnamese translation","collocations":["collocation 1","collocation 2"],"vnTrapNote":"1 short Vietnamese learner tip on pronunciation or grammar"}',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction:
            'You are a bilingual English-Vietnamese lexicographer. Respond with strict JSON only, no markdown fences.',
          temperature: 0.25,
          maxOutputTokens: 320,
        },
      });

      const parsed = extractJsonObject(response.text ?? '');
      if (!parsed) {
        return NextResponse.json({ fallback: true, error: 'parse_failed' }, { status: 502 });
      }
      return NextResponse.json({ fallback: false, entry: parsed });
    }

    if (body.action === 'writing_review') {
      const text = (body.text ?? '').trim().slice(0, 2000);
      if (!text) {
        return NextResponse.json({ error: 'invalid_text' }, { status: 400 });
      }
      const prompt = [
        `Target CEFR Level: ${body.targetCefr ?? 'B1/B2'}`,
        `Learner Writing:\n${text}`,
        'Return ONLY valid JSON matching this schema:',
        '{"estimatedCefr":"A2|B1|B2|C1","overallScore":78,"correctedParagraph":"natural corrected version preserving learner meaning","strengthsVi":"1 sentence praising what works","improvementsVi":["point 1 in Vietnamese","point 2 in Vietnamese"],"upgradedVocabulary":[{"from":"simple word","to":"natural academic/conversational upgrade","meaningVi":"Vietnamese gloss"}]}',
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction:
            'You are a supportive bilingual English writing coach for Vietnamese learners. Return strict JSON only.',
          temperature: 0.35,
          maxOutputTokens: 520,
        },
      });

      const parsed = extractJsonObject(response.text ?? '');
      if (!parsed) {
        return NextResponse.json({ fallback: true, error: 'parse_failed' }, { status: 502 });
      }
      return NextResponse.json({ fallback: false, review: parsed });
    }

    if (body.action === 'generate_drills') {
      const topic = (body.topic ?? '').trim().slice(0, 120);
      if (!topic) {
        return NextResponse.json({ error: 'invalid_topic' }, { status: 400 });
      }
      const prompt = [
        `Create 3 natural shadowing practice sentences for topic "${topic}" at CEFR level ${body.level ?? 'B1'}.`,
        'Return ONLY valid JSON:',
        '{"sentences":[{"text":"sentence in natural English","ipaHint":"/rough ipa/","viMeaning":"Vietnamese translation","phoneticFocus":"1 short Vietnamese tip on ending sounds or stress"}]}',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction:
            'You are an English pronunciation coach for Vietnamese speakers. Return strict JSON only.',
          temperature: 0.5,
          maxOutputTokens: 420,
        },
      });

      const parsed = extractJsonObject(response.text ?? '');
      if (!parsed) {
        return NextResponse.json({ fallback: true, error: 'parse_failed' }, { status: 502 });
      }
      return NextResponse.json({ fallback: false, drills: parsed });
    }

    return NextResponse.json({ error: 'unsupported_action' }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ fallback: true, error: 'request_failed', details: msg }, { status: 500 });
  }
}
