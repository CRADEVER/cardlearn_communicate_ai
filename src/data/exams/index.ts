import type { ExamPracticeSet } from '../lexiCoursesData';
import { exam01CafeDaily } from './01_cafe_daily';
import { exam02SchoolB1 } from './02_school_b1';
import { examTa0145De01 } from './ta0145_de01';
import { examTa0145De02 } from './ta0145_de02';
import { examTa0145De03 } from './ta0145_de03';
import { examTa0145De04 } from './ta0145_de04';
import { examTa0145De05 } from './ta0145_de05';

export const ALL_EXAMS: ExamPracticeSet[] = [
  examTa0145De01,
  examTa0145De02,
  examTa0145De03,
  examTa0145De04,
  examTa0145De05,
  exam01CafeDaily,
  exam02SchoolB1,
];

export function getExamById(id: string): ExamPracticeSet | undefined {
  return ALL_EXAMS.find((e) => e.id === id);
}
