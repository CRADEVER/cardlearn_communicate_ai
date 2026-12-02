import scenario_01 from '../../../chats/daily_ordering_food/config.json';
import scenario_02 from '../../../chats/daily_asking_directions/config.json';
import scenario_03 from '../../../chats/school_science_project/config.json';
import scenario_04 from '../../../chats/school_career_orientation/config.json';
import scenario_05 from '../../../chats/ielts_part2_person_helped/config.json';
import scenario_06 from '../../../chats/ielts_part3_tech_education/config.json';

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
    description: 'Các tình huống thực tế tại quán cà phê, đường phố và sinh hoạt hằng ngày.',
    scenarios: [
      scenario_01 as unknown as CurriculumScenario,
      scenario_02 as unknown as CurriculumScenario,
    ],
  },
  {
    id: '02_high_school_life',
    label: 'Học đường & Công việc',
    description: 'Làm việc nhóm, trao đổi học tập và định hướng nghề nghiệp.',
    scenarios: [
      scenario_03 as unknown as CurriculumScenario,
      scenario_04 as unknown as CurriculumScenario,
    ],
  },
  {
    id: '03_ielts_speaking_lab',
    label: 'Kể chuyện & Thảo luận Mở rộng',
    description: 'Chia sẻ kỷ niệm cá nhân, trải nghiệm và các chủ đề xã hội.',
    scenarios: [
      scenario_05 as unknown as CurriculumScenario,
      scenario_06 as unknown as CurriculumScenario,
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
