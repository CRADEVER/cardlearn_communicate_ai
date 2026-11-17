export interface Station {
  id: string
  category: string // phải trùng "category" trong chats/*/config.json
  code: string
  title: string
  tagline: string
  blurb: string
  duration: string
  accent: string
}

export const STATIONS: Station[] = [
  {
    id: 'part1',
    category: 'Part 1',
    code: 'PART 1',
    title: 'Introduction',
    tagline: 'Interview on familiar topics',
    blurb: 'Home, work, study and daily life. Short answers with reasons and examples.',
    duration: '4–5 min',
    accent: '#38BDF8',
  },
  {
    id: 'part2',
    category: 'Part 2',
    code: 'PART 2',
    title: 'Cue Card',
    tagline: 'Individual long turn',
    blurb: 'One minute to prepare, then speak on your own for one to two minutes.',
    duration: '3–4 min',
    accent: '#818CF8',
  },
  {
    id: 'part3',
    category: 'Part 3',
    code: 'PART 3',
    title: 'Discussion',
    tagline: 'Two-way abstract discussion',
    blurb: 'Develop opinions, compare and speculate on wider issues linked to Part 2.',
    duration: '4–5 min',
    accent: '#34D399',
  },
  {
    id: 'pron',
    category: 'Pronunciation',
    code: 'LAB',
    title: 'Pronunciation Lab',
    tagline: 'Drills for Vietnamese speakers',
    blurb: 'Final consonants, /θ ð/, word stress and rhythm, with targeted feedback.',
    duration: 'Flexible',
    accent: '#FBBF24',
  },
]
