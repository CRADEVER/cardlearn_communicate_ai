import scenario_01 from '../../../chats/daily_ordering_food/config.json';
import scenario_02 from '../../../chats/daily_asking_directions/config.json';
import scenario_03 from '../../../chats/roleplay_airport_checkin/config.json';
import scenario_04 from '../../../chats/roleplay_dining_restaurant/config.json';
import scenario_05 from '../../../chats/roleplay_shopping_clothes/config.json';
import scenario_06 from '../../../chats/roleplay_hotel_checkin/config.json';
import scenario_07 from '../../../chats/roleplay_bakery_morning/config.json';
import scenario_08 from '../../../chats/roleplay_grocery_market/config.json';
import scenario_09 from '../../../chats/roleplay_taxi_ride/config.json';
import scenario_10 from '../../../chats/roleplay_train_ticket/config.json';
import scenario_11 from '../../../chats/roleplay_pharmacy_help/config.json';
import scenario_12 from '../../../chats/roleplay_doctor_appointment/config.json';
import scenario_13 from '../../../chats/roleplay_bank_account/config.json';
import scenario_14 from '../../../chats/roleplay_post_office/config.json';
import scenario_15 from '../../../chats/roleplay_hair_salon/config.json';
import scenario_16 from '../../../chats/roleplay_new_neighbor/config.json';
import scenario_17 from '../../../chats/roleplay_making_plans/config.json';
import scenario_18 from '../../../chats/roleplay_movie_night/config.json';
import scenario_19 from '../../../chats/roleplay_gym_signup/config.json';
import scenario_20 from '../../../chats/roleplay_phone_repair/config.json';
import scenario_21 from '../../../chats/roleplay_return_item/config.json';
import scenario_22 from '../../../chats/roleplay_pet_adoption/config.json';
import scenario_23 from '../../../chats/roleplay_lost_luggage/config.json';
import scenario_24 from '../../../chats/roleplay_customs_arrival/config.json';
import scenario_25 from '../../../chats/roleplay_renting_apartment/config.json';
import scenario_26 from '../../../chats/roleplay_cooking_dinner/config.json';
import scenario_27 from '../../../chats/roleplay_coffee_catchup/config.json';
import scenario_28 from '../../../chats/roleplay_birthday_gift/config.json';
import scenario_29 from '../../../chats/roleplay_weather_smalltalk/config.json';
import scenario_30 from '../../../chats/roleplay_hobby_music/config.json';
import scenario_31 from '../../../chats/roleplay_street_food/config.json';
import scenario_32 from '../../../chats/roleplay_sports_team/config.json';
import scenario_33 from '../../../chats/roleplay_concert_event/config.json';
import scenario_34 from '../../../chats/roleplay_museum_tour/config.json';
import scenario_35 from '../../../chats/roleplay_car_rental/config.json';
import scenario_36 from '../../../chats/roleplay_emergency_help/config.json';
import scenario_37 from '../../../chats/roleplay_photography_walk/config.json';
import scenario_38 from '../../../chats/school_science_project/config.json';
import scenario_39 from '../../../chats/school_career_orientation/config.json';
import scenario_40 from '../../../chats/roleplay_job_interview/config.json';
import scenario_41 from '../../../chats/roleplay_library_card/config.json';
import scenario_42 from '../../../chats/roleplay_first_day_school/config.json';
import scenario_43 from '../../../chats/roleplay_study_group/config.json';
import scenario_44 from '../../../chats/roleplay_club_fair/config.json';
import scenario_45 from '../../../chats/roleplay_teacher_feedback/config.json';
import scenario_46 from '../../../chats/roleplay_team_standup/config.json';
import scenario_47 from '../../../chats/roleplay_client_call/config.json';
import scenario_48 from '../../../chats/roleplay_freelance_pitch/config.json';
import scenario_49 from '../../../chats/roleplay_negotiate_deadline/config.json';
import scenario_50 from '../../../chats/roleplay_volunteering/config.json';
import scenario_51 from '../../../chats/roleplay_public_speaking/config.json';
import scenario_52 from '../../../chats/roleplay_money_budgeting/config.json';
import scenario_53 from '../../../chats/ielts_part2_person_helped/config.json';
import scenario_54 from '../../../chats/ielts_part3_tech_education/config.json';
import scenario_55 from '../../../chats/roleplay_remote_work/config.json';
import scenario_56 from '../../../chats/roleplay_healthy_habits/config.json';
import scenario_57 from '../../../chats/roleplay_travel_memory/config.json';
import scenario_58 from '../../../chats/roleplay_childhood_memory/config.json';
import scenario_59 from '../../../chats/roleplay_reading_books/config.json';
import scenario_60 from '../../../chats/roleplay_environmental_habits/config.json';
import scenario_61 from '../../../chats/roleplay_city_vs_countryside/config.json';
import scenario_62 from '../../../chats/roleplay_social_media/config.json';
import scenario_63 from '../../../chats/roleplay_online_shopping/config.json';
import scenario_64 from '../../../chats/roleplay_learning_languages/config.json';
import scenario_65 from '../../../chats/roleplay_dream_home/config.json';
import scenario_66 from '../../../chats/roleplay_festival_tradition/config.json';
import scenario_67 from '../../../chats/roleplay_managing_stress/config.json';
import scenario_68 from '../../../chats/roleplay_future_ai_jobs/config.json';
import scenario_69 from '../../../chats/roleplay_climate_cities/config.json';
import scenario_70 from '../../../chats/roleplay_cultural_exchange/config.json';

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
      scenario_01 as unknown as CurriculumScenario,
      scenario_02 as unknown as CurriculumScenario,
      scenario_03 as unknown as CurriculumScenario,
      scenario_04 as unknown as CurriculumScenario,
      scenario_05 as unknown as CurriculumScenario,
      scenario_06 as unknown as CurriculumScenario,
      scenario_07 as unknown as CurriculumScenario,
      scenario_08 as unknown as CurriculumScenario,
      scenario_09 as unknown as CurriculumScenario,
      scenario_10 as unknown as CurriculumScenario,
      scenario_11 as unknown as CurriculumScenario,
      scenario_12 as unknown as CurriculumScenario,
      scenario_13 as unknown as CurriculumScenario,
      scenario_14 as unknown as CurriculumScenario,
      scenario_15 as unknown as CurriculumScenario,
      scenario_16 as unknown as CurriculumScenario,
      scenario_17 as unknown as CurriculumScenario,
      scenario_18 as unknown as CurriculumScenario,
      scenario_19 as unknown as CurriculumScenario,
      scenario_20 as unknown as CurriculumScenario,
      scenario_21 as unknown as CurriculumScenario,
      scenario_22 as unknown as CurriculumScenario,
      scenario_23 as unknown as CurriculumScenario,
      scenario_24 as unknown as CurriculumScenario,
      scenario_25 as unknown as CurriculumScenario,
      scenario_26 as unknown as CurriculumScenario,
      scenario_27 as unknown as CurriculumScenario,
      scenario_28 as unknown as CurriculumScenario,
      scenario_29 as unknown as CurriculumScenario,
      scenario_30 as unknown as CurriculumScenario,
      scenario_31 as unknown as CurriculumScenario,
      scenario_32 as unknown as CurriculumScenario,
      scenario_33 as unknown as CurriculumScenario,
      scenario_34 as unknown as CurriculumScenario,
      scenario_35 as unknown as CurriculumScenario,
      scenario_36 as unknown as CurriculumScenario,
      scenario_37 as unknown as CurriculumScenario
    ],
  },
  {
    id: '02_high_school_life',
    label: 'Học đường & Công việc',
    description: 'Làm việc nhóm, phỏng vấn xin việc, trao đổi với đồng nghiệp và định hướng nghề nghiệp.',
    scenarios: [
      scenario_38 as unknown as CurriculumScenario,
      scenario_39 as unknown as CurriculumScenario,
      scenario_40 as unknown as CurriculumScenario,
      scenario_41 as unknown as CurriculumScenario,
      scenario_42 as unknown as CurriculumScenario,
      scenario_43 as unknown as CurriculumScenario,
      scenario_44 as unknown as CurriculumScenario,
      scenario_45 as unknown as CurriculumScenario,
      scenario_46 as unknown as CurriculumScenario,
      scenario_47 as unknown as CurriculumScenario,
      scenario_48 as unknown as CurriculumScenario,
      scenario_49 as unknown as CurriculumScenario,
      scenario_50 as unknown as CurriculumScenario,
      scenario_51 as unknown as CurriculumScenario,
      scenario_52 as unknown as CurriculumScenario
    ],
  },
  {
    id: '03_ielts_speaking_lab',
    label: 'Kể chuyện & Thảo luận Mở rộng',
    description: 'Chia sẻ kỷ niệm cá nhân, sở thích, du lịch, văn hóa và các chủ đề xã hội.',
    scenarios: [
      scenario_53 as unknown as CurriculumScenario,
      scenario_54 as unknown as CurriculumScenario,
      scenario_55 as unknown as CurriculumScenario,
      scenario_56 as unknown as CurriculumScenario,
      scenario_57 as unknown as CurriculumScenario,
      scenario_58 as unknown as CurriculumScenario,
      scenario_59 as unknown as CurriculumScenario,
      scenario_60 as unknown as CurriculumScenario,
      scenario_61 as unknown as CurriculumScenario,
      scenario_62 as unknown as CurriculumScenario,
      scenario_63 as unknown as CurriculumScenario,
      scenario_64 as unknown as CurriculumScenario,
      scenario_65 as unknown as CurriculumScenario,
      scenario_66 as unknown as CurriculumScenario,
      scenario_67 as unknown as CurriculumScenario,
      scenario_68 as unknown as CurriculumScenario,
      scenario_69 as unknown as CurriculumScenario,
      scenario_70 as unknown as CurriculumScenario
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
