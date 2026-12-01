'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  Gamepad2,
  Lock,
  Mic,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  ROADMAP_UNITS,
  type RoadmapLessonNode,
} from '@/src/data/learningContent';
import { speakPracticePhrase } from '@/src/services/speechService';
import type { PracticeSubTab } from './PracticeLabHubView';

interface LearningRoadmapViewProps {
  completedScenarioIds: string[];
  gamesCompleted: number;
  pronunciationCount: number;
  onLaunchScenario: (scenarioId: string) => void;
  onNavigatePractice: (subTab: PracticeSubTab, subGame?: 'writing' | 'detective') => void;
}

export default function LearningRoadmapView({
  completedScenarioIds,
  gamesCompleted,
  pronunciationCount,
  onLaunchScenario,
  onNavigatePractice,
}: LearningRoadmapViewProps) {
  const [selectedNode, setSelectedNode] = useState<RoadmapLessonNode>(
    ROADMAP_UNITS[0].nodes[0]
  );

  const isNodeCompleted = useMemo(() => {
    return (node: RoadmapLessonNode): boolean => {
      if (node.kind === 'roleplay' && node.scenarioId) {
        return completedScenarioIds.includes(node.scenarioId);
      }
      if (node.kind === 'pronounce') return pronunciationCount > 0;
      if (node.kind === 'quiz') return gamesCompleted > 0;
      return false;
    };
  }, [completedScenarioIds, gamesCompleted, pronunciationCount]);

  // First uncompleted node acts as the active glowing target
  const currentNodeId = useMemo(() => {
    for (const unit of ROADMAP_UNITS) {
      for (const node of unit.nodes) {
        if (!isNodeCompleted(node)) return node.id;
      }
    }
    return ROADMAP_UNITS[0].nodes[0].id;
  }, [isNodeCompleted]);

  const handleStartNode = (node: RoadmapLessonNode) => {
    if (node.kind === 'roleplay' && node.scenarioId) {
      onLaunchScenario(node.scenarioId);
      return;
    }
    if (node.kind === 'pronounce') {
      onNavigatePractice('pronounce');
      return;
    }
    if (node.kind === 'vocab') {
      onNavigatePractice('reading');
      return;
    }
    onNavigatePractice('games', 'detective');
  };

  const getKindIcon = (kind: RoadmapLessonNode['kind']) => {
    if (kind === 'roleplay') return Box;
    if (kind === 'pronounce') return Mic;
    if (kind === 'vocab') return BookOpen;
    return Gamepad2;
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
      {/* Left/Center Scrollable Zigzag Roadmap (LexiLingo LearningRoadmapScreen) */}
      <div className="lg:col-span-8 min-h-0 rounded-3xl border border-purple-500/25 bg-charcoal-50 text-charcoal-950 overflow-y-auto scrollbar-thin shadow-xl p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-charcoal-950">
              CEFR Learning Roadmap
            </h1>
            <p className="text-xs text-charcoal-600">
              Lộ trình ziczac từ A2 giao tiếp quán cà phê đến B2–C1 thuyết trình KHKT &amp;
              IELTS
            </p>
          </div>
          <span className="text-xs font-semibold text-purple-700 tabular-nums">
            {completedScenarioIds.length}/6 3D Scenarios Completed
          </span>
        </div>

        {ROADMAP_UNITS.map((unit) => (
          <section key={unit.id} className="space-y-4">
            {/* Unit Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-purple-700 to-pink-600 px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-100">
                  Unit {unit.unitNumber} · CEFR {unit.cefrBand}
                </p>
                <h2 className="text-base font-bold">{unit.title}</h2>
                <p className="text-xs text-purple-100/90 mt-0.5">{unit.description}</p>
              </div>
              <span className="text-xs font-semibold text-white/95 tabular-nums">
                {unit.nodes.length} Lessons
              </span>
            </div>

            {/* Zigzag Path Nodes */}
            <div className="relative py-2 space-y-6">
              {unit.nodes.map((node, idx) => {
                const completed = isNodeCompleted(node);
                const isCurrent = node.id === currentNodeId;
                const isSelected = selectedNode.id === node.id;
                const Icon = getKindIcon(node.kind);
                // Sine-like zigzag offsets mirroring LexiLingo _getHorizontalOffset
                const offsetClasses = [
                  'mx-auto',
                  'ml-auto mr-6 sm:mr-20',
                  'mx-auto',
                  'mr-auto ml-6 sm:ml-20',
                ];
                const alignClass = offsetClasses[idx % offsetClasses.length];

                return (
                  <div key={node.id} className="relative flex flex-col items-center">
                    {idx > 0 && (
                      <div
                        aria-hidden="true"
                        className="h-5 w-0.5 border-l-2 border-dashed border-purple-300 -mt-4 mb-1"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedNode(node)}
                      className={`group flex items-center gap-3.5 rounded-3xl border px-4 py-3 text-left transition-all max-w-sm w-full ${alignClass} ${
                        isSelected
                          ? 'border-pink-500 bg-white shadow-lg ring-2 ring-pink-400/30'
                          : isCurrent
                            ? 'border-purple-500 bg-white shadow-md'
                            : completed
                              ? 'border-purple-200 bg-purple-50/70'
                              : 'border-charcoal-200 bg-white hover:border-purple-300'
                      }`}
                    >
                      <span
                        className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                          completed
                            ? 'bg-purple-600'
                            : isCurrent
                              ? 'bg-gradient-to-br from-purple-600 to-pink-500'
                              : 'bg-charcoal-800 group-hover:bg-purple-600 transition-colors'
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Icon className="h-5 w-5" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-charcoal-950 truncate">
                            {node.title}
                          </span>
                          <span className="text-[11px] font-semibold text-pink-600 tabular-nums shrink-0">
                            +{node.xpReward} XP
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-charcoal-600 truncate">
                          {node.subtitle}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Right Lesson Detail Sheet (LexiLingo bottom sheet converted cleanly to side panel on desktop) */}
      <aside className="lg:col-span-4 min-h-0 flex flex-col justify-between rounded-3xl border border-purple-500/30 bg-charcoal-900 text-charcoal-50 p-5 shadow-xl overflow-y-auto scrollbar-thin">
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-pink-300">
              {selectedNode.kind} Lesson
            </span>
            <span className="font-semibold text-purple-300 tabular-nums">
              Reward: +{selectedNode.xpReward} XP
            </span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-white">{selectedNode.title}</h2>
            <p className="text-xs text-charcoal-300 leading-relaxed">
              {selectedNode.subtitle}
            </p>
          </div>

          <div className="rounded-2xl border border-charcoal-700 bg-charcoal-950/70 p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
              Target Vocabulary (Click to hear)
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedNode.targetWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => speakPracticePhrase(word, { accent: 'US' })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-charcoal-800 px-3 py-1.5 text-xs font-semibold text-white hover:border-pink-400 transition-colors"
                >
                  <Volume2 className="h-3 w-3 text-pink-300" />
                  <span>{word}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-charcoal-800 bg-charcoal-800/50 p-4 space-y-1.5 text-xs text-charcoal-300">
            <p className="font-semibold text-white inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-pink-400" />
              <span>AI Bilingual Safety Net</span>
            </p>
            <p>
              Mọi lỗi ngữ pháp hoặc phát âm trong bài sẽ tự động lưu vào{' '}
              <strong className="text-white">Mistake Notebook</strong> để bạn ôn lại chỉ với
              1 chạm.
            </p>
          </div>
        </div>

        <div className="pt-4 space-y-2">
          <button
            type="button"
            onClick={() => handleStartNode(selectedNode)}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 text-sm font-bold text-white hover:brightness-110 transition-all shadow-lg"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Start Lesson</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {!isNodeCompleted(selectedNode) && selectedNode.id !== currentNodeId && (
            <p className="text-[11px] text-charcoal-400 text-center inline-flex w-full items-center justify-center gap-1">
              <Lock className="h-3 w-3" />
              <span>Freely unlocked — jump in anytime!</span>
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
