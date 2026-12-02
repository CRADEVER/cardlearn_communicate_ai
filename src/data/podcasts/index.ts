import type { PodcastEpisode } from '../lexiCoursesData';
import { podcast01MorningCoffee } from './01_bbc_morning_coffee';
import { podcast02AskingWay } from './02_bbc_asking_way';

export const ALL_PODCASTS: PodcastEpisode[] = [
  podcast01MorningCoffee,
  podcast02AskingWay,
];

export function getPodcastById(id: string): PodcastEpisode | undefined {
  return ALL_PODCASTS.find((p) => p.id === id);
}
