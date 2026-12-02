import type { CourseLesson } from '../lexiCoursesData';
import { grammarLesson01 } from './01_foundations';
import { grammarLesson02 } from './02_past_tense';
import { grammarLesson03 } from './03_articles_prepositions';
import { grammarLesson04 } from './04_sva_calques';
import { grammarLesson05 } from './05_modals_conditionals';

export const ALL_GRAMMAR_LESSONS: CourseLesson[] = [
  grammarLesson01,
  grammarLesson02,
  grammarLesson03,
  grammarLesson04,
  grammarLesson05,
];

export function getGrammarLessonByCourseId(
  courseId: string
): CourseLesson | undefined {
  return ALL_GRAMMAR_LESSONS.find((l) => l.courseId === courseId);
}
