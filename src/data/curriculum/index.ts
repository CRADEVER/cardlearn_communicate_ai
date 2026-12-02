import orderingFood from './01_daily_communication/01_ordering_food.json';
import askingForDirections from './01_daily_communication/02_asking_for_directions.json';
import scienceProject from './02_high_school_life/01_science_project.json';
import careerOrientation from './02_high_school_life/02_career_orientation.json';
import part2PersonWhoHelped from './03_ielts_speaking_lab/01_part2_person_who_helped.json';
import part3TechInEducation from './03_ielts_speaking_lab/02_part3_tech_in_education.json';
import { LEXI_IMPORTED_SCENARIOS } from './lexiTopicsCatalog';

export type CurriculumFolderId =
  | '01_daily_communication'
  | '02_high_school_life'
  | '03_ielts_speaking_lab';

export type BackgroundPreset =
  | 'modern_classroom'
  | 'cyber_campus'
  | 'cozy_cafe'
  | 'city_street'
  | 'studio_stage';

export interface ScenarioModelConfig {
  modelPath: string;
  characterName: string;
  style: 'western_stylized';
  animations?: {
    idle: string;
    listening: string;
    speaking: string;
    paused: string;
  };
}

export interface ScenarioBackgroundConfig {
  preset: BackgroundPreset;
  envPath: string;
  primaryLight: string;
  accentLight: string;
}

export interface CurriculumScenario {
  scenarioId: string;
  folder: CurriculumFolderId;
  title: string;
  level: string;
  durationMinutes?: number;
  topicGroup?: string;
  objective: string;
  userRole: string;
  aiRole: string;
  toneAndStyle: string;
  context: string;
  openingPrompt: string;
  flowSteps: string[];
  focusAreas: string[];
  commonVnErrors: string[];
  initialGreeting: string;
  a1SystemContext: string;
  a1RolePrompt: string;
  targetVocabulary: string[];
  modelConfig: ScenarioModelConfig;
  backgroundConfig: ScenarioBackgroundConfig;
}

export interface CurriculumFolder {
  id: CurriculumFolderId;
  label: string;
  description: string;
  scenarios: CurriculumScenario[];
}

export const CURRICULUM_FOLDERS: CurriculumFolder[] = [
  {
    id: '01_daily_communication',
    label: 'Giao tiếp Đời sống',
    description: 'Các tình huống thực tế tại quán cà phê, sân bay, nhà hàng, mua sắm và đường phố.',
    scenarios: [
      orderingFood as CurriculumScenario,
      askingForDirections as CurriculumScenario,
      ...LEXI_IMPORTED_SCENARIOS.filter((s) => s.folder === '01_daily_communication'),
    ],
  },
  {
    id: '02_high_school_life',
    label: 'Học đường & Công việc',
    description: 'Làm việc nhóm, phỏng vấn xin việc, trao đổi với đồng nghiệp và định hướng nghề nghiệp.',
    scenarios: [
      scienceProject as CurriculumScenario,
      careerOrientation as CurriculumScenario,
      ...LEXI_IMPORTED_SCENARIOS.filter((s) => s.folder === '02_high_school_life'),
    ],
  },
  {
    id: '03_ielts_speaking_lab',
    label: 'Kể chuyện & Thảo luận Mở rộng',
    description: 'Chia sẻ kỷ niệm cá nhân, sở thích, du lịch, văn hóa và các chủ đề xã hội.',
    scenarios: [
      part2PersonWhoHelped as CurriculumScenario,
      part3TechInEducation as CurriculumScenario,
      ...LEXI_IMPORTED_SCENARIOS.filter((s) => s.folder === '03_ielts_speaking_lab'),
    ],
  },
];

export const ALL_SCENARIOS: CurriculumScenario[] = CURRICULUM_FOLDERS.flatMap(
  (folder) => folder.scenarios
);

export function getScenarioById(scenarioId: string): CurriculumScenario | undefined {
  return ALL_SCENARIOS.find((scenario) => scenario.scenarioId === scenarioId);
}

export function getScenariosByFolder(folderId: CurriculumFolderId): CurriculumScenario[] {
  return CURRICULUM_FOLDERS.find((folder) => folder.id === folderId)?.scenarios ?? [];
}
