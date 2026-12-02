import type { BookChapter } from '../lexiCoursesData';
import { book01AesopFables } from './01_aesop_fables';
import { book02EverydayStories } from './02_everyday_stories';

export const ALL_BOOKS: BookChapter[] = [
  book01AesopFables,
  book02EverydayStories,
];

export function getBookById(id: string): BookChapter | undefined {
  return ALL_BOOKS.find((b) => b.id === id);
}
