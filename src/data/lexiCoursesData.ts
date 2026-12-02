import type { CefrLevel } from './learningContent';

export interface LexiCourseItem {
  id: string;
  title: string;
  category: 'Ngữ pháp' | 'Giao tiếp 3D';
  level: string;
  cefr: CefrLevel;
  description: string;
  lessonsCount: number;
  xpReward: number;
  durationLabel: string;
  colorClass: string;
  targetType: 'lesson' | 'roleplay';
  scenarioId?: string;
}

export interface CourseLessonQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface CourseLesson {
  courseId: string;
  title: string;
  questions: CourseLessonQuestion[];
}

export interface PodcastEpisode {
  id: string;
  series: string;
  title: string;
  level: CefrLevel;
  durationLabel: string;
  summaryVi: string;
  lines: Array<{
    speaker: string;
    en: string;
    vi: string;
  }>;
}

export interface BookChapter {
  id: string;
  bookTitle: string;
  author: string;
  chapterTitle: string;
  level: CefrLevel;
  paragraphs: Array<{
    en: string;
    vi: string;
  }>;
  moralVi: string;
}

export interface GrammarQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  level: CefrLevel;
  summaryVi: string;
  wrongExample: string;
  rightExample: string;
  questions: GrammarQuizQuestion[];
}

export type ExamQuestionSection =
  | 'Phát âm'
  | 'Trọng âm'
  | 'Giao tiếp'
  | 'Ngữ pháp'
  | 'Từ vựng'
  | 'Sắp xếp câu'
  | 'Đọc điền từ'
  | 'Đọc hiểu';

export interface ExamQuestion {
  id: string;
  section: ExamQuestionSection;
  prompt: string;
  passageId?: string;
  passageTitle?: string;
  passage?: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface ExamPracticeSet {
  id: string;
  title: string;
  subtitle?: string;
  sourceLabel?: string;
  category?: 'thpt11' | 'general';
  level: string;
  durationMinutes: number;
  questions: ExamQuestion[];
}

export const LEXI_COURSES: LexiCourseItem[] = [
  // Nhóm Ngữ pháp (Mỗi khóa có bài học 20+ câu tương tác)
  {
    id: 'course-grammar-foundations',
    title: 'Nền tảng Câu & Thì Hiện tại',
    category: 'Ngữ pháp',
    level: 'A1 · Người mới',
    cefr: 'A1',
    description: '20 câu thực hành To be, Hiện tại đơn và trật tự câu cơ bản.',
    lessonsCount: 20,
    xpReward: 150,
    durationLabel: '12 phút',
    colorClass: 'from-emerald-500 to-teal-600',
    targetType: 'lesson',
  },
  {
    id: 'course-grammar-past',
    title: 'Thì Quá khứ & Kể chuyện',
    category: 'Ngữ pháp',
    level: 'A2 · Sơ cấp',
    cefr: 'A2',
    description: '22 câu thực hành động từ bất quy tắc, quá khứ đơn và mốc thời gian.',
    lessonsCount: 22,
    xpReward: 180,
    durationLabel: '15 phút',
    colorClass: 'from-teal-500 to-cyan-600',
    targetType: 'lesson',
  },
  {
    id: 'course-grammar-articles-prep',
    title: 'Mạo từ A/An/The & Giới từ',
    category: 'Ngữ pháp',
    level: 'A2 · Sơ cấp',
    cefr: 'A2',
    description: '20 câu phân biệt a/an/the và giới từ in/on/at hay nhầm.',
    lessonsCount: 20,
    xpReward: 180,
    durationLabel: '15 phút',
    colorClass: 'from-sky-500 to-indigo-600',
    targetType: 'lesson',
  },
  {
    id: 'course-grammar-sva-calque',
    title: 'Hòa hợp Chủ-Vị & Sửa lỗi dịch từng chữ',
    category: 'Ngữ pháp',
    level: 'B1 · Trung cấp',
    cefr: 'B1',
    description: '20 câu sửa lỗi there is/are, doesn\'t/don\'t và câu ghép tự nhiên.',
    lessonsCount: 20,
    xpReward: 220,
    durationLabel: '15 phút',
    colorClass: 'from-indigo-500 to-purple-600',
    targetType: 'lesson',
  },
  {
    id: 'course-grammar-modals-complex',
    title: 'Động từ khuyết thiếu & Câu điều kiện',
    category: 'Ngữ pháp',
    level: 'B2 · Trung cấp cao',
    cefr: 'B2',
    description: '20 câu ứng dụng could/would/should, câu điều kiện và mệnh đề quan hệ.',
    lessonsCount: 20,
    xpReward: 260,
    durationLabel: '18 phút',
    colorClass: 'from-purple-600 to-pink-600',
    targetType: 'lesson',
  },

  // Nhóm Giao tiếp 3D (Đưa toàn bộ tình huống roleplay lên đây)
  {
    id: 'course-3d-cafe',
    title: 'Ordering at a Cozy Café',
    category: 'Giao tiếp 3D',
    level: 'A2 · Sơ cấp',
    cefr: 'A2',
    description: 'Gọi đồ uống, chọn sữa/đá và thanh toán tại quán cà phê cùng Liam.',
    lessonsCount: 15,
    xpReward: 150,
    durationLabel: '15 phút',
    colorClass: 'from-amber-500 to-orange-500',
    targetType: 'roleplay',
    scenarioId: 'daily_ordering_food',
  },
  {
    id: 'course-3d-airport',
    title: 'Airport Check-In Adventure',
    category: 'Giao tiếp 3D',
    level: 'A2 · Sơ cấp',
    cefr: 'A2',
    description: 'Làm thủ tục sân bay, gửi hành lý và chọn chỗ ngồi cùng Emma.',
    lessonsCount: 15,
    xpReward: 160,
    durationLabel: '15 phút',
    colorClass: 'from-sky-500 to-blue-600',
    targetType: 'roleplay',
    scenarioId: 'lexi_airport_checkin',
  },
  {
    id: 'course-3d-restaurant',
    title: 'Dining at a Restaurant',
    category: 'Giao tiếp 3D',
    level: 'A1 · Người mới',
    cefr: 'A1',
    description: 'Đặt bàn, gọi món chính và thanh toán hóa đơn tại nhà hàng.',
    lessonsCount: 12,
    xpReward: 140,
    durationLabel: '12 phút',
    colorClass: 'from-rose-500 to-orange-500',
    targetType: 'roleplay',
    scenarioId: 'lexi_dining_restaurant',
  },
  {
    id: 'course-3d-directions',
    title: 'Asking for Directions Downtown',
    category: 'Giao tiếp 3D',
    level: 'A2 · Sơ cấp',
    cefr: 'A2',
    description: 'Hỏi đường đi bộ, ga tàu điện ngầm qua các mốc phố cùng Maya.',
    lessonsCount: 12,
    xpReward: 150,
    durationLabel: '12 phút',
    colorClass: 'from-cyan-500 to-teal-600',
    targetType: 'roleplay',
    scenarioId: 'daily_asking_directions',
  },
  {
    id: 'course-3d-interview',
    title: 'Job Interview Success',
    category: 'Giao tiếp 3D',
    level: 'B1 · Trung cấp',
    cefr: 'B1',
    description: 'Giới thiệu bản thân, điểm mạnh và kinh nghiệm phỏng vấn cùng Rachel.',
    lessonsCount: 20,
    xpReward: 220,
    durationLabel: '20 phút',
    colorClass: 'from-indigo-500 to-blue-600',
    targetType: 'roleplay',
    scenarioId: 'lexi_job_interview',
  },
  {
    id: 'course-3d-science',
    title: 'Discussing a Science Fair Project',
    category: 'Giao tiếp 3D',
    level: 'B1 · Trung cấp',
    cefr: 'B1',
    description: 'Thảo luận giả thuyết, chia việc nhóm và chuẩn bị thuyết trình cùng Noah.',
    lessonsCount: 15,
    xpReward: 200,
    durationLabel: '15 phút',
    colorClass: 'from-blue-600 to-indigo-700',
    targetType: 'roleplay',
    scenarioId: 'school_science_project',
  },
  {
    id: 'course-3d-story',
    title: 'Kể chuyện & Thảo luận Tự nhiên',
    category: 'Giao tiếp 3D',
    level: 'B2 · Trung cấp cao',
    cefr: 'B2',
    description: 'Chia sẻ kỷ niệm về người đã giúp đỡ bạn trong cuộc sống.',
    lessonsCount: 18,
    xpReward: 240,
    durationLabel: '18 phút',
    colorClass: 'from-purple-500 to-pink-500',
    targetType: 'roleplay',
    scenarioId: 'ielts_part2_person_helped',
  },
  {
    id: 'course-3d-tech',
    title: 'Thảo luận Chuyên sâu & Công nghệ',
    category: 'Giao tiếp 3D',
    level: 'C1 · Nâng cao',
    cefr: 'C1',
    description: 'Trao đổi quan điểm về AI, giáo dục hiện đại và kỹ năng tương lai.',
    lessonsCount: 20,
    xpReward: 300,
    durationLabel: '20 phút',
    colorClass: 'from-violet-600 to-fuchsia-600',
    targetType: 'roleplay',
    scenarioId: 'ielts_part3_tech_education',
  },
];

export const PODCAST_EPISODES: PodcastEpisode[] = [
  {
    id: 'pod-morning-coffee',
    series: 'BBC Learning English Stories',
    title: 'Tập 1: Ordering Your Morning Coffee',
    level: 'A1',
    durationLabel: '2 phút',
    summaryVi: 'Hội thoại ngắn tự nhiên tại quầy cà phê buổi sáng với các mẫu câu lịch sự.',
    lines: [
      {
        speaker: 'Liam',
        en: 'Good morning! What can I get started for you today?',
        vi: 'Chào buổi sáng! Hôm nay bạn muốn gọi món gì ạ?',
      },
      {
        speaker: 'Maya',
        en: "Hi! I'd like a medium iced latte with oat milk, please.",
        vi: 'Chào bạn! Cho mình một ly latte đá cỡ vừa với sữa yến mạch nhé.',
      },
      {
        speaker: 'Liam',
        en: 'Sure thing. Would you like that for here or to go?',
        vi: 'Vâng ạ. Bạn muốn dùng tại quán hay mang đi?',
      },
      {
        speaker: 'Maya',
        en: 'To go, please. Can I tap to pay with my card?',
        vi: 'Mang đi giúp mình nhé. Mình chạm thẻ thanh toán được không?',
      },
    ],
  },
  {
    id: 'pod-asking-way',
    series: 'BBC Learning English Stories',
    title: 'Tập 2: Finding the Nearest Subway',
    level: 'A2',
    durationLabel: '3 phút',
    summaryVi: 'Cách hỏi đường và xác nhận chỉ đường qua các mốc quen thuộc ngoài phố.',
    lines: [
      {
        speaker: 'Nam',
        en: 'Excuse me, is the subway station within walking distance?',
        vi: 'Xin lỗi, ga tàu điện ngầm có ở gần đây đi bộ được không ạ?',
      },
      {
        speaker: 'Local',
        en: 'Yes! Just head straight two blocks and turn left at the traffic light.',
        vi: 'Có chứ! Bạn cứ đi thẳng hai dãy nhà rồi rẽ trái ở đèn giao thông nhé.',
      },
      {
        speaker: 'Nam',
        en: 'Got it, two blocks straight and then left. Thank you so much!',
        vi: 'Mình hiểu rồi, đi thẳng hai dãy rồi rẽ trái. Cảm ơn bạn nhiều!',
      },
    ],
  },
];

export const BOOK_CHAPTERS: BookChapter[] = [
  {
    id: 'aesop-1',
    bookTitle: "Aesop's Fables",
    author: 'Aesop',
    chapterTitle: 'Chương 1: The Tortoise and the Hare (Rùa và Thỏ)',
    level: 'A1',
    paragraphs: [
      {
        en: 'One day, a fast hare laughed at a slow tortoise for his short legs.',
        vi: 'Một ngày nọ, chú thỏ nhanh nhẹn cười nhạo chú rùa chậm chạp vì đôi chân ngắn.',
      },
      {
        en: 'The tortoise smiled and invited the hare to a friendly race.',
        vi: 'Rùa mỉm cười và mời thỏ cùng thi chạy một chặng.',
      },
      {
        en: 'The hare ran far ahead and decided to take a nap under a tree, while the tortoise kept walking steadily to the finish line.',
        vi: 'Thỏ chạy vọt lên trước rồi ngủ quên dưới gốc cây, còn rùa vẫn kiên trì bước đều cho tới vạch đích.',
      },
    ],
    moralVi: 'Bài học: Chậm mà chắc, kiên trì mỗi ngày sẽ giúp bạn về đích.',
  },
  {
    id: 'aesop-2',
    bookTitle: "Aesop's Fables",
    author: 'Aesop',
    chapterTitle: 'Chương 2: The Lion and the Mouse (Sư tử và Chuột nhắt)',
    level: 'A1',
    paragraphs: [
      {
        en: 'A tiny mouse accidentally woke up a sleeping lion, but the lion kindly let him go.',
        vi: 'Một chú chuột nhỏ vô tình đánh thức sư tử đang ngủ, nhưng sư tử đã rộng lượng tha cho chú.',
      },
      {
        en: 'Days later, the lion was caught in a hunter’s net. The little mouse heard him roar and chewed through the ropes.',
        vi: 'Vài ngày sau, sư tử bị mắc vào lưới thợ săn. Chuột nhỏ nghe tiếng gầm liền chạy tới gặm đứt dây lưới cứu sư tử.',
      },
    ],
    moralVi: 'Bài học: Lòng tốt dù nhỏ bé cũng luôn có giá trị lớn lao.',
  },
];

export const GRAMMAR_TOPICS: GrammarTopic[] = [
  {
    id: 'gram-past-tense',
    title: '1. Chia thì Quá khứ đơn',
    level: 'A2',
    summaryVi:
      'Khi có mốc thời gian quá khứ (yesterday, last week, ago), động từ bắt buộc phải chia quá khứ.',
    wrongExample: 'Yesterday I go to the café.',
    rightExample: 'Yesterday I went to the café.',
    questions: [
      {
        id: 'gp-1',
        prompt: 'Last night, we ______ a great movie together.',
        options: ['watch', 'watched', 'watching', 'watches'],
        correctIndex: 1,
        explanationVi: '"Last night" là quá khứ nên dùng động từ quá khứ "watched".',
      },
      {
        id: 'gp-2',
        prompt: 'Two days ago, she ______ an iced latte with oat milk.',
        options: ['order', 'orders', 'ordered', 'ordering'],
        correctIndex: 2,
        explanationVi: '"Two days ago" là mốc quá khứ, dùng "ordered".',
      },
      {
        id: 'gp-3',
        prompt: 'Where ______ you go last weekend?',
        options: ['do', 'did', 'were', 'are'],
        correctIndex: 1,
        explanationVi: 'Câu hỏi quá khứ với động từ thường "go" dùng trợ động từ "did".',
      },
    ],
  },
  {
    id: 'gram-articles',
    title: '2. Mạo từ A / An / The',
    level: 'A2',
    summaryVi:
      'Dùng "an" trước âm nguyên âm (an apple, an hour), dùng "a" trước âm phụ âm (a coffee, a university).',
    wrongExample: 'I want order one ice latte.',
    rightExample: "I'd like to order an iced latte.",
    questions: [
      {
        id: 'ga-1',
        prompt: 'Could I have ______ iced americano, please?',
        options: ['a', 'an', 'many', 'few'],
        correctIndex: 1,
        explanationVi: '"iced" bắt đầu bằng nguyên âm /aɪ/ nên dùng "an".',
      },
      {
        id: 'ga-2',
        prompt: 'Wait for me, it only takes ______ hour.',
        options: ['a', 'an', 'the', 'any'],
        correctIndex: 1,
        explanationVi: 'Chữ "h" trong "hour" là âm câm, đọc bắt đầu bằng nguyên âm nên dùng "an".',
      },
      {
        id: 'ga-3',
        prompt: 'She studies at ______ university downtown.',
        options: ['an', 'a', 'many', 'two'],
        correctIndex: 1,
        explanationVi: '"university" phát âm bắt đầu bằng /juː/ (phụ âm) nên dùng "a".',
      },
    ],
  },
  {
    id: 'gram-prepositions',
    title: '3. Giới từ hay nhầm lẫn',
    level: 'B1',
    summaryVi:
      'Dùng "interested in", "good at", "afraid of", "depend on", và dùng "on" cho các thứ trong tuần.',
    wrongExample: 'I am interested on science.',
    rightExample: 'I am interested in science.',
    questions: [
      {
        id: 'gpr-1',
        prompt: 'My sister is really good ______ speaking English.',
        options: ['in', 'on', 'at', 'of'],
        correctIndex: 2,
        explanationVi: 'Cụm chuẩn là "good at + V-ing/danh từ" (giỏi về việc gì).',
      },
      {
        id: 'gpr-2',
        prompt: 'Let us meet at the coffee shop ______ Friday.',
        options: ['in', 'on', 'at', 'to'],
        correctIndex: 1,
        explanationVi: 'Trước các thứ trong tuần (Monday, Friday...) luôn dùng giới từ "on".',
      },
      {
        id: 'gpr-3',
        prompt: 'Our plan will depend ______ the weather.',
        options: ['of', 'in', 'on', 'from'],
        correctIndex: 2,
        explanationVi: 'Cụm chuẩn là "depend on" (phụ thuộc vào).',
      },
    ],
  },
  {
    id: 'gram-sva',
    title: '4. Hòa hợp Chủ ngữ – Động từ',
    level: 'B1',
    summaryVi:
      'Chủ ngữ số ít (he, she, it) đi với "doesn\'t / has / is / V-s"; danh từ số nhiều đi với "there are / don\'t / have".',
    wrongExample: 'There is many students in class.',
    rightExample: 'There are many students in class.',
    questions: [
      {
        id: 'gs-1',
        prompt: 'He ______ have enough time to finish today.',
        options: ["don't", "doesn't", "isn't", "aren't"],
        correctIndex: 1,
        explanationVi: 'Chủ ngữ "He" (ngôi 3 số ít) phủ định với động từ thường dùng "doesn\'t".',
      },
      {
        id: 'gs-2',
        prompt: 'There ______ several cozy cafés near my house.',
        options: ['is', 'are', 'was', 'has'],
        correctIndex: 1,
        explanationVi: '"several cafés" là số nhiều nên dùng "There are".',
      },
    ],
  },
  {
    id: 'gram-word-order',
    title: '5. Tránh dịch từng chữ từ tiếng Việt',
    level: 'B1',
    summaryVi:
      'Không ghép "because... so..." hoặc "although... but..." trong cùng một câu; dùng "want to + V".',
    wrongExample: 'Because it rained, so I stayed home.',
    rightExample: 'Because it rained, I stayed home.',
    questions: [
      {
        id: 'gw-1',
        prompt: 'Chọn câu tự nhiên và đúng ngữ pháp nhất:',
        options: [
          'Although he was tired, but he came.',
          'Although he was tired, he came.',
          'He very like this iced tea.',
          'I no have time today.',
        ],
        correctIndex: 1,
        explanationVi: 'Tiếng Anh không dùng đồng thời "although" và "but" trong cùng một câu.',
      },
      {
        id: 'gw-2',
        prompt: 'I would like ______ a medium oat milk latte.',
        options: ['order', 'ordering', 'to order', 'ordered'],
        correctIndex: 2,
        explanationVi: 'Sau "would like" hoặc "want" luôn dùng "to + động từ nguyên mẫu".',
      },
    ],
  },
];

export const EXAM_PRACTICE_SETS: ExamPracticeSet[] = [
  {
    id: 'exam-cafe-daily',
    title: 'Đề 1: Giao tiếp Đời sống & Quán cà phê',
    level: 'A2–B1',
    durationMinutes: 5,
    questions: [
      {
        id: 'ex1-1',
        section: 'Giao tiếp',
        prompt: 'Nhân viên hỏi: "Would you like that for here or to go?" Bạn trả lời thế nào cho tự nhiên?',
        options: [
          'For here, please.',
          'I am agree with you.',
          'Please help me a coffee.',
          'Yes, I go yesterday.',
        ],
        correctIndex: 0,
        explanationVi: '"For here, please." (Uống tại quán) hoặc "To go, please." (Mang đi) là cách trả lời chuẩn.',
      },
      {
        id: 'ex1-2',
        section: 'Ngữ pháp',
        prompt: 'Tìm câu KHÔNG có lỗi:',
        options: [
          'I want order one ice latte.',
          "I'd like to order an iced latte, please.",
          'Can you help me a coffee?',
          'I very like oat milk.',
        ],
        correctIndex: 1,
        explanationVi: 'Dùng "I\'d like to order an iced latte, please." (đủ "to", mạo từ "an", âm cuối "iced").',
      },
      {
        id: 'ex1-3',
        section: 'Đọc hiểu',
        passage:
          'Maple Leaf Café opens at 7:00 AM on weekdays and 8:00 AM on weekends. Customers who bring their own reusable cup receive a 10% discount on any drink.',
        prompt: 'Làm thế nào để được giảm giá 10% tại Maple Leaf Café?',
        options: [
          'Đến quán trước 7 giờ sáng.',
          'Mang theo ly cá nhân tái sử dụng.',
          'Gọi thêm bánh ngọt.',
          'Đi vào cuối tuần.',
        ],
        correctIndex: 1,
        explanationVi: 'Bài đọc nêu rõ: "Customers who bring their own reusable cup receive a 10% discount".',
      },
      {
        id: 'ex1-4',
        section: 'Ngữ pháp',
        prompt: 'Điền từ đúng: "Excuse me, could I ______ by card?"',
        options: ['pay', 'paying', 'paid', 'to pay'],
        correctIndex: 0,
        explanationVi: 'Sau động từ khiếm khuyết "could" dùng động từ nguyên mẫu "pay".',
      },
    ],
  },
  {
    id: 'exam-school-b1',
    title: 'Đề 2: Học đường & Thảo luận B1–B2',
    level: 'B1–B2',
    durationMinutes: 6,
    questions: [
      {
        id: 'ex2-1',
        section: 'Ngữ pháp',
        prompt: 'Chọn câu đúng ngữ pháp:',
        options: [
          'She is interested on environmental science.',
          'She is interested in environmental science.',
          'She interested in environmental science.',
          'She is interest in environmental science.',
        ],
        correctIndex: 1,
        explanationVi: 'Tính từ "interested" luôn đi với giới từ "in" và cần động từ "to be".',
      },
      {
        id: 'ex2-2',
        section: 'Giao tiếp',
        prompt: 'Khi muốn chia việc trong nhóm dự án, câu nào tự nhiên nhất?',
        options: [
          'How about I collect the data and you design the slides?',
          'We must divided workload yesterday.',
          'You do all, I very busy.',
          'I am agree to do.',
        ],
        correctIndex: 0,
        explanationVi: '"How about I..., and you...?" là cách đề xuất chia việc lịch sự và tự nhiên.',
      },
      {
        id: 'ex2-3',
        section: 'Đọc hiểu',
        passage:
          'In modern classrooms, AI tools can summarize readings and give instant vocabulary hints. However, teachers remain essential for guiding critical thinking and motivating students.',
        prompt: 'Ý chính của đoạn văn là gì?',
        options: [
          'AI sẽ thay thế hoàn toàn giáo viên.',
          'Công cụ AI hỗ trợ học tập, nhưng giáo viên vẫn đóng vai trò cốt lõi.',
          'Học sinh không cần học từ vựng nữa.',
          'Lớp học hiện đại không nên dùng máy tính.',
        ],
        correctIndex: 1,
        explanationVi: 'Đoạn văn nhấn mạnh AI hỗ trợ tóm tắt và từ vựng, còn giáo viên vẫn thiết yếu để dẫn dắt tư duy.',
      },
    ],
  },
];
