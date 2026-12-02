import type { ExamPracticeSet } from '../lexiCoursesData';

const PASSAGE_TUTOR = `WANT TO BE A TUTOR?
Do you enjoy teaching? We're looking for tutors to join our team! If you like helping others learn, we want to hear from you!
Your job will involve assisting students (10) _____ their studies.
No formal experience needed.
Training will be provided, so don't worry if you haven't tutored before.
(11) _____ working hours available.
We welcome anyone with a passion for teaching!
Please contact us for more details on how (12) _____.
Email: abcxyz@web.mail
Address: 100 Olden Street, Ballack Clava`;

const PASSAGE_SPEAKING_COMP = `ANNOUNCEMENT OF ENGLISH SPEAKING COMPETITION
The school youth union would like to announce:
We (13) _____ an English Speaking Competition in a couple of weeks to help boost your confidence in speaking English.
We encourage all students (14) _____ in improving their English speaking skills to take part in this exciting contest!
It's a fun opportunity to refine your speaking abilities and express your ideas confidently. (15) _____, you will build your self-assurance in using English.
Get ready to share your thoughts and enjoy the friendly atmosphere.
Keep an eye out for more details on how to participate!`;

const PASSAGE_AFTER_SCHOOL = `EXPLORING PATHS AFTER SCHOOL
Finishing high school is a big step (18) _____. There are various paths to choose from after leaving school, and each one offers unique opportunities.
Some students decide to continue (19) _____ at universities. Universities have many subjects to learn, like science, art, or business. They offer degrees that can lead to exciting careers. This option allows students to dive deeper into subjects they are passionate about.
For others, vocational training is a great choice. Vocational training focuses on specific skills that are important in jobs like mechanics, cooking, or healthcare. It gives practical knowledge and (20) _____.
Another option is (21) _____. These colleges offer courses that are practical and also give the chance to move to bigger universities later. They are a good starting point for many students.
Apprenticeships are great for those who like to learn while working. This option gives hands-on experience in fields such as engineering, culinary arts, or information technology. It not only facilitates the acquisition of comprehensive knowledge and advanced skills but also enables individuals to gain valuable experience and (22) _____.
In recent times, online courses have become very popular. These courses offer flexibility (23) _____. They cover a wide range of subjects and give access to education no matter where someone lives.
In conclusion, there are many paths available after finishing school. Each path has its advantages and can lead to a bright future. It's important for school leavers to explore these options and choose the one that suits them best.`;

const PASSAGE_ASEAN = `In order to advance political and economic cooperation as (24) _____ as regional stability, in 1967, Indonesia, Malaysia, the Philippines, Singapore, and Thailand founded the Association of Southeast Asian Nations (ASEAN). (25) _____ gaining its independence from the United Kingdom in 1984, Brunei joined. Vietnam became ASEAN’s seventh member in 1995. In July 1997, as ASEAN celebrated its 30th anniversary, Laos and Myanmar were granted full membership. In 1999, Cambodia joined ASEAN as its tenth member.

The ASEAN Declaration in 1967, considered ASEAN’s founding document, formalized the principles of peace and cooperation to (26) _____ ASEAN is dedicated. The ASEAN Charter entered into (27) _____ on 15 December 2008. With the entry into force of the ASEAN Charter, ASEAN established its legal identity as an international organization and (28) _____ a major step in its community-building process.
(Adapted from asean.org/the-founding-of-asean)`;

const PASSAGE_CLIMATE_EPA = `Global warming is a phenomenon that refers to the long-term increase in Earth’s average temperature. <u>It</u> is primarily caused by the accumulation of greenhouse gases in the atmosphere, such as carbon dioxide and methane. These gases act like a blanket, trapping heat from the sun and preventing it from escaping back into space. As a result, the Earth's temperature gradually rises, leading to a range of environmental and climatic changes.

The main contributors to global warming are human activities. The burning of fossil fuels, such as coal, oil, and gas, for energy production and transportation, releases large amounts of carbon dioxide into the atmosphere. Deforestation, which involves the clearing of forests for various purposes, also adds to the problem. Trees play a crucial role in absorbing carbon dioxide through photosynthesis, so when forests are destroyed, there are fewer natural mechanisms to remove these greenhouse gases from the atmosphere.

The consequences of global warming are wide-ranging and can be seen around the world. Rising temperatures lead to the melting of ice caps and glaciers, resulting in a rise in sea levels. This poses a <u>notable</u> threat to coastal areas and low-lying regions, increasing the risk of flooding and the loss of land. Extreme weather events, such as hurricanes, droughts, and heatwaves, are becoming more frequent and severe, causing damage to infrastructure, agriculture, and human lives. Furthermore, global warming disrupts ecosystems and biodiversity, endangering many plant and animal species.
(Adapted from epa.gov/climatechange-science/basics-climate-change)`;

const PASSAGE_COSTS_WARMING = `The costs and <u>benefits</u> of global warming will vary greatly from area to area. For moderate climate change, the balance can be difficult to assess. But the larger the change in climate, the more negative the consequences will become. Global warming will probably make life harder, not easier, for most people. <u>This</u> is mainly because we have already built enormous infrastructure based on the climate we now have.

People in some temperate zones may benefit from milder winters, more abundant rainfall, and expanding crop production zones. But people in other areas will suffer from increased heat waves, coastal erosion, rising sea level, more <u>erratic</u> rainfall, and droughts.

The crops, natural vegetation, and domesticated and wild animals (including seafood) that sustain people in a given area may be unable to adapt to local or regional changes in climate. The ranges of diseases and insect pests that are limited by temperature may expand, if other environmental conditions are also favourable.

In its summary report on the impacts of climate change, the Intergovernmental Panel on Climate Change stated, "Taken as a whole, the range of published evidence indicates that the net damage costs of climate change are likely to be significant and to increase over time.”`;

export const examTa0145De03: ExamPracticeSet = {
  id: 'ta0145-de-03',
  title: 'TA0145 · Đề số 03 (Lớp 11 HKI)',
  subtitle: 'ASEAN, hướng nghiệp sau THPT, danh động từ & đọc hiểu biến đổi khí hậu',
  sourceLabel: 'TA0145 · FlashStudy',
  category: 'thpt11',
  level: 'Lớp 11 · B1–B2',
  durationMinutes: 45,
  questions: [
    {
      id: 'ta0145-d3-q1',
      section: 'Phát âm',
      prompt: 'Chọn từ có phần gạch chân phát âm khác với các từ còn lại:',
      options: ['wi<u>th</u>', '<u>th</u>ink', '<u>th</u>rough', '<u>th</u>row'],
      correctIndex: 0,
      explanationVi: '"with" phát âm âm "th" hữu thanh /ð/; các từ còn lại (think, through, throw) phát âm vô thanh /θ/.',
    },
    {
      id: 'ta0145-d3-q2',
      section: 'Phát âm',
      prompt: 'Chọn từ có phần gạch chân phát âm khác với các từ còn lại:',
      options: ['<u>c</u>ombine', '<u>c</u>urrent', '<u>c</u>arbon', '<u>c</u>ertain'],
      correctIndex: 3,
      explanationVi: '"certain" có chữ "c" phát âm là /s/; các từ còn lại (combine, current, carbon) phát âm là /k/.',
    },
    {
      id: 'ta0145-d3-q3',
      section: 'Trọng âm',
      prompt: 'Chọn từ có vị trí trọng âm khác với các từ còn lại:',
      options: ['farming', 'planet', 'methane', 'amount'],
      correctIndex: 3,
      explanationVi: '"amount" nhấn âm 2 (/əˈmaʊnt/); các từ còn lại (farming, planet, methane) nhấn âm 1.',
    },
    {
      id: 'ta0145-d3-q4',
      section: 'Trọng âm',
      prompt: 'Chọn từ có vị trí trọng âm khác với các từ còn lại:',
      options: ['allow', 'increase', 'question', 'release'],
      correctIndex: 2,
      explanationVi: '"question" nhấn âm 1 (/ˈkwestʃən/); các từ còn lại (allow, increase [động từ], release) nhấn âm 2.',
    },
    {
      id: 'ta0145-d3-q5',
      section: 'Từ vựng',
      prompt: 'One of the best ways to reduce greenhouse gas ________ is using renewable energy.',
      options: ['emission', 'production', 'action', 'preservation'],
      correctIndex: 0,
      explanationVi: '"greenhouse gas emission" = sự phát thải khí nhà kính.',
    },
    {
      id: 'ta0145-d3-q6',
      section: 'Ngữ pháp',
      prompt: "I don't know that ________ farm animals is one of the main causes of the greenhouse effect.",
      options: ['raised', 'to raise', 'raise', 'raising'],
      correctIndex: 3,
      explanationVi: 'Danh động từ "raising" làm chủ ngữ trong mệnh đề "that raising farm animals is...".',
    },
    {
      id: 'ta0145-d3-q7',
      section: 'Từ vựng',
      prompt: 'The manager’s ________ skills decide the way an organization works and grows.',
      options: ['communication', 'teamwork', 'apprenticeship', 'leadership'],
      correctIndex: 3,
      explanationVi: '"leadership skills" = kỹ năng lãnh đạo của người quản lý.',
    },
    {
      id: 'ta0145-d3-q8',
      section: 'Ngữ pháp',
      prompt: 'I enjoy ________ to classical music.',
      options: ['listening', 'to listen', 'listens', 'listen'],
      correctIndex: 0,
      explanationVi: 'Sau động từ "enjoy" dùng V-ing: "enjoy listening".',
    },
    {
      id: 'ta0145-d3-q9',
      section: 'Ngữ pháp',
      prompt: 'Does the city government intend ________ anything about pollution?',
      options: ['do', 'to do', 'doing', 'did'],
      correctIndex: 1,
      explanationVi: 'Cấu trúc "intend + to V" = dự định làm gì.',
    },
    {
      id: 'ta0145-d3-q10',
      section: 'Đọc điền từ',
      passageId: 'd3-tutor',
      passageTitle: 'Thông báo · Want To Be A Tutor? (Câu 10–12)',
      passage: PASSAGE_TUTOR,
      prompt: 'Chọn đáp án đúng cho chỗ trống (10): "assisting students (10) _____ their studies."',
      options: ['with', 'of', 'for', 'in'],
      correctIndex: 0,
      explanationVi: 'Cấu trúc chuẩn: "assist somebody with something" = hỗ trợ ai việc gì.',
    },
    {
      id: 'ta0145-d3-q11',
      section: 'Đọc điền từ',
      passageId: 'd3-tutor',
      passageTitle: 'Thông báo · Want To Be A Tutor? (Câu 10–12)',
      passage: PASSAGE_TUTOR,
      prompt: 'Chọn đáp án đúng cho chỗ trống (11): "(11) _____ working hours available."',
      options: ['Flexibility', 'Flexible', 'Flexibly', 'Inflexible'],
      correctIndex: 1,
      explanationVi: 'Cần tính từ "Flexible" (linh hoạt) bổ nghĩa cho cụm danh từ "working hours".',
    },
    {
      id: 'ta0145-d3-q12',
      section: 'Đọc điền từ',
      passageId: 'd3-tutor',
      passageTitle: 'Thông báo · Want To Be A Tutor? (Câu 10–12)',
      passage: PASSAGE_TUTOR,
      prompt: 'Chọn đáp án đúng cho chỗ trống (12): "...more details on how (12) _____."',
      options: ['applying', 'will apply', 'apply', 'to apply'],
      correctIndex: 3,
      explanationVi: 'Sau từ để hỏi "how" dùng "to V": "how to apply" (cách thức ứng tuyển).',
    },
    {
      id: 'ta0145-d3-q13',
      section: 'Đọc điền từ',
      passageId: 'd3-speaking',
      passageTitle: 'Thông báo · English Speaking Competition (Câu 13–15)',
      passage: PASSAGE_SPEAKING_COMP,
      prompt: 'Chọn đáp án đúng cho chỗ trống (13): "We (13) _____ an English Speaking Competition in a couple of weeks..."',
      options: ['are hosting', 'have hosted', 'host', 'will host'],
      correctIndex: 0,
      explanationVi: 'Thì Hiện tại tiếp diễn "are hosting" dùng cho sự kiện đã được lên lịch chắc chắn trong tương lai gần ("in a couple of weeks").',
    },
    {
      id: 'ta0145-d3-q14',
      section: 'Đọc điền từ',
      passageId: 'd3-speaking',
      passageTitle: 'Thông báo · English Speaking Competition (Câu 13–15)',
      passage: PASSAGE_SPEAKING_COMP,
      prompt: 'Chọn đáp án đúng cho chỗ trống (14): "We encourage all students (14) _____ in improving their English speaking skills..."',
      options: ['interest', 'interesting', 'interested', 'interests'],
      correctIndex: 2,
      explanationVi: 'Rút gọn mệnh đề quan hệ bị động: "students (who are) interested in...".',
    },
    {
      id: 'ta0145-d3-q15',
      section: 'Đọc điền từ',
      passageId: 'd3-speaking',
      passageTitle: 'Thông báo · English Speaking Competition (Câu 13–15)',
      passage: PASSAGE_SPEAKING_COMP,
      prompt: 'Chọn đáp án đúng cho chỗ trống (15): "(15) _____, you will build your self-assurance..."',
      options: ['However', 'Though', 'Therefore', 'In addition to'],
      correctIndex: 2,
      explanationVi: '"Therefore" (Do đó / Vì vậy) nối kết quả hợp lý và đứng trước dấu phẩy ("In addition to" phải đi với cụm danh từ).',
    },
    {
      id: 'ta0145-d3-q16',
      section: 'Sắp xếp câu',
      prompt: `Sắp xếp các câu sau thành đoạn văn hoàn chỉnh:
a. Finally, difficulties in communication and forming genuine connections due to social media and technology dependence are common among teens.
b. Additionally, cyberbullying and online harassment present significant challenges in the digital age.
c. Teens often face various social challenges.
d. Firstly, peer pressure can lead to risky behaviors such as substance abuse, smoking, or involvement in harmful activities.
e. Moreover, mental health issues, including anxiety and depression, are prevalent among teenagers due to academic stress or social pressures.`,
      options: [
        'd – e – b – a – c',
        'c – d – e – b – a',
        'd – b – e – a – c',
        'c – d – b – e – a',
      ],
      correctIndex: 1,
      explanationVi: 'Câu chủ đề (c) -> Firstly (d) -> Moreover (e) -> Additionally (b) -> Finally (a).',
    },
    {
      id: 'ta0145-d3-q17',
      section: 'Sắp xếp câu',
      prompt: `Sắp xếp các câu sau thành bức thư hoàn chỉnh:
a. Also, when we do chores like sweeping or washing dishes, we're moving our bodies, which is good for our health.
b. Dear Mike, I hope you are well! I've been thinking about why it’s important for children to share the household chores with their parents.
c. Sharing the household chores is really a good way to help us have more time to do fun things together.
d. Firstly, it helps keep our home tidy and clean, making it a nicer place to live.
e. Additionally, children learn to be responsible and take care of our things when they help with tasks at home.
f. Best wishes.`,
      options: [
        'b-c-a-e-d-f',
        'b-d-a-e-c-f',
        'b-a-d-e-c-f',
        'b-e-d-a-c-f',
      ],
      correctIndex: 1,
      explanationVi: 'Mở thư (b) -> Firstly (d) -> Also (a) -> Additionally (e) -> Kết ý chung (c) -> Chào kết thư (f).',
    },
    {
      id: 'ta0145-d3-q18',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (18): "Finishing high school is a big step (18) _____."',
      options: [
        'that open many doors for young people',
        'opening many doors for young people',
        'what opens many doors for young people',
        'opens many doors for young people',
      ],
      correctIndex: 1,
      explanationVi: 'Rút gọn mệnh đề quan hệ chủ động bằng V-ing: "opening many doors..." ("that open" sai chia động từ vì "a big step" số ít).',
    },
    {
      id: 'ta0145-d3-q19',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (19): "Some students decide to continue (19) _____ at universities."',
      options: ['its studies', 'this studies', 'their studies', 'his studies'],
      correctIndex: 2,
      explanationVi: 'Chủ ngữ "Some students" số nhiều nên dùng "their studies".',
    },
    {
      id: 'ta0145-d3-q20',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (20): "It gives practical knowledge and (20) _____."',
      options: [
        'preparation students to swiftly enter the job market.',
        'preparing students for immediate employment',
        'promptly prepare students for the workforce.',
        'prepares students for work right away',
      ],
      correctIndex: 3,
      explanationVi: 'Cấu trúc song song với động từ chia ngôi 3 số ít "gives": "It gives ... and prepares...".',
    },
    {
      id: 'ta0145-d3-q21',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (21): "Another option is (21) _____."',
      options: [
        'enrol in community college',
        'enrolling in community college',
        'enrolled in community college',
        'to enrol in community college',
      ],
      correctIndex: 1,
      explanationVi: 'Dùng danh động từ (gerund) "enrolling in community college" làm bổ ngữ cho chủ ngữ "Another option".',
    },
    {
      id: 'ta0145-d3-q22',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (22): "...gain valuable experience and (22) _____."',
      options: [
        'a sustainable income simultaneously',
        'a simultaneously sustainable income',
        'a sustainable income simultaneous',
        'an income sustainable simultaneously',
      ],
      correctIndex: 1,
      explanationVi: 'Trật tự cụm danh từ chuẩn: mạo từ "a" + trạng từ "simultaneously" + tính từ "sustainable" + danh từ "income".',
    },
    {
      id: 'ta0145-d3-q23',
      section: 'Đọc điền từ',
      passageId: 'd3-paths',
      passageTitle: 'Đọc điền đoạn văn · Exploring Paths After School (Câu 18–23)',
      passage: PASSAGE_AFTER_SCHOOL,
      prompt: 'Chọn đáp án đúng cho chỗ trống (23): "These courses offer flexibility (23) _____."',
      options: [
        'as students can study from home',
        'though students can study from home',
        'because of students can study from home',
        'if students can study from home',
      ],
      correctIndex: 0,
      explanationVi: '"as" (= bởi vì) nối với một mệnh đề đầy đủ "students can study from home".',
    },
    {
      id: 'ta0145-d3-q24',
      section: 'Đọc điền từ',
      passageId: 'd3-asean',
      passageTitle: 'Đọc điền từ · Thành lập ASEAN (Câu 24–28)',
      passage: PASSAGE_ASEAN,
      prompt: 'Chọn từ điền vào chỗ trống (24): "...political and economic cooperation as (24) _____ as regional stability..."',
      options: ['soon', 'long', 'well', 'far'],
      correctIndex: 2,
      explanationVi: 'Cụm liên từ: "as well as" = cũng như là.',
    },
    {
      id: 'ta0145-d3-q25',
      section: 'Đọc điền từ',
      passageId: 'd3-asean',
      passageTitle: 'Đọc điền từ · Thành lập ASEAN (Câu 24–28)',
      passage: PASSAGE_ASEAN,
      prompt: 'Chọn từ điền vào chỗ trống (25): "(25) _____ gaining its independence from the United Kingdom in 1984, Brunei joined."',
      options: ['Only after', 'Soon after', 'Only by', 'Soon before'],
      correctIndex: 1,
      explanationVi: '"Soon after gaining its independence..." = Ngay sau khi giành độc lập năm 1984, Brunei gia nhập ASEAN.',
    },
    {
      id: 'ta0145-d3-q26',
      section: 'Đọc điền từ',
      passageId: 'd3-asean',
      passageTitle: 'Đọc điền từ · Thành lập ASEAN (Câu 24–28)',
      passage: PASSAGE_ASEAN,
      prompt: 'Chọn từ điền vào chỗ trống (26): "...the principles of peace and cooperation to (26) _____ ASEAN is dedicated."',
      options: ['which', 'when', 'whom', 'what'],
      correctIndex: 0,
      explanationVi: 'Sau giới từ "to" chỉ vật ("principles of peace and cooperation") dùng đại từ quan hệ "which".',
    },
    {
      id: 'ta0145-d3-q27',
      section: 'Đọc điền từ',
      passageId: 'd3-asean',
      passageTitle: 'Đọc điền từ · Thành lập ASEAN (Câu 24–28)',
      passage: PASSAGE_ASEAN,
      prompt: 'Chọn từ điền vào chỗ trống (27): "The ASEAN Charter entered into (27) _____ on 15 December 2008."',
      options: ['power', 'weight', 'strength', 'force'],
      correctIndex: 3,
      explanationVi: 'Cụm pháp lý cố định: "enter into force" = chính thức có hiệu lực (câu tiếp theo cũng dùng "entry into force").',
    },
    {
      id: 'ta0145-d3-q28',
      section: 'Đọc điền từ',
      passageId: 'd3-asean',
      passageTitle: 'Đọc điền từ · Thành lập ASEAN (Câu 24–28)',
      passage: PASSAGE_ASEAN,
      prompt: 'Chọn từ điền vào chỗ trống (28): "...and (28) _____ a major step in its community-building process."',
      options: ['made', 'did', 'took', 'brought'],
      correctIndex: 2,
      explanationVi: 'Collocation chuẩn: "take a major step" = thực hiện một bước tiến lớn.',
    },
    {
      id: 'ta0145-d3-q29',
      section: 'Đọc hiểu',
      passageId: 'd3-epa',
      passageTitle: 'Đọc hiểu · Nguyên nhân & Hậu quả Nóng lên toàn cầu (Câu 29–33)',
      passage: PASSAGE_CLIMATE_EPA,
      prompt: 'Which of the following titles best represents the passage?',
      options: [
        'The Effects of Global Warming on Human Health',
        'The Causes and Consequences of Climate Change',
        'Steps to Mitigate Environmental Pollution',
        'Getting to Know Global Warming',
      ],
      correctIndex: 1,
      explanationVi: 'Đoạn 1–2 nêu nguyên nhân (human activities, fossil fuels, deforestation) và đoạn 3 nêu hậu quả -> "The Causes and Consequences of Climate Change".',
    },
    {
      id: 'ta0145-d3-q30',
      section: 'Đọc hiểu',
      passageId: 'd3-epa',
      passageTitle: 'Đọc hiểu · Nguyên nhân & Hậu quả Nóng lên toàn cầu (Câu 29–33)',
      passage: PASSAGE_CLIMATE_EPA,
      prompt: 'According to the passage, what are the main contributors to global warming?',
      options: [
        'Natural occurrences and processes',
        'Solar radiation',
        'Activities carried out by humans',
        'Natural greenhouse gas emissions',
      ],
      correctIndex: 2,
      explanationVi: 'Đoạn 2 mở đầu: "The main contributors to global warming are human activities."',
    },
    {
      id: 'ta0145-d3-q31',
      section: 'Đọc hiểu',
      passageId: 'd3-epa',
      passageTitle: 'Đọc hiểu · Nguyên nhân & Hậu quả Nóng lên toàn cầu (Câu 29–33)',
      passage: PASSAGE_CLIMATE_EPA,
      prompt: 'The word "<u>It</u>" in the first paragraph refers to ________.',
      options: [
        'Global warming',
        "Earth's average temperature",
        'the long-term increase',
        'a phenomenon',
      ],
      correctIndex: 0,
      explanationVi: '"Global warming is a phenomenon... It is primarily caused by..." -> "It" thay thế cho "Global warming".',
    },
    {
      id: 'ta0145-d3-q32',
      section: 'Đọc hiểu',
      passageId: 'd3-epa',
      passageTitle: 'Đọc hiểu · Nguyên nhân & Hậu quả Nóng lên toàn cầu (Câu 29–33)',
      passage: PASSAGE_CLIMATE_EPA,
      prompt: 'The word "<u>notable</u>" in the last paragraph is closest in meaning to ________.',
      options: ['intangible', 'useless', 'negligible', 'significant'],
      correctIndex: 3,
      explanationVi: '"notable" = đáng chú ý, nghiêm trọng -> đồng nghĩa với "significant".',
    },
    {
      id: 'ta0145-d3-q33',
      section: 'Đọc hiểu',
      passageId: 'd3-epa',
      passageTitle: 'Đọc hiểu · Nguyên nhân & Hậu quả Nóng lên toàn cầu (Câu 29–33)',
      passage: PASSAGE_CLIMATE_EPA,
      prompt: 'Which of the following statements is NOT true according to the passage?',
      options: [
        'Global warming is primarily caused by the accumulation of greenhouse gases.',
        'Deforestation contributes to global warming by releasing carbon dioxide.',
        'Rising temperatures lead to a decrease in sea levels.',
        'Human activities, such as burning fossil fuels, contribute to global warming.',
      ],
      correctIndex: 2,
      explanationVi: 'Đoạn 3 nêu nhiệt độ tăng gây băng tan dẫn đến mực nước biển TĂNG ("a rise in sea levels"), không phải giảm ("decrease").',
    },
    {
      id: 'ta0145-d3-q34',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'What is the main idea of the passage?',
      options: [
        'Environment pollution is real.',
        'Reasons why low-lying areas are flooded.',
        'Solutions to global warming.',
        'Reasons why global warming is a problem.',
      ],
      correctIndex: 3,
      explanationVi: 'Bài phân tích vì sao nóng lên toàn cầu làm cuộc sống đa số con người khó khăn hơn và gây tổn thất lớn.',
    },
    {
      id: 'ta0145-d3-q35',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'Which of the following is TRUE as the result of global warming?',
      options: [
        'All people suffer from global warming.',
        'All people benefit from global warming.',
        'Life is more difficult for the majority of people.',
        'Life is easier for most people.',
      ],
      correctIndex: 2,
      explanationVi: 'Đoạn 1: "Global warming will probably make life harder, not easier, for most people".',
    },
    {
      id: 'ta0145-d3-q36',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'In paragraph 1, the word “<u>this</u>” refers to ____.',
      options: [
        'harder life as a result of global warming',
        'easier life as a result of global warming',
        'climate change on global scale',
        'flood in low-lying areas',
      ],
      correctIndex: 0,
      explanationVi: '"Global warming will probably make life harder... This is mainly because..." -> "This" chỉ việc cuộc sống khó khăn hơn do nóng lên toàn cầu.',
    },
    {
      id: 'ta0145-d3-q37',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'In paragraph 1, the word “<u>benefits</u>” is opposite in meaning to ____.',
      options: ['advantages', 'disadvantages', 'sufferings', 'evidences'],
      correctIndex: 1,
      explanationVi: '"benefits" (lợi ích) >< "disadvantages" (bất lợi, tác hại).',
    },
    {
      id: 'ta0145-d3-q38',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'In paragraph 2, the word “<u>erratic</u>” is closest in meaning to ____.',
      options: ['predictable', 'unpredictable', 'changeable', 'unchangeable'],
      correctIndex: 1,
      explanationVi: '"erratic" (thất thường, bất ổn) đồng nghĩa gần nhất với "unpredictable" (khó đoán trước).',
    },
    {
      id: 'ta0145-d3-q39',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'According to the passage, all of the following are the results of global warming EXCEPT ____.',
      options: [
        'higher temperature',
        'coastal erosion',
        'increasing sea level',
        'stable rainfall',
      ],
      correctIndex: 3,
      explanationVi: 'Bài nhắc tới "more erratic rainfall" (lượng mưa thất thường hơn), không phải "stable rainfall" (mưa ổn định).',
    },
    {
      id: 'ta0145-d3-q40',
      section: 'Đọc hiểu',
      passageId: 'd3-costs',
      passageTitle: 'Đọc hiểu · Costs and Benefits of Global Warming (Câu 34–40)',
      passage: PASSAGE_COSTS_WARMING,
      prompt: 'What may happen to diseases and insect pests as a result of global warming?',
      options: [
        'They will become extinct.',
        'They will increase in number.',
        'They will not harm our planet.',
        'They will be under good control.',
      ],
      correctIndex: 1,
      explanationVi: 'Đoạn 3: "The ranges of diseases and insect pests ... may expand" -> phạm vi/số lượng dịch bệnh và sâu bọ có thể gia tăng.',
    },
  ],
};
