import type { ExamPracticeSet } from '../lexiCoursesData';

export const exam01CafeDaily: ExamPracticeSet = {
  id: 'exam-a1-a2-daily',
  title: 'Đề cơ bản 1: Giao tiếp & Ngữ pháp Đời sống',
  subtitle: 'Mẫu câu gọi món, thì hiện tại đơn và đọc hiểu thông báo ngắn',
  sourceLabel: 'Thực hành cơ bản',
  category: 'general',
  level: 'A1–A2',
  durationMinutes: 10,
  questions: [
    {
      id: 'ex1-q1',
      section: 'Giao tiếp',
      prompt: 'Khách hàng nói gì để gọi một ly cà phê sữa đá lịch sự tại quầy?',
      options: [
        'Give me iced coffee now.',
        'Could I have an iced milk coffee, please?',
        'I want drink coffee cold.',
        'Coffee milk ice for me.',
      ],
      correctIndex: 1,
      explanationVi: 'Dùng "Could I have..., please?" là cách gọi món tự nhiên và lịch sự nhất.',
    },
    {
      id: 'ex1-q2',
      section: 'Ngữ pháp',
      prompt: 'She usually _____ to work by bus, but today she is walking.',
      options: ['go', 'goes', 'going', 'went'],
      correctIndex: 1,
      explanationVi: 'Thói quen ở hiện tại ("usually") với chủ ngữ "She" chia động từ thêm "-es": "goes".',
    },
    {
      id: 'ex1-q3',
      section: 'Đọc hiểu',
      passage:
        'Hi Anna, our team meeting has moved from 9:00 AM to 10:30 AM in Room 204 because the projector is being repaired. Please bring your printed notes.',
      prompt: 'Tại sao cuộc họp nhóm bị dời giờ?',
      options: [
        'Vì Anna đến muộn.',
        'Vì máy chiếu đang được sửa chữa.',
        'Vì phòng 204 chưa dọn xong.',
        'Vì mọi người chưa in tài liệu.',
      ],
      correctIndex: 1,
      explanationVi: 'Đoạn văn nêu rõ: "because the projector is being repaired" (vì máy chiếu đang được sửa).',
    },
    {
      id: 'ex1-q4',
      section: 'Giao tiếp',
      prompt: 'Nhân viên quán hỏi "Is that for here or to go?" nghĩa là gì?',
      options: [
        'Bạn muốn uống nóng hay đá?',
        'Bạn dùng tại quán hay mang đi?',
        'Bạn trả bằng tiền mặt hay thẻ?',
        'Bạn có muốn thêm đường không?',
      ],
      correctIndex: 1,
      explanationVi: '"For here or to go?" là câu hỏi quen thuộc: dùng tại chỗ hay mang đi.',
    },
    {
      id: 'ex1-q5',
      section: 'Ngữ pháp',
      prompt: 'There _____ two apples and a bottle of water on the table.',
      options: ['is', 'are', 'was', 'be'],
      correctIndex: 1,
      explanationVi: 'Danh từ đứng gần nhất sau "There" là số nhiều ("two apples") nên dùng "are".',
    },
  ],
};
