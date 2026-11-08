export interface GrammarSuggestion {
  type: 'grammar' | 'politeness' | 'vocabulary'
  message: string
  corrected?: string
}

type Replacer = string | ((match: string, ...groups: string[]) => string)

interface Rule {
  type: GrammarSuggestion['type']
  message: string
  pattern: RegExp
  replace: Replacer
}

// Sau các từ này động từ giữ nguyên dạng gốc: "Does he want...?" là câu ĐÚNG
const AUXILIARIES = new Set([
  'do', 'does', 'did', 'can', 'could', 'will', 'would',
  'should', 'shall', 'must', 'may', 'might',
])

const REQUEST_VERBS =
  'help|give|tell|show|bring|repeat|speak|say|get|send|check|explain|pass|open|close|call|take|turn|wait|write'

// Quy tắc xếp từ trên xuống: lỗi ngữ pháp trước, gợi ý lịch sự sau.
// Một quy tắc chỉ "khớp" khi nó THẬT SỰ làm đổi câu, nên không thể báo lỗi
// cho câu đã đúng.
const RULES: Rule[] = [
  {
    type: 'grammar',
    message: "With I/you/we/they use the base verb: 'I want', not 'I wants'.",
    pattern: /\b(I|you|we|they)\s+(wants|needs)\b/gi,
    replace: (_m, subject, verb) => `${subject} ${verb.slice(0, -1)}`,
  },
  {
    type: 'grammar',
    message: "With he/she/it add -s: 'he wants', 'she needs'.",
    pattern: /\b((\w+)\s+)?(he|she|it)\s+(want|need)\b/gi,
    replace: (m, prefix = '', prev, pronoun, verb) =>
      prev && AUXILIARIES.has(prev.toLowerCase()) ? m : `${prefix}${pronoun} ${verb}s`,
  },
  {
    type: 'grammar',
    message: "Use 'are' with they/we/you and 'am' with I.",
    pattern: /\b(they|we|you|I)\s+is\b/gi,
    replace: (_m, subject) => (subject.toLowerCase() === 'i' ? 'I am' : `${subject} are`),
  },
  {
    type: 'grammar',
    message: "'Agree' is a verb, so don't add am/is/are: say 'I agree', 'he agrees'.",
    pattern: /\b(?:(I|you|we|they)\s+(?:am|are)|(he|she|it)\s+is)\s+agree\b/gi,
    replace: (_m, plural, singular) => (plural ? `${plural} agree` : `${singular} agrees`),
  },
  {
    type: 'grammar',
    message: "After modal verbs use 'have', not 'of': 'should have'.",
    pattern: /\b(should|could|would|must|might)\s+of\b/gi,
    replace: '$1 have',
  },
  {
    type: 'grammar',
    message: "'A lot' is two words.",
    pattern: /\balot\b/gi,
    replace: (m) => (m[0] === 'A' ? 'A lot' : 'a lot'),
  },
  {
    type: 'grammar',
    message: "Words like 'better' or 'easier' are already comparative, so don't add 'more'.",
    pattern:
      /\bmore\s+(better|worse|bigger|smaller|larger|easier|harder|cheaper|faster|slower|happier)\b/gi,
    replace: (m, adjective) =>
      m[0] === 'M' ? adjective[0].toUpperCase() + adjective.slice(1) : adjective,
  },
  {
    type: 'grammar',
    message: "'Very' can't go directly before a verb. Say 'I really like...' or 'I like it very much'.",
    pattern: /\b(I|we|you|they)\s+very\s+(like|love|want|need|enjoy)\b/gi,
    replace: '$1 really $2',
  },
  {
    type: 'grammar',
    message: "'Discuss' doesn't need 'about'.",
    pattern: /\b(discuss|discusses|discussed|discussing)\s+about\b/gi,
    replace: '$1',
  },
  {
    type: 'vocabulary',
    message: "These nouns are uncountable, so they have no plural: 'information', 'advice'.",
    pattern: /\b(informations|advices|furnitures|homeworks|knowledges)\b/gi,
    replace: (m) => m.slice(0, -1),
  },
  // ----- Gợi ý lịch sự (chỉ ở đầu câu, vì ở giữa câu sẽ sửa thành câu lạ) -----
  {
    type: 'politeness',
    message: "Politeness tip: 'Could I please have...' sounds nicer than 'Give me...'.",
    pattern: /^(\s*)give me\b/i,
    replace: '$1Could I please have',
  },
  {
    type: 'politeness',
    message: "Politeness tip: 'I would like...' sounds nicer than 'I want...' when ordering or asking.",
    pattern: /^(\s*)I want\s+(a|an|the|some)\b/i,
    replace: '$1I would like $2',
  },
  {
    type: 'politeness',
    message: "Politeness tip: 'Could you please...' sounds more polite for requests.",
    pattern: new RegExp(`^(\\s*)can you(?=\\s+(?:${REQUEST_VERBS})\\b)(?![\\s\\S]*\\bplease\\b)`, 'i'),
    replace: '$1Could you please',
  },
]

export function analyzeGrammar(text: string): GrammarSuggestion | null {
  if (text.trim().length < 3) return null

  let corrected = text
  const hits: Rule[] = []

  for (const rule of RULES) {
    const next =
      typeof rule.replace === 'string'
        ? corrected.replace(rule.pattern, rule.replace)
        : corrected.replace(rule.pattern, rule.replace)
    if (next !== corrected) {
      hits.push(rule)
      corrected = next
    }
  }

  if (hits.length === 0) return null

  const extra = hits.length - 1
  return {
    type: hits[0].type,
    message: extra > 0 ? `${hits[0].message} (+${extra} more)` : hits[0].message,
    corrected,
  }
}