import type { ExamPracticeSet } from '../lexiCoursesData';

const PASSAGE_PERKS = `List out your top perks and benefits
What’s in it for the candidate? Most jobseekers (83%) agree that (10) _____ company’s benefits and perks have a significant impact (11) _____ their decision of whether or not to accept a job offer there. Encourage more people to apply by sharing the attractive rewards and benefits you offer your employees, such as:
- Unlimited PTO
- Flexible hours
- Medical, dental and vision care (12) _____
- Office snacks
- Tuition reimbursement`;

const PASSAGE_MEETING = `Meeting with General Secretary Nguyen Phu Trong
We are pleased to announce a significant bilateral meeting between General Secretary Nguyen Phu Trong of (13) _____ Communist Party of Vietnam and President Joseph R. Biden Jr. of the United States. This historic occasion marks the 10th anniversary of the Vietnam-U.S. Comprehensive Partnership. The leaders will discuss bilateral ties, (14) _____ issues, and further strengthen the bonds of friendship between our nations. The meeting will take place in Hanoi, Vietnam, and underscores the importance of cooperation and (15) _____ development in the region and the world.`;

const PASSAGE_ONLINE_CLASSES = `Online classes have been the best possible solution for educational institutions as well as students during the pandemic. Online education or online classes were not a new concept, but online classes’ prominence was seen only (18) _____. The online class provides a flexible and quick learning option. Its adaptability and efficiency (19) _____ during the pandemic’s early days. It lowers the distance between learning locations. There are a lot of advantages as well as disadvantages to online classes. It is a versatile method of learning which helps connect with people from various parts of the globe, (20) _____. Students were given their comfort zone to study, (21) _____. It reduced a lot of paperwork, ultimately saving mother earth. Many renowned institutions have changed (22) _____ to online methods because it made education more accessible. There are also a few disadvantages, like, as a lot of students misuse these benefits and get (23) _____. But it all depends on the individual and if they want to make their career bright. Therefore it is essential to know the limitations of everything.`;

const PASSAGE_LONGEVITY = `In our fast-paced and demanding world, the pursuit of a long and healthy life remains a universal desire. (24) _____ the fountain of youth remains elusive, science and accumulated wisdom shed light on the key principles that can contribute to a life well-lived and flourishing.

Central to this quest is the power of nutrition. Across cultures, the wisdom of nourishing the body with a balanced and varied diet echoes (25) _____ the ages. A plethora of fruits, vegetables, whole grains, and lean proteins constitute the cornerstone of a healthful diet. Such wholesome choices not only provide essential vitamins and minerals but also (26) _____ off chronic diseases, bolster the immune system, and maintain an ideal body weight. In embracing the adage "you are what you eat,” one unlocks the door to a long and vibrant life.

Exercise emerges as a powerful companion on the journey to longevity. Physical activity, whether it be a brisk walk, yoga, dancing, or swimming, bestows a myriad of benefits. The heart grows stronger, the muscles more (27) _____, and the bones fortified against the passage of time. Beyond the physiological advantages, exercise invigorates the mind, (28) _____ stress, anxiety, and depression. This harmonious integration of body and mind establishes a robust foundation for a thriving existence.
(Adapted from Healthline)`;

const PASSAGE_COVID_EXERCISE = `Almost everyone's exercise habits changed when the Covid-19 started. Data from more than 400,000 users of smartphone step-counting apps concluded that around the world, average daily steps declined by about 27 percent by the end of the first month. The more dramatic drop in the time people spent working out was observed among those who had been the most active before the pandemic.

After the lockdowns were lifted, most people began exercising again. However, in general, only those older than 65 <u>exceeded</u> the previous minutes of taking part in physical activities. On average, they added 20 minutes more to the time they had usually spent on regular exercise. Older people probably had more free time for exercise than younger adults who are trying to deal with child care, work and many other responsibilities. Moreover, with old age as a condition of Covid-19 cases and deaths, it stands to psychological reason that older people might have worried more about their general health, motivating them to get up and do activities that improve their fitness.

A study has also shown that since the lockdown measures were adopted, many people reached their general practitioners to ask about the appropriate intensity of physical activities that they could do at home. The doctors made a list of light activities that one could do at home and reduce time spent sitting or lying down and break up long periods of not being able to do moderate and high intensity activities. The list contains moving around their home, cleaning and dusting, making the bed and walking at a slow pace.`;

const PASSAGE_GLOBAL_WARMING = `Global warming, a phenomenon that has emerged as one of the most <u>pressing</u> challenges facing our planet today, refers to the gradual increase in Earth’s average surface temperature. This rise in temperature is primarily attributed to human activities, particularly the emission of greenhouse gases into the atmosphere. The consequences of global warming are far-reaching and have profound implications for the environment, ecosystems, and human life.

Human activities, such as burning fossil fuels for energy, deforestation, industrial processes, and agriculture, release significant amounts of greenhouse gases, including carbon dioxide (CO2), methane (CH4), and nitrous oxide (N2O), into the atmosphere. These gases create a "greenhouse effect," trapping heat from the sun and preventing <u>it</u> from escaping back into space. As a result, the Earth's temperature gradually rises, leading to global warming.

One of the most evident consequences of global warming is the melting of polar ice caps and glaciers. As temperatures rise, vast ice sheets in Antarctica and Greenland are losing mass at an alarming rate, contributing to rising sea levels. This phenomenon poses a severe threat to low-lying coastal regions and small island nations, increasing the risk of <u>devastating</u> floods and displacing millions of people.

The warming climate also disrupts weather patterns, leading to more frequent and intense extreme weather events. Heatwaves, hurricanes, cyclones, and droughts become more common, inflicting considerable damage to ecosystems, agriculture, and infrastructure. The agricultural sector faces challenges in adapting to changing growing conditions, which can result in food shortages and price fluctuations.

Additionally, global warming poses a grave threat to biodiversity. Many plant and animal species struggle to adapt to the rapidly changing climate or face habitat loss due to shifting temperatures. Consequently, some species may become extinct, disrupting delicate ecosystems and affecting the balance of nature.
(Adapted from Bloomberg.com)`;

export const examTa0145De01: ExamPracticeSet = {
  id: 'ta0145-de-01',
  title: 'TA0145 · Đề số 01 (Lớp 11 HKI)',
  subtitle: 'Phát âm, trọng âm, ngữ pháp, sắp xếp câu và 4 bài đọc hiểu theo SGK THPT 2026',
  sourceLabel: 'TA0145 · FlashStudy',
  category: 'thpt11',
  level: 'Lớp 11 · B1–B2',
  durationMinutes: 45,
  questions: [
    {
      id: 'ta0145-d1-q1',
      section: 'Phát âm',
      prompt: 'Chọn từ có phần gạch chân phát âm khác với các từ còn lại:',
      options: ['pick<u>ed</u>', 'invent<u>ed</u>', 'eliminat<u>ed</u>', 'decid<u>ed</u>'],
      correctIndex: 0,
      explanationVi: '"picked" phát âm đuôi -ed là /t/; các từ còn lại (invented, eliminated, decided) phát âm là /ɪd/.',
    },
    {
      id: 'ta0145-d1-q2',
      section: 'Phát âm',
      prompt: 'Chọn từ có phần gạch chân phát âm khác với các từ còn lại:',
      options: ['h<u>u</u>nting', 'c<u>u</u>lture', 's<u>u</u>gar', 'st<u>u</u>dy'],
      correctIndex: 2,
      explanationVi: '"sugar" có chữ "u" phát âm là /ʊ/; các từ còn lại (hunting, culture, study) phát âm là /ʌ/.',
    },
    {
      id: 'ta0145-d1-q3',
      section: 'Trọng âm',
      prompt: 'Chọn từ có vị trí trọng âm chính khác với các từ còn lại:',
      options: ['prosperity', 'creative', 'immediate', 'confidence'],
      correctIndex: 3,
      explanationVi: '"confidence" nhấn âm 1 (/ˈkɒnfɪdəns/); các từ còn lại (prosperity, creative, immediate) nhấn âm 2.',
    },
    {
      id: 'ta0145-d1-q4',
      section: 'Trọng âm',
      prompt: 'Chọn từ có vị trí trọng âm chính khác với các từ còn lại:',
      options: ['memorial', 'similarity', 'encouraged', 'biography'],
      correctIndex: 1,
      explanationVi: '"similarity" nhấn âm 3 (/ˌsɪmɪˈlærəti/); các từ còn lại (memorial, encouraged, biography) nhấn âm 2.',
    },
    {
      id: 'ta0145-d1-q5',
      section: 'Từ vựng',
      prompt: 'If you want to keep fit, you should ________ regularly.',
      options: ['work out', 'take out', 'check out', 'speak out'],
      correctIndex: 0,
      explanationVi: '"work out" = tập thể dục. Các cụm khác: take out (đổ rác/lấy ra), check out (trả phòng/kiểm tra), speak out (lên tiếng).',
    },
    {
      id: 'ta0145-d1-q6',
      section: 'Từ vựng',
      prompt: 'Although we are sisters, we have nothing in ________.',
      options: ['commonly', 'together', 'altogether', 'common'],
      correctIndex: 3,
      explanationVi: 'Cụm cố định: "have nothing in common" = không có điểm chung nào.',
    },
    {
      id: 'ta0145-d1-q7',
      section: 'Từ vựng',
      prompt: 'The most impressive thing about this town is that the local people are ________ to visitors.',
      options: ['enjoyable', 'hospitable', 'comfortable', 'familiar'],
      correctIndex: 1,
      explanationVi: '"hospitable (to sb)" = mến khách, hiếu khách với du khách.',
    },
    {
      id: 'ta0145-d1-q8',
      section: 'Ngữ pháp',
      prompt: '________ their work in the field, the farmers went home when the sun was hiding behind the mountain.',
      options: ['To finish', 'Finish', 'Having finished', 'Had finished'],
      correctIndex: 2,
      explanationVi: 'Dùng phân từ hoàn thành "Having finished" để diễn tả hành động hoàn tất trước khi nông dân về nhà.',
    },
    {
      id: 'ta0145-d1-q9',
      section: 'Ngữ pháp',
      prompt: 'If you want to maintain your weight, you ________ have snacks between meals.',
      options: ["don't have to", "needn't", "mustn't", "shouldn't"],
      correctIndex: 3,
      explanationVi: 'Đưa ra lời khuyên không nên làm gì để giữ cân: dùng "shouldn\'t".',
    },
    {
      id: 'ta0145-d1-q10',
      section: 'Đọc điền từ',
      passageId: 'd1-perks',
      passageTitle: 'Thông báo tuyển dụng · Top Perks & Benefits (Câu 10–12)',
      passage: PASSAGE_PERKS,
      prompt: 'Chọn đáp án đúng cho chỗ trống (10): "...agree that (10) _____ company’s benefits and perks..."',
      options: ['the', 'no article', 'a', 'an'],
      correctIndex: 2,
      explanationVi: '"a company\'s benefits and perks" chỉ phúc lợi của một công ty nói chung (chưa xác định cụ thể).',
    },
    {
      id: 'ta0145-d1-q11',
      section: 'Đọc điền từ',
      passageId: 'd1-perks',
      passageTitle: 'Thông báo tuyển dụng · Top Perks & Benefits (Câu 10–12)',
      passage: PASSAGE_PERKS,
      prompt: 'Chọn đáp án đúng cho chỗ trống (11): "...have a significant impact (11) _____ their decision..."',
      options: ['in', 'on', 'with', 'of'],
      correctIndex: 1,
      explanationVi: 'Cụm chuẩn: "have an impact on sth" (có tác động lên điều gì).',
    },
    {
      id: 'ta0145-d1-q12',
      section: 'Đọc điền từ',
      passageId: 'd1-perks',
      passageTitle: 'Thông báo tuyển dụng · Top Perks & Benefits (Câu 10–12)',
      passage: PASSAGE_PERKS,
      prompt: 'Chọn đáp án đúng cho chỗ trống (12): "Medical, dental and vision care (12) _____"',
      options: ['coverage', 'covering', 'cover', 'covered'],
      correctIndex: 0,
      explanationVi: 'Cần danh từ tạo cụm danh từ "medical, dental and vision care coverage" (gói bảo hiểm y tế, nha khoa, thị lực).',
    },
    {
      id: 'ta0145-d1-q13',
      section: 'Đọc điền từ',
      passageId: 'd1-meeting',
      passageTitle: 'Thông cáo · Hội đàm Việt Nam – Hoa Kỳ (Câu 13–15)',
      passage: PASSAGE_MEETING,
      prompt: 'Chọn đáp án đúng cho chỗ trống (13): "...General Secretary Nguyen Phu Trong of (13) _____ Communist Party of Vietnam..."',
      options: ['the', 'an', 'a', 'no article'],
      correctIndex: 0,
      explanationVi: 'Tên tổ chức chính thức duy nhất đi với mạo từ "the": "the Communist Party of Vietnam".',
    },
    {
      id: 'ta0145-d1-q14',
      section: 'Đọc điền từ',
      passageId: 'd1-meeting',
      passageTitle: 'Thông cáo · Hội đàm Việt Nam – Hoa Kỳ (Câu 13–15)',
      passage: PASSAGE_MEETING,
      prompt: 'Chọn đáp án đúng cho chỗ trống (14): "The leaders will discuss bilateral ties, (14) _____ issues..."',
      options: ['internationally', 'nationality', 'international', 'nation'],
      correctIndex: 2,
      explanationVi: 'Trước danh từ "issues" cần tính từ "international" (các vấn đề quốc tế).',
    },
    {
      id: 'ta0145-d1-q15',
      section: 'Đọc điền từ',
      passageId: 'd1-meeting',
      passageTitle: 'Thông cáo · Hội đàm Việt Nam – Hoa Kỳ (Câu 13–15)',
      passage: PASSAGE_MEETING,
      prompt: 'Chọn đáp án đúng cho chỗ trống (15): "...cooperation and (15) _____ development in the region..."',
      options: ['sustainable', 'rare', 'accessible', 'cutting-edge'],
      correctIndex: 0,
      explanationVi: '"sustainable development" = phát triển bền vững.',
    },
    {
      id: 'ta0145-d1-q16',
      section: 'Sắp xếp câu',
      prompt: `Sắp xếp các câu sau thành bức thư hoàn chỉnh:
a. She joined the Viet Minh and became a guerrilla fighter at a very young age.
b. Take care, and I look forward to catching up soon! Warm regards, Thanh
c. Unfortunately, she was apprehended by the French authorities and executed by firing squad when she was only 19 years old.
d. Her grave, located in Hang Duong Cemetery, stands as a symbol of her courage and the revolutionary spirit. It's a place of great historical significance, and I felt honored to pay my respects there.
e. Dear Ann, I hope this letter finds you well. I recently had the opportunity to visit Vo Thi Sau's grave in Con Dao, Vietnam.
f. Vo Thi Sau was a remarkable Vietnamese schoolgirl who became involved in revolutionary activities.`,
      options: [
        'e – d – a – b – f – c',
        'd – f – b – a – c – e',
        'e – f – a – c – d – b',
        'b – f – c – e – a – d',
      ],
      correctIndex: 2,
      explanationVi: 'Thứ tự hợp lý: Mở thư (e) -> Giới thiệu Võ Thị Sáu (f) -> Tham gia Việt Minh (a) -> Bị bắt & hy sinh (c) -> Phần mộ ở Nghĩa trang Hàng Dương (d) -> Kết thư (b).',
    },
    {
      id: 'ta0145-d1-q17',
      section: 'Sắp xếp câu',
      prompt: `Sắp xếp các câu sau thành đoạn văn hoàn chỉnh:
a. Despite health challenges, he authored over 30 works, including poems, stories, and memoirs. His life exemplified perseverance and lifelong learning, inspiring students to overcome difficulties.
b. Teacher Nguyen Ngoc Ky, who wrote with his feet, inspired generations of Vietnamese students.
c. His determination led him to participate in the national math contest in 1963, where he placed fifth and received recognition from President Ho Chi Minh. Ky later majored in Literature at Hanoi University and became a teacher.
d. In 2005, he was recognized as "Vietnam’s first teacher to write with his feet." Teacher Nguyen Ngoc Ky's legacy reminds us that "nothing is impossible".
e. Born in 1947 in the northern province of Nam Dinh, Ky faced a severe illness that left him without the use of his arms at the age of four.
f. However, he refused to surrender to despair. Using his feet, he accomplished tasks that others do with their hands.`,
      options: [
        'd – f – b – a – c – e',
        'e – d – a – b – f – c',
        'b – f – c – e – a – d',
        'b – e – f – c – a – d',
      ],
      correctIndex: 3,
      explanationVi: 'Mở đoạn giới thiệu thầy Nguyễn Ngọc Ký (b) -> Năm sinh & bệnh tật năm 4 tuổi (e) -> Không đầu hàng, tập viết bằng chân (f) -> Thi toán năm 1963 & làm thầy giáo (c) -> Sáng tác hơn 30 tác phẩm (a) -> Danh hiệu năm 2005 & thông điệp kết (d).',
    },
    {
      id: 'ta0145-d1-q18',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (18): "...online classes’ prominence was seen only (18) _____."',
      options: [
        'when the pandemic',
        'while the pandemic',
        'in the pandemic',
        'during the pandemic',
      ],
      correctIndex: 3,
      explanationVi: '"during + danh từ (the pandemic)" = trong suốt đại dịch. "when/while" phải đi với mệnh đề.',
    },
    {
      id: 'ta0145-d1-q19',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (19): "Its adaptability and efficiency (19) _____ during the pandemic’s early days."',
      options: [
        'made them more popular',
        'made more popular',
        'made it more popular',
        'made them more popularly',
      ],
      correctIndex: 0,
      explanationVi: '"them" thay cho danh từ số nhiều "online classes" ở câu trước; cấu trúc "make + O + adj" nên dùng tính từ "popular".',
    },
    {
      id: 'ta0145-d1-q20',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (20): "...connect with people from various parts of the globe, (20) _____."',
      options: [
        'which was not possible in offline classes',
        'that was not possible in offline classes',
        'this was not possible in offline classes',
        'it was not possible in offline classes',
      ],
      correctIndex: 0,
      explanationVi: 'Dùng mệnh đề quan hệ không xác định ", which..." thay cho cả mệnh đề đứng trước (không dùng "that" sau dấu phẩy).',
    },
    {
      id: 'ta0145-d1-q21',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (21): "Students were given their comfort zone to study, (21) _____."',
      options: [
        'resulting in better performance and productivity',
        'resulting from better performance and productivity',
        'results in better performance and productivity',
        'resulted from better performance and productivity',
      ],
      correctIndex: 0,
      explanationVi: 'Rút gọn mệnh đề chỉ kết quả dùng V-ing: "resulting in..." (dẫn đến kết quả tốt hơn).',
    },
    {
      id: 'ta0145-d1-q22',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (22): "Many renowned institutions have changed (22) _____ to online methods..."',
      options: [
        'their learning methods',
        'its learning methods',
        'his learning methods',
        'her learning methods',
      ],
      correctIndex: 0,
      explanationVi: 'Chủ ngữ "Many renowned institutions" là số nhiều nên dùng tính từ sở hữu "their".',
    },
    {
      id: 'ta0145-d1-q23',
      section: 'Đọc điền từ',
      passageId: 'd1-online',
      passageTitle: 'Đọc điền đoạn văn · Online Classes (Câu 18–23)',
      passage: PASSAGE_ONLINE_CLASSES,
      prompt: 'Chọn đáp án đúng cho chỗ trống (23): "...misuse these benefits and get (23) _____."',
      options: [
        'addicted to different games and social media',
        'addiction to different games and social media',
        'addicted for different games and social media',
        'addiction for different games and social media',
      ],
      correctIndex: 0,
      explanationVi: 'Cấu trúc "get addicted to + N" = bị nghiện cái gì.',
    },
    {
      id: 'ta0145-d1-q24',
      section: 'Đọc điền từ',
      passageId: 'd1-longevity',
      passageTitle: 'Đọc điền đoạn văn · Pursuit of Longevity (Câu 24–28)',
      passage: PASSAGE_LONGEVITY,
      prompt: 'Chọn từ điền vào chỗ trống (24): "(24) _____ the fountain of youth remains elusive, science and accumulated wisdom shed light..."',
      options: ['However', 'While', 'Because', 'Since'],
      correctIndex: 1,
      explanationVi: '"While" mở đầu mệnh đề chỉ sự tương phản (= Mặc dù suối nguồn tuổi trẻ vẫn khó nắm bắt, khoa học...).',
    },
    {
      id: 'ta0145-d1-q25',
      section: 'Đọc điền từ',
      passageId: 'd1-longevity',
      passageTitle: 'Đọc điền đoạn văn · Pursuit of Longevity (Câu 24–28)',
      passage: PASSAGE_LONGEVITY,
      prompt: 'Chọn từ điền vào chỗ trống (25): "...echoes (25) _____ the ages."',
      options: ['by', 'about', 'of', 'through'],
      correctIndex: 3,
      explanationVi: '"echo through the ages" = vang vọng qua nhiều thời đại.',
    },
    {
      id: 'ta0145-d1-q26',
      section: 'Đọc điền từ',
      passageId: 'd1-longevity',
      passageTitle: 'Đọc điền đoạn văn · Pursuit of Longevity (Câu 24–28)',
      passage: PASSAGE_LONGEVITY,
      prompt: 'Chọn từ điền vào chỗ trống (26): "...not only provide essential vitamins and minerals but also (26) _____ off chronic diseases..."',
      options: ['set', 'call', 'stave', 'run'],
      correctIndex: 2,
      explanationVi: '"stave off" = ngăn chặn, đẩy lùi (bệnh mãn tính).',
    },
    {
      id: 'ta0145-d1-q27',
      section: 'Đọc điền từ',
      passageId: 'd1-longevity',
      passageTitle: 'Đọc điền đoạn văn · Pursuit of Longevity (Câu 24–28)',
      passage: PASSAGE_LONGEVITY,
      prompt: 'Chọn từ điền vào chỗ trống (27): "...the muscles more (27) _____, and the bones fortified..."',
      options: ['resilient', 'weak', 'fragile', 'tough'],
      correctIndex: 0,
      explanationVi: '"resilient" = dẻo dai, bền bỉ và phục hồi nhanh.',
    },
    {
      id: 'ta0145-d1-q28',
      section: 'Đọc điền từ',
      passageId: 'd1-longevity',
      passageTitle: 'Đọc điền đoạn văn · Pursuit of Longevity (Câu 24–28)',
      passage: PASSAGE_LONGEVITY,
      prompt: 'Chọn từ điền vào chỗ trống (28): "...exercise invigorates the mind, (28) _____ stress, anxiety, and depression."',
      options: ['reduce', 'reduced', 'reducing', 'being reduced'],
      correctIndex: 2,
      explanationVi: 'Phân từ hiện tại "reducing" diễn tả hệ quả đi kèm của vế trước.',
    },
    {
      id: 'ta0145-d1-q29',
      section: 'Đọc hiểu',
      passageId: 'd1-covid',
      passageTitle: 'Đọc hiểu · Thói quen vận động trong Covid-19 (Câu 29–33)',
      passage: PASSAGE_COVID_EXERCISE,
      prompt: 'Which of the following is not the conclusion of the research mentioned in paragraph 1?',
      options: [
        'People who had been more energetic before the pandemic became more inactive during the first month of lockdown.',
        'On average, the number of steps people took decreased by about 27% in the first month of lockdown.',
        'More than 400,000 people downloaded smartphone step-counting apps so they could join the research.',
        "People's exercise habits changed after the lockdown measures were implemented.",
      ],
      correctIndex: 2,
      explanationVi: 'Đoạn 1 chỉ nói dữ liệu lấy từ hơn 400.000 người dùng ứng dụng đếm bước, không nói họ tải ứng dụng để tham gia nghiên cứu.',
    },
    {
      id: 'ta0145-d1-q30',
      section: 'Đọc hiểu',
      passageId: 'd1-covid',
      passageTitle: 'Đọc hiểu · Thói quen vận động trong Covid-19 (Câu 29–33)',
      passage: PASSAGE_COVID_EXERCISE,
      prompt: 'The underlined word <u>exceeded</u> in paragraph 2 is closest in meaning to _______.',
      options: ['passed', 'cut', 'took', 'shortened'],
      correctIndex: 0,
      explanationVi: '"exceeded" = vượt quá, nhiều hơn trước -> gần nghĩa nhất với "passed".',
    },
    {
      id: 'ta0145-d1-q31',
      section: 'Đọc hiểu',
      passageId: 'd1-covid',
      passageTitle: 'Đọc hiểu · Thói quen vận động trong Covid-19 (Câu 29–33)',
      passage: PASSAGE_COVID_EXERCISE,
      prompt: 'Because age is a factor contributing to the Covid-19 deaths, old adults _______.',
      options: [
        'have more time to do exercise',
        "don't have so many responsibilities in life",
        'no longer want to work',
        'are driven into improving their health',
      ],
      correctIndex: 3,
      explanationVi: 'Đoạn 2 nêu: tuổi cao là yếu tố rủi ro nên người lớn tuổi lo cho sức khỏe hơn, thúc đẩy họ vận động để cải thiện thể lực.',
    },
    {
      id: 'ta0145-d1-q32',
      section: 'Đọc hiểu',
      passageId: 'd1-covid',
      passageTitle: 'Đọc hiểu · Thói quen vận động trong Covid-19 (Câu 29–33)',
      passage: PASSAGE_COVID_EXERCISE,
      prompt: 'According to doctors, _______ are suitable to be done at home during lockdowns.',
      options: [
        'light activities',
        'moderate intensity activities',
        'high intensity activities',
        'none of the listed activities',
      ],
      correctIndex: 0,
      explanationVi: 'Đoạn 3: "The doctors made a list of light activities that one could do at home...".',
    },
    {
      id: 'ta0145-d1-q33',
      section: 'Đọc hiểu',
      passageId: 'd1-covid',
      passageTitle: 'Đọc hiểu · Thói quen vận động trong Covid-19 (Câu 29–33)',
      passage: PASSAGE_COVID_EXERCISE,
      prompt: 'Which of the following is the best title of the passage?',
      options: [
        'Why older people tend to do more physical activities after the pandemic lockdowns.',
        "How the pandemic is changing old people's exercise habits.",
        'What was the most affected age group when the lockdown measures were used.',
        'What are the appropriate activities to do at home during the pandemic lockdowns.',
      ],
      correctIndex: 0,
      explanationVi: 'Bài phân tích sự thay đổi thói quen tập luyện và giải thích vì sao người lớn tuổi trên 65 lại tăng thời gian vận động sau giãn cách.',
    },
    {
      id: 'ta0145-d1-q34',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'What is the main focus of the passage?',
      options: [
        'The Impact of Human Activities on Climate Change',
        'The Consequences of Global Warming on Polar Ice Caps',
        'The Threat of Extreme Weather Events Due to Global Warming',
        'The Implications of Global Warming on Biodiversity',
      ],
      correctIndex: 0,
      explanationVi: 'Đoạn A bao quát cả nguyên nhân từ hoạt động con người lẫn các hệ quả lên khí hậu toàn cầu; các lựa chọn B, C, D chỉ là ý chi tiết từng đoạn.',
    },
    {
      id: 'ta0145-d1-q35',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'The word "<u>pressing</u>" in paragraph 1 is closest in meaning to ________.',
      options: ['urgent', 'neglectable', 'stressful', 'adaptive'],
      correctIndex: 0,
      explanationVi: '"pressing" = cấp bách, khẩn thiết -> đồng nghĩa với "urgent".',
    },
    {
      id: 'ta0145-d1-q36',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'Which greenhouse gases are mentioned in the passage as contributing to the greenhouse effect?',
      options: [
        'Oxygen (O2) and Carbon Monoxide (CO)',
        'Carbon Dioxide (CO2) and Methane (CH4)',
        'Nitrogen (N2) and Sulfur Dioxide (SO2)',
        'Hydrogen (H2) and Ozone (O3)',
      ],
      correctIndex: 1,
      explanationVi: 'Đoạn 2 liệt kê: carbon dioxide (CO2), methane (CH4), và nitrous oxide (N2O).',
    },
    {
      id: 'ta0145-d1-q37',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'The word "<u>it</u>" in paragraph 2 refers to ________.',
      options: ['greenhouse effect', 'heat', 'the sun', 'threat'],
      correctIndex: 1,
      explanationVi: '"trapping heat from the sun and preventing it from escaping..." -> "it" thay cho "heat" (nhiệt lượng).',
    },
    {
      id: 'ta0145-d1-q38',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'The word "<u>devastating</u>" in paragraph 3 is opposite in meaning to ________.',
      options: ['beneficial', 'profound', 'constructive', 'destructive'],
      correctIndex: 2,
      explanationVi: '"devastating" = tàn phá, hủy hoại (đồng nghĩa với destructive) >< "constructive" = mang tính xây dựng.',
    },
    {
      id: 'ta0145-d1-q39',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'According to the passage, which of the following is NOT true about global warming?',
      options: [
        'Global warming refers to the gradual increase in Earth’s average surface temperature.',
        'The primary cause of global warming is the emission of greenhouse gases from human activities.',
        'Global warming leads to a decrease in sea levels due to melting ice caps.',
        'Global warming has far-reaching consequences for the environment and human life.',
      ],
      correctIndex: 2,
      explanationVi: 'Câu C sai vì băng tan làm mực nước biển dâng cao ("rising sea levels"), không phải giảm ("decrease").',
    },
    {
      id: 'ta0145-d1-q40',
      section: 'Đọc hiểu',
      passageId: 'd1-warming',
      passageTitle: 'Đọc hiểu · Global Warming (Câu 34–40)',
      passage: PASSAGE_GLOBAL_WARMING,
      prompt: 'What is the likely outcome for low-lying coastal regions and small island nations due to global warming?',
      options: [
        'These regions will experience reduced rainfall and droughts.',
        'The temperatures in these regions will decrease gradually.',
        'They will face an increased risk of flooding and displacement of people.',
        'The agricultural sector in these regions will become more productive.',
      ],
      correctIndex: 2,
      explanationVi: 'Đoạn 3 nêu rõ các vùng ven biển thấp và quốc đảo đối mặt nguy cơ lũ lụt nặng và di dời hàng triệu người.',
    },
  ],
};
