import type { PodcastEpisode } from '../lexiCoursesData';

export const podcast01MorningCoffee: PodcastEpisode = {
  id: 'pod-bbc-morning-coffee',
  series: 'BBC Learning English Stories',
  title: 'Buổi sáng tại quán cà phê London',
  level: 'A1',
  durationLabel: '4 phút nghe',
  summaryVi: 'Hội thoại ngắn tự nhiên về cách gọi đồ uống buổi sáng và trò chuyện với nhân viên quán.',
  lines: [
    {
      speaker: 'Barista',
      en: 'Good morning! What can I get started for you today?',
      vi: 'Chào buổi sáng! Hôm nay bạn muốn dùng gì ạ?',
    },
    {
      speaker: 'Minh',
      en: 'Hi! Could I have a medium iced latte with less sugar, please?',
      vi: 'Chào bạn! Cho mình một ly latte đá cỡ vừa ít đường nhé?',
    },
    {
      speaker: 'Barista',
      en: 'Sure thing. Would you like any pastry with that?',
      vi: 'Được ngay ạ. Bạn có muốn dùng thêm bánh ngọt không?',
    },
    {
      speaker: 'Minh',
      en: 'No, just the coffee thanks. Is it ready in a few minutes?',
      vi: 'Không, chỉ cà phê thôi cảm ơn bạn. Khoảng vài phút nữa có phải không?',
    },
    {
      speaker: 'Barista',
      en: 'Yes, I will call your name at the pickup counter right over there.',
      vi: 'Vâng, mình sẽ gọi tên bạn ở quầy nhận đồ ngay đằng kia nhé.',
    },
  ],
};
