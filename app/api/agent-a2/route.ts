import { NextRequest, NextResponse } from 'next/server';
import {
  analyzeAgentA2,
  createAgentA2State,
  type AgentA2SessionState,
  type ScenarioContextInput,
  type SpeechRecognitionAlternative,
} from '@/src/services/agentA2';
import { mergeA2Analyses, type RemoteA2Response } from '@/src/services/a2Hybrid';

export const runtime = 'nodejs';

const REMOTE_TIMEOUT_MS = 2500;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userTranscript?: string;
      speechRecognitionAlternatives?: Array<string | SpeechRecognitionAlternative>;
      scenarioContext?: ScenarioContextInput;
      a2State?: AgentA2SessionState;
    };

    const userTranscript =
      typeof body?.userTranscript === 'string' ? body.userTranscript : '';

    const ephemeralState: AgentA2SessionState = body?.a2State
      ? {
          turnCount: Number(body.a2State.turnCount) || 0,
          lastPauseTurn: body.a2State.lastPauseTurn ?? null,
          recentErrorTypes: Array.isArray(body.a2State.recentErrorTypes)
            ? body.a2State.recentErrorTypes.map((arr) =>
                Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
              )
            : [],
        }
      : createAgentA2State();

    const localResult = analyzeAgentA2(
      {
        userTranscript,
        speechRecognitionAlternatives: body?.speechRecognitionAlternatives,
        scenarioContext: body?.scenarioContext,
      },
      { state: ephemeralState }
    );

    const serverUrl = process.env.AGENT_A2_SERVER_URL?.trim();
    if (!serverUrl || !userTranscript.trim()) {
      return NextResponse.json({
        ...localResult,
        engine: 'local-rules',
        remoteUsed: false,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);

    try {
      const endpoint = `${serverUrl.replace(/\/$/, '')}/analyze`;
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userTranscript,
          scenarioContext:
            typeof body?.scenarioContext === 'object' && body.scenarioContext !== null
              ? body.scenarioContext
              : undefined,
        }),
        signal: controller.signal,
      });

      if (upstream.ok) {
        const remoteData = (await upstream.json()) as RemoteA2Response;
        const merged = mergeA2Analyses(localResult, remoteData, userTranscript);
        return NextResponse.json({
          ...merged,
          engine: remoteData.engine || 'gec+distilbert',
          remoteUsed: true,
        });
      }
    } catch (err) {
      console.warn('[Agent A2] Remote Python GEC server unreachable, using local analyzer:', err);
    } finally {
      clearTimeout(timer);
    }

    return NextResponse.json({
      ...localResult,
      engine: 'local-rules',
      remoteUsed: false,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request';
    return NextResponse.json(
      { error: 'agent_a2_failed', message },
      { status: 400 }
    );
  }
}
