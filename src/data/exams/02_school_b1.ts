import type { ExamPracticeSet } from '../lexiCoursesData';

export const exam02SchoolB1: ExamPracticeSet = {
  id: 'exam-b1-work-travel',
  title: 'Đề cơ bản 2: Công việc, Du lịch & Đọc hiểu',
  subtitle: 'Câu điều kiện loại 1, giao tiếp công sở và thông báo sân bay',
  sourceLabel: 'Thực hành cơ bản',
  category: 'general',
  level: 'B1',
  durationMinutes: 12,
  questions: [
    {
      id: 'ex2-q1',
      section: 'Ngữ pháp',
      prompt: 'If I _____ enough free time this weekend, I will visit my grandparents.',
      options: ['have', 'had', 'will have', 'am having'],
      correctIndex: 0,
      explanationVi: 'Câu điều kiện loại 1 diễn tả khả năng có thật ở hiện tại/tương lai: If + S + V(hiện tại đơn), S + will + V.',
    },
    {
      id: 'ex2-q2',
      section: 'Giao tiếp',
      prompt: 'Khi muốn xin phép đồng nghiệp nhắc lại một ý bạn chưa nghe rõ, câu nào tự nhiên nhất?',
      options: [
        'Repeat again!',
        'Sorry, could you say that again a bit more slowly?',
        'I do not hear anything.',
        'Speak loud please.',
      ],
      correctIndex: 1,
      explanationVi: '"Sorry, could you say that again..." lịch sự và tự nhiên trong giao tiếp công sở.',
    },
    {
      id: 'ex2-q3',
      section: 'Đọc hiểu',
      passage:
        'Passengers flying to Da Nang are advised to arrive at Gate 12 at least 40 minutes before departure. Boarding passes must be ready for scanning along with a valid photo ID.',
      prompt: 'Hành khách cần chuẩn bị những gì tại Cổng 12?',
      options: [
        'Chỉ cần hộ chiếu.',
        'Thẻ lên máy bay và giấy tờ tùy thân có ảnh hợp lệ.',
        'Vé xe buýt ra sân bay.',
        'Hành lý ký gửi.',
      ],
      correctIndex: 1,
      explanationVi: 'Bài đọc ghi rõ: "Boarding passes ... along with a valid photo ID."',
    },
    {
      id: 'ex2-q4',
      section: 'Ngữ pháp',
      prompt: 'I have lived in Ho Chi Minh City _____ 2020.',
      options: ['for', 'since', 'from', 'during'],
      correctIndex: 1,
      explanationVi: 'Với mốc thời gian cụ thể (2020) trong thì hiện tại hoàn thành, ta dùng "since".',
    },
  ],
};
