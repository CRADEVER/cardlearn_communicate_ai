import type { ExamPracticeSet, ExamQuestion } from '@/src/data/lexiCoursesData';

export interface FormattedTextSegment {
  text: string;
  underline: boolean;
}

export interface ExamDisplayBlock {
  blockId: string;
  passageTitle?: string;
  passage?: string;
  items: Array<{
    question: ExamQuestion;
    questionNumber: number;
  }>;
}

export interface ExamScoreSummary {
  correctCount: number;
  answeredCount: number;
  totalCount: number;
  scoreOutOf10: number;
  accuracyPct: number;
  xpEarned: number;
}

/**
 * Tách chuỗi có thẻ `<u>...</u>` thành các đoạn an toàn để render bằng JSX thuần.
 */
export function parseUnderlinedSegments(input: string): FormattedTextSegment[] {
  const regex = /(<u>[\s\S]*?<\/u>)/g;
  const parts = input.split(regex);
  const segments: FormattedTextSegment[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('<u>') && part.endsWith('</u>')) {
      const inner = part.slice(3, -4);
      if (inner) {
        segments.push({ text: inner, underline: true });
      }
    } else {
      segments.push({ text: part, underline: false });
    }
  }

  return segments;
}

/**
 * Gom các câu hỏi liên tiếp có cùng `passageId` vào chung một khối bài đọc,
 * giúp người làm đề không phải đọc lặp lại đoạn văn nhiều lần.
 */
export function groupExamQuestionsIntoBlocks(
  questions: ExamQuestion[]
): ExamDisplayBlock[] {
  const blocks: ExamDisplayBlock[] = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const questionNumber = i + 1;
    const prevBlock = blocks[blocks.length - 1];

    if (q.passageId && prevBlock && prevBlock.blockId === q.passageId) {
      prevBlock.items.push({ question: q, questionNumber });
      continue;
    }

    blocks.push({
      blockId: q.passageId ?? `single-${q.id}`,
      passageTitle: q.passageTitle,
      passage: q.passage,
      items: [{ question: q, questionNumber }],
    });
  }

  return blocks;
}

/**
 * Tính điểm chi tiết cho một đề thi sau khi nộp bài.
 */
export function gradeExamSubmission(
  exam: ExamPracticeSet,
  answers: Record<string, number>
): ExamScoreSummary {
  const totalCount = exam.questions.length;
  let correctCount = 0;
  let answeredCount = 0;

  for (const q of exam.questions) {
    const picked = answers[q.id];
    if (picked !== undefined) {
      answeredCount++;
      if (picked === q.correctIndex) {
        correctCount++;
      }
    }
  }

  const ratio = totalCount > 0 ? correctCount / totalCount : 0;
  const scoreOutOf10 = Math.round(ratio * 100) / 10;
  const accuracyPct = Math.round(ratio * 100);
  const xpEarned = correctCount * 15;

  return {
    correctCount,
    answeredCount,
    totalCount,
    scoreOutOf10,
    accuracyPct,
    xpEarned,
  };
}
