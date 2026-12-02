import type { ExamPracticeSet } from '../lexiCoursesData';
import { exam01CafeDaily } from './01_cafe_daily';
import { exam02SchoolB1 } from './02_school_b1';

export const ALL_EXAMS: ExamPracticeSet[] = [
  exam01CafeDaily,
  exam02SchoolB1,
];

export function getExamById(id: string): ExamPracticeSet | undefined {
  return ALL_EXAMS.find((e) => e.id === id);
}
