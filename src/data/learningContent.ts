export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export interface DictionaryEntry {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  level: CefrLevel;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  collocations: string[];
  vnTrapNote?: string;
}

export interface ShadowingPassage {
  id: string;
  title: string;
  level: CefrLevel;
  focusTag: string;
  sentences: Array<{
    id: string;
    text: string;
    ipaHint: string;
    viMeaning: string;
    phoneticFocus: string;
  }>;
}

export interface ErrorDetectiveItem {
  id: string;
  level: CefrLevel;
  category: string;
  promptSentence: string;
  tokens: string[];
  wrongTokenIndex: number;
  correction: string;
  correctedSentence: string;
  explanationVi: string;
}

export interface SentenceOrderItem {
  id: string;
  level: CefrLevel;
  topic: string;
  viHint: string;
  targetSentence: string;
  words: string[];
}

export interface VocabPairItem {
  id: string;
  level: CefrLevel;
  english: string;
  ipa: string;
  vietnamese: string;
}

export interface PlacementQuestion {
  id: string;
  levelWeight: number;
  skill: 'grammar' | 'vocabulary' | 'error_detection' | 'collocation';
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export const DICTIONARY_ENTRIES: DictionaryEntry[] = [
  {
    id: 'dict-latte',
    word: 'latte',
    ipa: '/ˈlɑː.teɪ/',
    pos: 'noun',
    level: 'A2',
    meaningVi: 'cà phê sữa nóng/đá kiểu Ý (espresso pha nhiều sữa)',
    exampleEn: 'Could I get an iced oat latte, please?',
    exampleVi: 'Cho tôi một ly latte sữa yến mạch đá nhé?',
    collocations: ['iced latte', 'oat milk latte', 'a medium latte'],
    vnTrapNote: 'Phát âm /ˈlɑː.teɪ/ (âm cuối "tê"), không đọc là "lát-tờ".',
  },
  {
    id: 'dict-for-here',
    word: 'for here',
    ipa: '/fɔːr hɪər/',
    pos: 'phrase',
    level: 'A2',
    meaningVi: 'dùng tại quán (trái nghĩa với to go / takeaway)',
    exampleEn: 'Will that be for here or to go?',
    exampleVi: 'Quý khách dùng tại quán hay mang đi ạ?',
    collocations: ['for here or to go', 'have it for here'],
    vnTrapNote: 'Người Việt hay dịch sát thành "drink in here"; tự nhiên nhất là "for here".',
  },
  {
    id: 'dict-recommend',
    word: 'recommend',
    ipa: '/ˌrek.əˈmend/',
    pos: 'verb',
    level: 'B1',
    meaningVi: 'gợi ý, đề xuất, giới thiệu',
    exampleEn: 'What drink would you recommend today?',
    exampleVi: 'Hôm nay bạn gợi ý món nước nào ngon?',
    collocations: ['recommend something', 'recommend doing', 'highly recommend'],
    vnTrapNote: 'Không dùng "recommend me something"; đúng là "recommend something to me".',
  },
  {
    id: 'dict-actually',
    word: 'actually',
    ipa: '/ˈæk.tʃu.ə.li/',
    pos: 'adverb',
    level: 'A2',
    meaningVi: 'thực ra, thật ra (dùng để sửa nhẹ hoặc làm rõ ý)',
    exampleEn: 'Actually, I would prefer almond milk instead.',
    exampleVi: 'Thật ra tôi thích sữa hạnh nhân hơn.',
    collocations: ['actually prefer', 'well actually'],
    vnTrapNote: 'Đọc rõ 3-4 âm tiết /ˈæk.tʃu.ə.li/, tránh nuốt âm /tʃ/.',
  },
  {
    id: 'dict-intersection',
    word: 'intersection',
    ipa: '/ˌɪn.təˈsek.ʃən/',
    pos: 'noun',
    level: 'B1',
    meaningVi: 'ngã tư, giao lộ',
    exampleEn: 'Turn left at the next intersection.',
    exampleVi: 'Rẽ trái ở ngã tư tiếp theo.',
    collocations: ['at the intersection', 'busy intersection'],
  },
  {
    id: 'dict-straight',
    word: 'straight',
    ipa: '/streɪt/',
    pos: 'adverb / adj',
    level: 'A2',
    meaningVi: 'thẳng (đi thẳng, thẳng thắn)',
    exampleEn: 'Walk straight ahead for two blocks.',
    exampleVi: 'Đi thẳng về phía trước hai dãy nhà.',
    collocations: ['go straight ahead', 'straight down the street'],
    vnTrapNote: 'Không dùng "go straightly"; "straight" vừa là tính từ vừa là trạng từ.',
  },
  {
    id: 'dict-hypothesis',
    word: 'hypothesis',
    ipa: '/haɪˈpɒθ.ə.sɪs/',
    pos: 'noun',
    level: 'B2',
    meaningVi: 'giả thuyết khoa học (chờ kiểm chứng bằng thực nghiệm)',
    exampleEn: 'Our filtration test confirmed the initial hypothesis.',
    exampleVi: 'Thí nghiệm lọc nước đã xác nhận giả thuyết ban đầu.',
    collocations: ['test a hypothesis', 'support a hypothesis', 'initial hypothesis'],
    vnTrapNote: 'Chú ý âm "th" vô thanh /θ/ ở giữa từ.',
  },
  {
    id: 'dict-prototype',
    word: 'prototype',
    ipa: '/ˈprəʊ.tə.taɪp/',
    pos: 'noun',
    level: 'B2',
    meaningVi: 'mẫu thử nghiệm đầu tiên, nguyên mẫu kỹ thuật',
    exampleEn: 'We built a solar water filter prototype for the science fair.',
    exampleVi: 'Nhóm mình đã chế tạo nguyên mẫu máy lọc nước năng lượng mặt trời cho hội thi KHKT.',
    collocations: ['build a prototype', 'working prototype', 'test a prototype'],
  },
  {
    id: 'dict-efficiency',
    word: 'efficiency',
    ipa: '/ɪˈfɪʃ.ən.si/',
    pos: 'noun',
    level: 'B2',
    meaningVi: 'hiệu suất, hiệu quả vận hành',
    exampleEn: 'Activated charcoal improved filtration efficiency by 30%.',
    exampleVi: 'Than hoạt tính giúp tăng hiệu suất lọc lên 30%.',
    collocations: ['improve efficiency', 'energy efficiency', 'high efficiency'],
  },
  {
    id: 'dict-mentorship',
    word: 'mentorship',
    ipa: '/ˈmen.tɔː.ʃɪp/',
    pos: 'noun',
    level: 'B2',
    meaningVi: 'sự cố vấn, hướng dẫn tận tình từ người đi trước',
    exampleEn: 'Her mentorship gave me the confidence to speak in public.',
    exampleVi: 'Sự cố vấn của cô ấy giúp tôi tự tin nói trước đám đông.',
    collocations: ['under someone’s mentorship', 'peer mentorship'],
  },
  {
    id: 'dict-resilient',
    word: 'resilient',
    ipa: '/rɪˈzɪl.i.ənt/',
    pos: 'adjective',
    level: 'C1',
    meaningVi: 'kiên cường, nhanh phục hồi sau khó khăn',
    exampleEn: 'Learners become more resilient when feedback is constructive.',
    exampleVi: 'Người học trở nên kiên cường hơn khi nhận phản hồi mang tính xây dựng.',
    collocations: ['emotionally resilient', 'resilient mindset'],
  },
  {
    id: 'dict-equitable',
    word: 'equitable',
    ipa: '/ˈek.wɪ.tə.bəl/',
    pos: 'adjective',
    level: 'C1',
    meaningVi: 'công bằng, hợp lý theo từng hoàn cảnh (IELTS Band 7.5+)',
    exampleEn: 'AI tutors can promote more equitable access to quality education.',
    exampleVi: 'Gia sư AI có thể thúc đẩy cơ hội tiếp cận giáo dục chất lượng một cách công bằng hơn.',
    collocations: ['equitable access', 'fair and equitable'],
  },
  {
    id: 'dict-personalized',
    word: 'personalized',
    ipa: '/ˈpɜː.sən.ə.laɪzd/',
    pos: 'adjective',
    level: 'B2',
    meaningVi: 'được cá nhân hóa theo năng lực riêng',
    exampleEn: 'Personalized pacing prevents learners from feeling overwhelmed.',
    exampleVi: 'Nhịp độ cá nhân hóa giúp người học không bị quá tải.',
    collocations: ['personalized learning', 'personalized feedback'],
  },
  {
    id: 'dict-hesitate',
    word: 'hesitate',
    ipa: '/ˈhez.ɪ.teɪt/',
    pos: 'verb',
    level: 'B1',
    meaningVi: 'ngập ngừng, do dự',
    exampleEn: 'Do not hesitate to ask if anything sounds unclear.',
    exampleVi: 'Đừng ngại hỏi nếu có điều gì chưa rõ.',
    collocations: ['hesitate to ask', 'without hesitation'],
  },
  {
    id: 'dict-delicious',
    word: 'delicious',
    ipa: '/dɪˈlɪʃ.əs/',
    pos: 'adjective',
    level: 'A2',
    meaningVi: 'ngon miệng, hấp dẫn',
    exampleEn: 'It is very delicious and refreshing!',
    exampleVi: 'Nó rất ngon và sảng khoái!',
    collocations: ['taste delicious', 'absolutely delicious'],
    vnTrapNote: 'Phải có chủ ngữ giả "It is very delicious", không nói "Is very delicious".',
  },
  {
    id: 'dict-neighborhood',
    word: 'neighborhood',
    ipa: '/ˈneɪ.bə.hʊd/',
    pos: 'noun',
    level: 'B1',
    meaningVi: 'khu phố, khu vực lân cận',
    exampleEn: 'There are several quiet cafés in this neighborhood.',
    exampleVi: 'Có vài quán cà phê yên tĩnh ở khu phố này.',
    collocations: ['quiet neighborhood', 'in the neighborhood'],
  },
  {
    id: 'dict-schedule',
    word: 'schedule',
    ipa: '/ˈʃed.juːl/',
    pos: 'noun / verb',
    level: 'B1',
    meaningVi: 'lịch trình, thời khóa biểu; lên lịch',
    exampleEn: 'Why do you ask about the schedule?',
    exampleVi: 'Sao bạn lại hỏi về lịch trình vậy?',
    collocations: ['ahead of schedule', 'tight schedule', 'study schedule'],
  },
  {
    id: 'dict-consistent',
    word: 'consistent',
    ipa: '/kənˈsɪs.tənt/',
    pos: 'adjective',
    level: 'B2',
    meaningVi: 'nhất quán, đều đặn mỗi ngày',
    exampleEn: 'Consistent daily speaking beats cramming before an exam.',
    exampleVi: 'Luyện nói đều đặn mỗi ngày hiệu quả hơn học nhồi trước kỳ thi.',
    collocations: ['consistent practice', 'consistent with'],
  },
  {
    id: 'dict-collocation',
    word: 'collocation',
    ipa: '/ˌkɒl.əˈkeɪ.ʃən/',
    pos: 'noun',
    level: 'B2',
    meaningVi: 'cụm từ đi kèm tự nhiên theo thói quen người bản xứ',
    exampleEn: 'We say "make a mistake", not "do a mistake".',
    exampleVi: 'Ta nói "make a mistake", không nói "do a mistake".',
    collocations: ['natural collocation', 'strong collocation'],
  },
  {
    id: 'dict-available',
    word: 'available',
    ipa: '/əˈveɪ.lə.bəl/',
    pos: 'adjective',
    level: 'A2',
    meaningVi: 'có sẵn, còn hàng, rảnh thời gian',
    exampleEn: 'Is hot green tea available today?',
    exampleVi: 'Hôm nay quán có trà xanh nóng không?',
    collocations: ['readily available', 'available now'],
  },
  {
    id: 'dict-grateful',
    word: 'grateful',
    ipa: '/ˈɡreɪt.fəl/',
    pos: 'adjective',
    level: 'B1',
    meaningVi: 'biết ơn, trân trọng',
    exampleEn: 'I am deeply grateful for her patient guidance.',
    exampleVi: 'Tôi vô cùng biết ơn sự chỉ dẫn kiên nhẫn của cô ấy.',
    collocations: ['grateful for', 'deeply grateful'],
    vnTrapNote: 'Chú ý viết đúng "grateful" (chữ e ở giữa), không phải "greatful".',
  },
  {
    id: 'dict-experiment',
    word: 'experiment',
    ipa: '/ɪkˈsper.ɪ.mənt/',
    pos: 'noun / verb',
    level: 'B1',
    meaningVi: 'thí nghiệm; thử nghiệm',
    exampleEn: 'We repeated the experiment three times to verify the data.',
    exampleVi: 'Chúng tôi lặp lại thí nghiệm 3 lần để kiểm chứng số liệu.',
    collocations: ['conduct an experiment', 'scientific experiment'],
  },
  {
    id: 'dict-career',
    word: 'career',
    ipa: '/kəˈrɪər/',
    pos: 'noun',
    level: 'B1',
    meaningVi: 'sự nghiệp, con đường nghề nghiệp',
    exampleEn: 'She gave practical advice on choosing a tech career.',
    exampleVi: 'Cô ấy đưa ra lời khuyên thực tế về việc chọn ngành công nghệ.',
    collocations: ['career path', 'career orientation', 'pursue a career'],
  },
  {
    id: 'dict-confidence',
    word: 'confidence',
    ipa: '/ˈkɒn.fɪ.dəns/',
    pos: 'noun',
    level: 'B1',
    meaningVi: 'sự tự tin (danh từ không đếm được)',
    exampleEn: 'Speaking out loud daily builds lasting confidence.',
    exampleVi: 'Nói thành tiếng mỗi ngày tạo nên sự tự tin bền vững.',
    collocations: ['build confidence', 'speak with confidence'],
    vnTrapNote: 'Danh từ không đếm được: không thêm "-s" thành "confidences" khi nói về sự tự tin.',
  },
];

const DICTIONARY_INDEX = new Map<string, DictionaryEntry>(
  DICTIONARY_ENTRIES.map((e) => [e.word.toLowerCase(), e])
);

const QUICK_WORD_IPA: Record<string, { ipa: string; pos: string; vi: string }> = {
  welcome: { ipa: '/ˈwel.kəm/', pos: 'verb / adj', vi: 'chào đón; được hoan nghênh' },
  order: { ipa: '/ˈɔː.dər/', pos: 'verb / noun', vi: 'đặt món, gọi món; đơn hàng' },
  coffee: { ipa: '/ˈkɒf.i/', pos: 'noun', vi: 'cà phê (danh từ không đếm được)' },
  medium: { ipa: '/ˈmiː.di.əm/', pos: 'adj / noun', vi: 'cỡ vừa; trung bình' },
  large: { ipa: '/lɑːdʒ/', pos: 'adjective', vi: 'cỡ lớn, rộng' },
  iced: { ipa: '/aɪst/', pos: 'adjective', vi: 'có đá, ướp lạnh (nhớ bật âm cuối /t/)' },
  croissant: { ipa: '/krwɑːˈsɒ̃/', pos: 'noun', vi: 'bánh sừng bò' },
  receipt: { ipa: '/rɪˈsiːt/', pos: 'noun', vi: 'hóa đơn, biên lai (chữ "p" câm!)' },
  station: { ipa: '/ˈsteɪ.ʃən/', pos: 'noun', vi: 'nhà ga, trạm dừng' },
  subway: { ipa: '/ˈsʌb.weɪ/', pos: 'noun', vi: 'tàu điện ngầm' },
  directions: { ipa: '/dəˈrek.ʃənz/', pos: 'noun', vi: 'chỉ đường, phương hướng' },
  prefer: { ipa: '/prɪˈfɜːr/', pos: 'verb', vi: 'thích hơn, ưu tiên hơn' },
  would: { ipa: '/wʊd/', pos: 'modal verb', vi: 'sẽ, muốn (lịch sự, chữ "l" câm)' },
  could: { ipa: '/kʊd/', pos: 'modal verb', vi: 'có thể (lịch sự, chữ "l" câm)' },
  please: { ipa: '/pliːz/', pos: 'adverb', vi: 'làm ơn, vui lòng (âm cuối /z/)' },
  people: { ipa: '/ˈpiː.pəl/', pos: 'noun (plural)', vi: 'mọi người (số nhiều: dùng "are", không "is")' },
  yesterday: { ipa: '/ˈjes.tə.deɪ/', pos: 'adverb', vi: 'hôm qua (dấu hiệu chia quá khứ đơn)' },
  tired: { ipa: '/taɪərd/', pos: 'adjective', vi: 'mệt mỏi (đi với to be: I am/was tired)' },
  helpful: { ipa: '/ˈhelp.fəl/', pos: 'adjective', vi: 'hữu ích, hay giúp đỡ' },
  english: { ipa: '/ˈɪŋ.ɡlɪʃ/', pos: 'noun / adj', vi: 'tiếng Anh (luôn viết hoa chữ E)' },
  study: { ipa: '/ˈstʌd.i/', pos: 'verb / noun', vi: 'học tập, nghiên cứu' },
  friend: { ipa: '/frend/', pos: 'noun', vi: 'bạn bè (âm cuối /d/)' },
  friends: { ipa: '/frendz/', pos: 'noun (plural)', vi: 'những người bạn' },
  project: { ipa: '/ˈprɒdʒ.ekt/', pos: 'noun', vi: 'dự án, đề tài' },
  science: { ipa: '/ˈsaɪ.əns/', pos: 'noun', vi: 'khoa học' },
  technology: { ipa: '/tekˈnɒl.ə.dʒi/', pos: 'noun', vi: 'công nghệ' },
  education: { ipa: '/ˌedʒ.ʊˈkeɪ.ʃən/', pos: 'noun', vi: 'giáo dục' },
  practice: { ipa: '/ˈpræk.tɪs/', pos: 'noun / verb', vi: 'luyện tập (sau practice dùng V-ing)' },
  improve: { ipa: '/ɪmˈpruːv/', pos: 'verb', vi: 'cải thiện, nâng cao' },
  mistake: { ipa: '/mɪˈsteɪk/', pos: 'noun', vi: 'lỗi sai (dùng "make a mistake")' },
};

export function lookupWordOffline(rawWord: string): DictionaryEntry {
  const cleaned = rawWord
    .toLowerCase()
    .replace(/^[^a-z]+|[^a-z]+$/g, '')
    .trim();

  const exact = DICTIONARY_INDEX.get(cleaned);
  if (exact) return exact;

  // Try singular fallback
  const singular = cleaned.endsWith('ies')
    ? `${cleaned.slice(0, -3)}y`
    : cleaned.endsWith('s') && cleaned.length > 3
      ? cleaned.slice(0, -1)
      : cleaned;
  const exactSingular = DICTIONARY_INDEX.get(singular);
  if (exactSingular) return exactSingular;

  const quick = QUICK_WORD_IPA[cleaned] ?? QUICK_WORD_IPA[singular];
  if (quick) {
    return {
      id: `quick-${cleaned}`,
      word: cleaned,
      ipa: quick.ipa,
      pos: quick.pos,
      level: 'A2',
      meaningVi: quick.vi,
      exampleEn: `Practice using "${cleaned}" in a complete natural sentence.`,
      exampleVi: `Luyện dùng từ "${cleaned}" trong một câu tiếng Anh hoàn chỉnh.`,
      collocations: [cleaned],
    };
  }

  return {
    id: `fallback-${cleaned || 'word'}`,
    word: cleaned || rawWord,
    ipa: `/${cleaned || '...'}/`,
    pos: 'vocabulary',
    level: 'B1',
    meaningVi: 'Bấm "Enrich with AI" hoặc lưu vào bộ thẻ SM-2 để ghi nhớ ngữ cảnh câu này.',
    exampleEn: `Use "${cleaned || rawWord}" naturally inside your speaking turn.`,
    exampleVi: `Sử dụng "${cleaned || rawWord}" tự nhiên trong lượt nói của bạn.`,
    collocations: cleaned ? [cleaned] : [],
  };
}

export const SHADOWING_PASSAGES: ShadowingPassage[] = [
  {
    id: 'shadow-cafe-a2',
    title: 'Café Ordering & Ending Consonants',
    level: 'A2',
    focusTag: 'Final /t/, /d/, /z/ & polite requests',
    sentences: [
      {
        id: 'sc-1',
        text: 'Hi, could I get a medium iced latte with oat milk, please?',
        ipaHint: '/haɪ kʊd aɪ ɡet ə ˈmiː.di.əm aɪst ˈlɑː.teɪ wɪð əʊt mɪlk pliːz/',
        viMeaning: 'Chào bạn, cho mình một ly latte đá cỡ vừa với sữa yến mạch nhé?',
        phoneticFocus: 'Bật rõ âm cuối /t/ trong "iced" và /z/ trong "please".',
      },
      {
        id: 'sc-2',
        text: 'I would like to have it for here, and a warm croissant too.',
        ipaHint: '/aɪ wʊd laɪk tuː hæv ɪt fɔːr hɪər ænd ə wɔːrm krwɑːˈsɒ̃ tuː/',
        viMeaning: 'Mình muốn dùng tại quán, và thêm một chiếc bánh sừng bò nóng nữa.',
        phoneticFocus: 'Nối âm nhẹ "have it" và dùng "would like" thay vì "want".',
      },
      {
        id: 'sc-3',
        text: 'Thank you so much for your help today.',
        ipaHint: '/θæŋk juː səʊ mʌtʃ fɔːr jʊər help təˈdeɪ/',
        viMeaning: 'Cảm ơn bạn rất nhiều vì sự giúp đỡ hôm nay.',
        phoneticFocus: 'Đặt đầu lưỡi giữa hai răng cho âm /θ/ trong "thank".',
      },
    ],
  },
  {
    id: 'shadow-science-b1',
    title: 'Science Fair Water Filtration Presentation',
    level: 'B1',
    focusTag: 'Past tense -ed endings & academic stress',
    sentences: [
      {
        id: 'ss-1',
        text: 'Yesterday we tested our solar water filter prototype three times.',
        ipaHint: '/ˈjes.tə.deɪ wiː ˈtes.tɪd aʊər ˈsəʊ.lər ˈwɔː.tər ˈfɪl.tər ˈprəʊ.tə.taɪp θriː taɪmz/',
        viMeaning: 'Hôm qua nhóm mình đã thử nghiệm mẫu máy lọc nước mặt trời ba lần.',
        phoneticFocus: 'Đuôi "-ed" sau /t/ đọc rõ /ɪd/ ("tested"); "times" có /z/.',
      },
      {
        id: 'ss-2',
        text: 'Activated charcoal improved filtration efficiency and removed odor.',
        ipaHint: '/ˈæk.tɪ.veɪ.tɪd ˈtʃɑː.kəʊl ɪmˈpruːvd fɪlˈtreɪ.ʃən ɪˈfɪʃ.ən.si ænd rɪˈmuːvd ˈəʊ.dər/',
        viMeaning: 'Than hoạt tính giúp cải thiện hiệu suất lọc và khử mùi.',
        phoneticFocus: 'Nhấn trọng âm âm tiết 2 trong "efficiency" và "improved".',
      },
    ],
  },
  {
    id: 'shadow-ielts-b2',
    title: 'IELTS Part 3: Equitable AI Education',
    level: 'B2',
    focusTag: 'Connected speech & Band 7.5+ rhythm',
    sentences: [
      {
        id: 'si-1',
        text: 'Personalized feedback allows learners to correct mistakes immediately.',
        ipaHint: '/ˈpɜː.sən.ə.laɪzd ˈfiːd.bæk əˈlaʊz ˈlɜː.nərz tuː kəˈrekt mɪˈsteɪks ɪˈmiː.di.ət.li/',
        viMeaning: 'Phản hồi cá nhân hóa giúp người học sửa lỗi ngay lập tức.',
        phoneticFocus: 'Đọc rõ cụm phụ âm cuối "-ts" trong "mistakes".',
      },
      {
        id: 'si-2',
        text: 'Although digital tools boost engagement, equitable access still matters.',
        ipaHint: '/ɔːlˈðəʊ ˈdɪdʒ.ɪ.təl tuːlz buːst ɪnˈɡeɪdʒ.mənt ˈek.wɪ.tə.bəl ˈæk.ses stɪl ˈmæt.ərz/',
        viMeaning: 'Dù công cụ số tăng hứng thú học tập, tiếp cận công bằng vẫn rất quan trọng.',
        phoneticFocus: 'Âm /ð/ hữu thanh ở "Although" và tránh thêm "but" ở vế sau.',
      },
    ],
  },
];

export const ERROR_DETECTIVE_ITEMS: ErrorDetectiveItem[] = [
  {
    id: 'ed-1',
    level: 'A2',
    category: 'pronoun_case_or_form_error',
    promptSentence: 'Me want to order a hot green tea.',
    tokens: ['Me', 'want', 'to', 'order', 'a', 'hot', 'green', 'tea.'],
    wrongTokenIndex: 0,
    correction: 'I',
    correctedSentence: 'I would like to order a hot green tea.',
    explanationVi: 'Đứng đầu câu làm chủ ngữ phải dùng đại từ nhân xưng "I", không dùng tân ngữ "Me".',
  },
  {
    id: 'ed-2',
    level: 'A2',
    category: 'subject_verb_agreement_error',
    promptSentence: 'There have many people waiting at the counter.',
    tokens: ['There', 'have', 'many', 'people', 'waiting', 'at', 'the', 'counter.'],
    wrongTokenIndex: 1,
    correction: 'are',
    correctedSentence: 'There are many people waiting at the counter.',
    explanationVi: 'Cấu trúc tồn tại "có..." trong tiếng Anh là "There is / There are", không dịch từ tiếng Việt sang "There have".',
  },
  {
    id: 'ed-3',
    level: 'B1',
    category: 'conjunction_or_connector_error',
    promptSentence: 'Although he was tired, but he finished the project.',
    tokens: ['Although', 'he', 'was', 'tired,', 'but', 'he', 'finished', 'the', 'project.'],
    wrongTokenIndex: 4,
    correction: '(remove "but")',
    correctedSentence: 'Although he was tired, he finished the project.',
    explanationVi: 'Trong tiếng Anh không dùng cả "Although" và "but" trong cùng một câu ghép.',
  },
  {
    id: 'ed-4',
    level: 'A2',
    category: 'missing_past_tense_marker',
    promptSentence: 'Yesterday she go to the library with me.',
    tokens: ['Yesterday', 'she', 'go', 'to', 'the', 'library', 'with', 'me.'],
    wrongTokenIndex: 2,
    correction: 'went',
    correctedSentence: 'Yesterday she went to the library with me.',
    explanationVi: 'Có trạng từ quá khứ "Yesterday" nên động từ "go" phải chia thành quá khứ bất quy tắc "went".',
  },
  {
    id: 'ed-5',
    level: 'B1',
    category: 'gerund_vs_infinitive_error',
    promptSentence: 'I really enjoy to practice English every morning.',
    tokens: ['I', 'really', 'enjoy', 'to', 'practice', 'English', 'every', 'morning.'],
    wrongTokenIndex: 3,
    correction: 'practicing (remove "to")',
    correctedSentence: 'I really enjoy practicing English every morning.',
    explanationVi: 'Sau động từ "enjoy" luôn dùng danh động từ V-ing ("enjoy practicing"), không dùng "to V".',
  },
  {
    id: 'ed-6',
    level: 'A2',
    category: 'word_order_question_inversion_error',
    promptSentence: 'How to go to the nearest subway station?',
    tokens: ['How', 'to', 'go', 'to', 'the', 'nearest', 'subway', 'station?'],
    wrongTokenIndex: 1,
    correction: 'do I',
    correctedSentence: 'How do I go to the nearest subway station?',
    explanationVi: 'Câu hỏi trực tiếp cần trợ động từ và chủ ngữ ("How do I / How can I..."), không dùng "How to...".',
  },
  {
    id: 'ed-7',
    level: 'B1',
    category: 'uncountable_noun_pluralized_or_counted',
    promptSentence: 'Thank you for giving me useful advices today.',
    tokens: ['Thank', 'you', 'for', 'giving', 'me', 'useful', 'advices', 'today.'],
    wrongTokenIndex: 6,
    correction: 'advice',
    correctedSentence: 'Thank you for giving me useful advice today.',
    explanationVi: '"advice" là danh từ không đếm được nên không bao giờ thêm "-s".',
  },
  {
    id: 'ed-8',
    level: 'B1',
    category: 'wrong_preposition_with_verb_adj_noun',
    promptSentence: 'This café is very different with the old one.',
    tokens: ['This', 'café', 'is', 'very', 'different', 'with', 'the', 'old', 'one.'],
    wrongTokenIndex: 5,
    correction: 'from',
    correctedSentence: 'This café is very different from the old one.',
    explanationVi: 'Tính từ "different" đi với giới từ "from" (hoặc "to"), không dùng "different with".',
  },
];

export const SENTENCE_ORDER_ITEMS: SentenceOrderItem[] = [
  {
    id: 'so-1',
    level: 'A2',
    topic: 'Polite Ordering',
    viHint: 'Cho tôi một ly latte đá với sữa yến mạch nhé.',
    targetSentence: 'Could I get an iced latte with oat milk, please?',
    words: ['Could', 'I', 'get', 'an', 'iced', 'latte', 'with', 'oat', 'milk,', 'please?'],
  },
  {
    id: 'so-2',
    level: 'B1',
    topic: 'Indirect Question',
    viHint: 'Bạn có thể chỉ giúp tôi trạm tàu điện ngầm gần nhất ở đâu không?',
    targetSentence: 'Could you tell me where the nearest subway station is?',
    words: ['Could', 'you', 'tell', 'me', 'where', 'the', 'nearest', 'subway', 'station', 'is?'],
  },
  {
    id: 'so-3',
    level: 'B1',
    topic: 'Science Presentation',
    viHint: 'Thí nghiệm của chúng tôi cho thấy than hoạt tính đã cải thiện độ tinh khiết của nước.',
    targetSentence: 'Our experiment showed that charcoal improved water purity.',
    words: ['Our', 'experiment', 'showed', 'that', 'charcoal', 'improved', 'water', 'purity.'],
  },
  {
    id: 'so-4',
    level: 'B2',
    topic: 'IELTS Part 2',
    viHint: 'Nếu không có sự hướng dẫn kiên nhẫn của cô ấy, tôi đã bỏ cuộc rồi.',
    targetSentence: 'Without her patient mentorship, I would have given up.',
    words: ['Without', 'her', 'patient', 'mentorship,', 'I', 'would', 'have', 'given', 'up.'],
  },
  {
    id: 'so-5',
    level: 'C1',
    topic: 'IELTS Part 3',
    viHint: 'Phản hồi cá nhân hóa giúp việc học trở nên công bằng và hiệu quả hơn.',
    targetSentence: 'Personalized feedback makes learning more equitable and effective.',
    words: ['Personalized', 'feedback', 'makes', 'learning', 'more', 'equitable', 'and', 'effective.'],
  },
];

export const VOCAB_PAIR_ITEMS: VocabPairItem[] = [
  { id: 'vp-1', level: 'A2', english: 'for here or to go', ipa: '/fɔːr hɪər ɔːr tuː ɡəʊ/', vietnamese: 'dùng tại quán hay mang đi' },
  { id: 'vp-2', level: 'A2', english: 'go straight ahead', ipa: '/ɡəʊ streɪt əˈhed/', vietnamese: 'đi thẳng về phía trước' },
  { id: 'vp-3', level: 'B1', english: 'make a mistake', ipa: '/meɪk ə mɪˈsteɪk/', vietnamese: 'mắc lỗi sai' },
  { id: 'vp-4', level: 'B1', english: 'conduct an experiment', ipa: '/kənˈdʌkt ən ɪkˈsper.ɪ.mənt/', vietnamese: 'tiến hành thí nghiệm' },
  { id: 'vp-5', level: 'B2', english: 'build confidence', ipa: '/bɪld ˈkɒn.fɪ.dəns/', vietnamese: 'xây dựng sự tự tin' },
  { id: 'vp-6', level: 'B2', english: 'test a hypothesis', ipa: '/test ə haɪˈpɒθ.ə.sɪs/', vietnamese: 'kiểm chứng giả thuyết' },
  { id: 'vp-7', level: 'B2', english: 'personalized feedback', ipa: '/ˈpɜː.sən.ə.laɪzd ˈfiːd.bæk/', vietnamese: 'phản hồi cá nhân hóa' },
  { id: 'vp-8', level: 'C1', english: 'equitable access', ipa: '/ˈek.wɪ.tə.bəl ˈæk.ses/', vietnamese: 'tiếp cận công bằng' },
];

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pq-1',
    levelWeight: 1,
    skill: 'grammar',
    question: 'Choose the natural sentence:',
    options: [
      'I very tired today.',
      'I am very tired today.',
      'Me am very tired today.',
      'I tired very today.',
    ],
    correctIndex: 1,
    explanationVi: 'Cần động từ nối "am" giữa chủ ngữ "I" và tính từ "tired".',
  },
  {
    id: 'pq-2',
    levelWeight: 1,
    skill: 'grammar',
    question: 'Yesterday, our class ______ to the science museum.',
    options: ['go', 'goes', 'went', 'going'],
    correctIndex: 2,
    explanationVi: 'Có "Yesterday" nên chia động từ quá khứ đơn "went".',
  },
  {
    id: 'pq-3',
    levelWeight: 2,
    skill: 'collocation',
    question: 'In a café, what is the most polite way to order?',
    options: [
      'Give me coffee now.',
      'I want buy a coffee.',
      'Could I get a medium iced latte, please?',
      'There have a coffee for me.',
    ],
    correctIndex: 2,
    explanationVi: '"Could I get..., please?" là mẫu câu gọi đồ lịch sự, tự nhiên nhất.',
  },
  {
    id: 'pq-4',
    levelWeight: 2,
    skill: 'error_detection',
    question: 'Which sentence is grammatically correct?',
    options: [
      'There have many students in the lab.',
      'There are many students in the lab.',
      'There has many students in the lab.',
      'Have many students in the lab.',
    ],
    correctIndex: 1,
    explanationVi: 'Danh từ số nhiều "many students" đi với "There are".',
  },
  {
    id: 'pq-5',
    levelWeight: 3,
    skill: 'grammar',
    question: 'Could you tell me where ______?',
    options: [
      'is the subway station',
      'the subway station is',
      'does the subway station is',
      'is subway station',
    ],
    correctIndex: 1,
    explanationVi: 'Trong câu hỏi gián tiếp ("Could you tell me where..."), giữ trật tự chủ ngữ trước động từ ("the subway station is").',
  },
  {
    id: 'pq-6',
    levelWeight: 3,
    skill: 'collocation',
    question: 'She avoided ______ the same pronunciation error twice.',
    options: ['make', 'to make', 'making', 'made'],
    correctIndex: 2,
    explanationVi: 'Sau "avoid" luôn dùng V-ing ("avoid making").',
  },
  {
    id: 'pq-7',
    levelWeight: 4,
    skill: 'grammar',
    question: '______ the prototype failed twice, the team stayed motivated.',
    options: ['Although', 'Despite of', 'Because so', 'Even'],
    correctIndex: 0,
    explanationVi: '"Although" đứng trước một mệnh đề đầy đủ (S + V) và không kèm "but".',
  },
  {
    id: 'pq-8',
    levelWeight: 4,
    skill: 'vocabulary',
    question: 'Select the best academic noun: "Charcoal improved the ______ of our water filter."',
    options: ['efficient', 'efficiency', 'efficiently', 'effected'],
    correctIndex: 1,
    explanationVi: 'Sau mạo từ "the" cần danh từ "efficiency" (hiệu suất).',
  },
  {
    id: 'pq-9',
    levelWeight: 5,
    skill: 'grammar',
    question: 'If I ______ more time yesterday, I would have reviewed my notes again.',
    options: ['had', 'have had', 'had had', 'would have'],
    correctIndex: 2,
    explanationVi: 'Câu điều kiện loại 3 diễn tả giả thiết trái với quá khứ: If + S + had V3.',
  },
  {
    id: 'pq-10',
    levelWeight: 5,
    skill: 'vocabulary',
    question: 'In IELTS Part 3, which phrase best expresses fair learning opportunities for all regions?',
    options: [
      'equitable access to education',
      'cheaply study way',
      'sameful chance in study',
      'much informations for school',
    ],
    correctIndex: 0,
    explanationVi: '"equitable access to education" là cụm collocation chuẩn Band 7.5+.',
  },
];

export interface RoadmapLessonNode {
  id: string;
  title: string;
  subtitle: string;
  kind: 'roleplay' | 'pronounce' | 'vocab' | 'quiz';
  scenarioId?: string;
  xpReward: number;
  targetWords: string[];
}

export interface RoadmapUnit {
  id: string;
  unitNumber: number;
  title: string;
  description: string;
  cefrBand: string;
  nodes: RoadmapLessonNode[];
}

export const ROADMAP_UNITS: RoadmapUnit[] = [
  {
    id: 'unit-1-daily',
    unitNumber: 1,
    title: 'Daily Survival & Polite Requests',
    description: 'Làm chủ giao tiếp quán cà phê, hỏi đường và sửa bẫy dịch Việt-Anh cơ bản.',
    cefrBand: 'A2–B1',
    nodes: [
      {
        id: 'node-u1-cafe',
        title: 'Ordering at a Cozy Café',
        subtitle: '3D Roleplay với Liam · Could I get..., for here or to go',
        kind: 'roleplay',
        scenarioId: 'daily_ordering_food',
        xpReward: 30,
        targetWords: ['latte', 'for here', 'iced', 'recommend'],
      },
      {
        id: 'node-u1-pronounce',
        title: 'Ending Sounds /t, d, z/',
        subtitle: 'Pronounce Lab · Chống nuốt âm cuối của người Việt',
        kind: 'pronounce',
        xpReward: 20,
        targetWords: ['iced', 'please', 'croissant'],
      },
      {
        id: 'node-u1-directions',
        title: 'Asking for Directions Downtown',
        subtitle: '3D Roleplay với Maya · Indirect questions & landmarks',
        kind: 'roleplay',
        scenarioId: 'daily_asking_directions',
        xpReward: 30,
        targetWords: ['intersection', 'straight', 'neighborhood'],
      },
      {
        id: 'node-u1-vocab',
        title: 'Unit 1 Checkpoint Drill',
        subtitle: 'Games Hub · Error Detective & Sentence Order',
        kind: 'quiz',
        xpReward: 25,
        targetWords: ['actually', 'available'],
      },
    ],
  },
  {
    id: 'unit-2-school',
    unitNumber: 2,
    title: 'High School Projects & Career',
    description: 'Thảo luận đề tài KHKT, chia thì quá khứ chính xác và phỏng vấn định hướng.',
    cefrBand: 'B1–B2',
    nodes: [
      {
        id: 'node-u2-science',
        title: 'Science Fair Water Filtration',
        subtitle: '3D Roleplay với Carter · Past tense -ed & academic clarity',
        kind: 'roleplay',
        scenarioId: 'school_science_project',
        xpReward: 35,
        targetWords: ['prototype', 'hypothesis', 'efficiency', 'experiment'],
      },
      {
        id: 'node-u2-reading',
        title: 'Solar Water Filter Case Study',
        subtitle: 'Guided Reading · Chạm từng từ xem IPA & trả lời câu hỏi',
        kind: 'vocab',
        xpReward: 20,
        targetWords: ['consistent', 'confidence'],
      },
      {
        id: 'node-u2-career',
        title: 'High School Career Orientation',
        subtitle: '3D Roleplay với Ms. Lin · Collocations & future plans',
        kind: 'roleplay',
        scenarioId: 'school_career_orientation',
        xpReward: 35,
        targetWords: ['career', 'schedule', 'hesitate'],
      },
    ],
  },
  {
    id: 'unit-3-ielts',
    unitNumber: 3,
    title: 'IELTS Speaking & Academic Fluency',
    description: 'Kể chuyện Part 2 có chiều sâu và phản biện Part 3 chuẩn Band 7.0+.',
    cefrBand: 'B2–C1',
    nodes: [
      {
        id: 'node-u3-part2',
        title: 'IELTS Part 2: A Person Who Helped You',
        subtitle: '3D Roleplay với Examiner Sarah · Storytelling & conditionals',
        kind: 'roleplay',
        scenarioId: 'ielts_part2_person_helped',
        xpReward: 45,
        targetWords: ['mentorship', 'grateful', 'resilient'],
      },
      {
        id: 'node-u3-part3',
        title: 'IELTS Part 3: AI & Equitable Education',
        subtitle: '3D Roleplay với Examiner Alex · Abstract reasoning & hedging',
        kind: 'roleplay',
        scenarioId: 'ielts_part3_tech_education',
        xpReward: 50,
        targetWords: ['equitable', 'personalized', 'collocation'],
      },
    ],
  },
];

export interface GuidedReadingPassage {
  id: string;
  title: string;
  category: 'Science' | 'Daily Life' | 'IELTS Essays';
  level: CefrLevel;
  readMinutes: number;
  paragraphs: string[];
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export const GUIDED_READING_PASSAGES: GuidedReadingPassage[] = [
  {
    id: 'read-cafe-culture',
    title: 'Why Polite Phrasing Changes Everyday Conversations',
    category: 'Daily Life',
    level: 'A2',
    readMinutes: 2,
    paragraphs: [
      'When ordering at a café in English, native speakers rarely say "I want coffee" directly. Instead, they soften requests with modal verbs like "Could I get an iced latte, please?" or "I would like it for here."',
      'Many Vietnamese learners accidentally translate "ở đây có..." into "There have many people". Remembering to use "There are many people" immediately makes your speech sound natural and accurate.',
    ],
    question: 'Which request sounds most polite and natural at a café counter?',
    options: [
      'Me want order coffee.',
      'Could I get a medium iced latte, please?',
      'There have an iced latte for me.',
    ],
    correctIndex: 1,
    explanationVi: 'Mẫu "Could I get..., please?" vừa lịch sự vừa đúng ngữ pháp giao tiếp tự nhiên.',
  },
  {
    id: 'read-solar-filter',
    title: 'Building a Low-Cost Solar Water Filter Prototype',
    category: 'Science',
    level: 'B1',
    readMinutes: 3,
    paragraphs: [
      'Last month, our high school team tested a solar water filtration prototype using sand, gravel, and activated charcoal. Our initial hypothesis was that charcoal layers would remove odor and improve clarity.',
      'After three repeated experiments, filtration efficiency increased by nearly thirty percent. Although the first trial leaked slightly, the team remained resilient and fixed the valve before the science fair.',
    ],
    question: 'What improved the filtration efficiency by nearly 30%?',
    options: [
      'Adding activated charcoal layers',
      'Replacing the solar panel with glass',
      'Removing the gravel layer completely',
    ],
    correctIndex: 0,
    explanationVi: 'Đoạn văn nêu rõ "Activated charcoal layers" giúp khử mùi và tăng hiệu suất lọc gần 30%.',
  },
  {
    id: 'read-equitable-ai',
    title: 'Can Personalized AI Tutors Make Education More Equitable?',
    category: 'IELTS Essays',
    level: 'B2',
    readMinutes: 3,
    paragraphs: [
      'In many rural neighborhoods, students hesitate to speak English aloud because feedback is scarce. Personalized AI tutors offer consistent practice, immediate pronunciation tips, and patient mentorship at any hour.',
      'However, technology alone cannot guarantee equitable access unless schools also support reliable internet and teacher guidance.',
    ],
    question: 'According to the passage, what is required alongside AI tutors to ensure equitable access?',
    options: [
      'Replacing all classroom teachers permanently',
      'Reliable internet and teacher guidance',
      'Memorizing dictionaries without speaking',
    ],
    correctIndex: 1,
    explanationVi: 'Đoạn kết nhấn mạnh cần hạ tầng internet ổn định và sự đồng hành của giáo viên.',
  },
];

export interface WordScrambleItem {
  id: string;
  level: CefrLevel;
  word: string;
  ipa: string;
  meaningVi: string;
  hint: string;
}

export const WORD_SCRAMBLE_ITEMS: WordScrambleItem[] = [
  { id: 'ws-1', level: 'A2', word: 'receipt', ipa: '/rɪˈsiːt/', meaningVi: 'hóa đơn, biên lai (chữ p câm)', hint: 'You receive this after paying at a café.' },
  { id: 'ws-2', level: 'B1', word: 'recommend', ipa: '/ˌrek.əˈmend/', meaningVi: 'gợi ý, đề xuất', hint: 'Used when asking a barista what drink is best.' },
  { id: 'ws-3', level: 'B1', word: 'hesitate', ipa: '/ˈhez.ɪ.teɪt/', meaningVi: 'do dự, ngập ngừng', hint: 'Do not ___ to ask questions in class.' },
  { id: 'ws-4', level: 'B2', word: 'prototype', ipa: '/ˈprəʊ.tə.taɪp/', meaningVi: 'nguyên mẫu thử nghiệm', hint: 'The first working model built for a science fair.' },
  { id: 'ws-5', level: 'B2', word: 'consistent', ipa: '/kənˈsɪs.tənt/', meaningVi: 'đều đặn, nhất quán', hint: 'Practicing every day builds fluency.' },
  { id: 'ws-6', level: 'C1', word: 'equitable', ipa: '/ˈek.wɪ.tə.bəl/', meaningVi: 'công bằng theo hoàn cảnh', hint: 'Fair access to learning opportunities.' },
];

export interface FillBlankItem {
  id: string;
  level: CefrLevel;
  sentenceBefore: string;
  sentenceAfter: string;
  options: string[];
  correctOption: string;
  category: string;
  explanationVi: string;
}

export const FILL_BLANK_ITEMS: FillBlankItem[] = [
  {
    id: 'fb-1',
    level: 'A2',
    sentenceBefore: 'There',
    sentenceAfter: 'many students waiting at the café counter.',
    options: ['have', 'are', 'is', 'has'],
    correctOption: 'are',
    category: 'subject_verb_agreement_error',
    explanationVi: 'Danh từ số nhiều "many students" dùng "There are", không dùng "There have".',
  },
  {
    id: 'fb-2',
    level: 'B1',
    sentenceBefore: 'Yesterday we',
    sentenceAfter: 'our water filter prototype three times.',
    options: ['test', 'tested', 'testing', 'are test'],
    correctOption: 'tested',
    category: 'missing_past_tense_marker',
    explanationVi: 'Có "Yesterday" nên động từ chia quá khứ đơn "tested" (bật rõ đuôi /ɪd/).',
  },
  {
    id: 'fb-3',
    level: 'B1',
    sentenceBefore: 'This filtration design is very different',
    sentenceAfter: 'the previous model.',
    options: ['with', 'from', 'than', 'about'],
    correctOption: 'from',
    category: 'wrong_preposition_with_verb_adj_noun',
    explanationVi: 'Cụm chuẩn là "different from", tránh dịch trực tiếp từ tiếng Việt sang "different with".',
  },
  {
    id: 'fb-4',
    level: 'B1',
    sentenceBefore: 'She enjoys',
    sentenceAfter: 'English shadowing every morning.',
    options: ['practice', 'to practice', 'practicing', 'practiced'],
    correctOption: 'practicing',
    category: 'gerund_vs_infinitive_error',
    explanationVi: 'Sau động từ "enjoy" luôn dùng danh động từ V-ing ("enjoy practicing").',
  },
  {
    id: 'fb-5',
    level: 'B2',
    sentenceBefore: 'Thank you for giving me such helpful',
    sentenceAfter: 'before the presentation.',
    options: ['advice', 'advices', 'an advice', 'many advices'],
    correctOption: 'advice',
    category: 'uncountable_noun_pluralized_or_counted',
    explanationVi: '"advice" là danh từ không đếm được, không thêm -s và không dùng "an".',
  },
  {
    id: 'fb-6',
    level: 'B2',
    sentenceBefore: 'Could you tell me where the nearest station',
    sentenceAfter: '?',
    options: ['is', 'does', 'it is', 'is it'],
    correctOption: 'is',
    category: 'word_order_question_inversion_error',
    explanationVi: 'Câu hỏi gián tiếp giữ trật tự khẳng định: "where the nearest station is".',
  },
];

export interface PhonemeCoachRule {
  pattern: RegExp;
  symbol: string;
  exampleWord: string;
  mouthTipVi: string;
}

export const PHONEME_COACH_RULES: PhonemeCoachRule[] = [
  {
    pattern: /th/i,
    symbol: '/θ/ hoặc /ð/',
    exampleWord: 'thank / although',
    mouthTipVi: 'Đặt nhẹ đầu lưỡi giữa hai hàm răng trên–dưới rồi đẩy hơi ra; tránh đọc thành "thờ" hoặc "đờ" cứng.',
  },
  {
    pattern: /(ed|t|d)$/i,
    symbol: '/t/ · /d/ · /ɪd/',
    exampleWord: 'iced / tested',
    mouthTipVi: 'Chạm đầu lưỡi vào nướu trên và bật hơi dứt khoát ở cuối từ; người Việt rất dễ nuốt âm cuối này.',
  },
  {
    pattern: /(s|z|ce|se)$/i,
    symbol: '/s/ hoặc /z/',
    exampleWord: 'please / mistakes',
    mouthTipVi: 'Khép nhẹ răng và giữ luồng gió xì nhẹ ở cuối từ trước khi sang từ kế tiếp.',
  },
  {
    pattern: /ch|tʃ/i,
    symbol: '/tʃ/',
    exampleWord: 'charcoal / actually',
    mouthTipVi: 'Hơi chu môi và bật âm "ch" mạnh hơn tiếng Việt một chút.',
  },
  {
    pattern: /sh|tion|ci/i,
    symbol: '/ʃ/',
    exampleWord: 'efficiency / station',
    mouthTipVi: 'Chu nhẹ môi và đẩy hơi dài êm như tiếng "suỵt", không đọc thành /s/ dẹt.',
  },
  {
    pattern: /r/i,
    symbol: '/r/',
    exampleWord: 'recommend / prototype',
    mouthTipVi: 'Cuộn nhẹ đầu lưỡi về phía sau, không chạm vòm miệng và không rung như âm "r" tiếng Việt.',
  },
];

