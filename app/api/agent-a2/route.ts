import { NextRequest, NextResponse } from 'next/server';
import {
  analyzeAgentA2,
  createAgentA2State,
  type AgentA2SessionState,
  type ScenarioContextInput,
  type SpeechRecognitionAlternative,
} from '@/src/services/agentA2';
import type { RemoteA2Response } from '@/src/services/a2Hybrid';
import { combineNeuralAndLocalA2 } from '@/src/services/gramformerDiff';
import {
  getGramformerOnnxStatus,
  runGramformerOnnx,
  warmupGramformerOnnx,
} from '@/src/services/gramformerOnnx';

export const runtime = 'nodejs';

const REMOTE_TIMEOUT_MS = 4500;

export async function GET() {
  warmupGramformerOnnx();
  return NextResponse.json({
    ok: true,
    ...getGramformerOnnxStatus(),
  });
}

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

    if (!userTranscript.trim()) {
      return NextResponse.json({
        ...localResult,
        engine: 'gramformer-t5-base-onnx-int8',
        remoteUsed: false,
      });
    }

    // 1. Tùy chọn gọi Python Gramformer / AI-Grammar-Analysis-Platform server nếu cấu hình AGENT_A2_SERVER_URL
    const serverUrl = process.env.AGENT_A2_SERVER_URL?.trim();
    if (serverUrl) {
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
          const combined = combineNeuralAndLocalA2(localResult, remoteData, userTranscript);
          return NextResponse.json({
            ...combined,
            gramformerHighlight: (remoteData as Record<string, unknown>).gramformerHighlight,
            errantEdits: (remoteData as Record<string, unknown>).errantEdits,
            analytics: (remoteData as Record<string, unknown>).analytics,
            engine: remoteData.engine || 'gramformer+ai-grammar-platform',
            remoteUsed: true,
          });
        }
      } catch (err) {
        console.warn('[Agent A2] Remote Python Gramformer server unreachable, using built-in ONNX GEC:', err);
      } finally {
        clearTimeout(timer);
      }
    }

    // 2. Mặc định chạy trực tiếp Gramformer + vennify/t5-base-grammar-correction ONNX (INT8) trong Node.js
    try {
      const onnxResult = await runGramformerOnnx(userTranscript);
      const combined = combineNeuralAndLocalA2(localResult, onnxResult, userTranscript);
      return NextResponse.json({
        ...combined,
        gramformerHighlight: onnxResult.gramformerHighlight,
        errantEdits: onnxResult.errantEdits,
        analytics: onnxResult.analytics,
        engine: onnxResult.engine,
        remoteUsed: true,
      });
    } catch (err) {
      console.warn('[Agent A2] ONNX GEC fallback to local-rules:', err);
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
