import labelsConfig from '../data/a2_model/labels.json';
import rawModelRules from '../data/a2_model/a2_exported_model_rules.json';
import type { CurriculumScenario } from '../data/curriculum';

export const AGENT_A2_LABELS = [
  'natural_phrasing',
  'grammatically_valid_but_formal_or_stiff',
  'spelling_typo_single_char',
  'spelling_typo_transposition',
  'spelling_homophone_confusion',
  'spelling_vowel_or_double_letter',
  'capitalization_error',
  'punctuation_or_apostrophe_error',
  'non_word_or_gibberish',
  'code_switching_or_untranslated_l1',
  'wrong_word_choice_semantic',
  'unnatural_collocation',
  'awkward_request_or_ordering_phrasing',
  'false_friend_or_literal_calque',
  'wrong_register_too_informal_or_slang',
  'wrong_register_too_formal',
  'redundant_wording_or_pleonasm',
  'missing_key_content_word',
  'idiom_or_fixed_expression_error',
  'wrong_quantifier_or_measure_word',
  'subject_verb_agreement_error',
  'wrong_tense_past_vs_present',
  'missing_past_tense_marker',
  'wrong_continuous_vs_simple_aspect',
  'missing_auxiliary_or_helping_verb',
  'wrong_verb_form_after_auxiliary_or_modal',
  'gerund_vs_infinitive_error',
  'passive_vs_active_voice_error',
  'modal_verb_meaning_or_politeness_error',
  'conditional_or_hypothetical_error',
  'missing_article_a_an_the',
  'superfluous_or_wrong_article',
  'plural_s_omission_on_countable_noun',
  'uncountable_noun_pluralized_or_counted',
  'pronoun_case_or_form_error',
  'possessive_structure_error',
  'pronoun_reference_or_antecedent_unclear',
  'demonstrative_or_determiner_error',
  'reflexive_pronoun_error',
  'relative_pronoun_error',
  'wrong_preposition_in_on_at_time_place',
  'wrong_preposition_with_verb_adj_noun',
  'missing_or_extra_preposition',
  'word_order_question_inversion_error',
  'word_order_adverb_or_modifier_placement',
  'run_on_or_comma_splice',
  'sentence_fragment_or_incomplete_thought',
  'negation_error_double_or_wrong_do',
  'conjunction_or_connector_error',
  'comparative_or_superlative_error',
  'reported_speech_backshift_or_order_error',
  'phrasal_verb_particle_error',
  'tag_question_error',
  'pragmatic_mismatch_off_topic_or_non_sequitur',
  'final_consonant_or_phonetic_spelling_slip',
  'ambiguous_or_garbled_syntax',
] as const;

export type AgentA2Category = (typeof AGENT_A2_LABELS)[number];
export type AgentA2Severity = 'none' | 'low' | 'medium' | 'high';

export interface SpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

export type ScenarioContextInput =
  | CurriculumScenario
  | {
      scenarioId?: string;
      title?: string;
      level?: string;
      objective?: string;
      targetVocabulary?: string[];
      [key: string]: unknown;
    }
  | string
  | null
  | undefined;

export interface AgentA2Input {
  userTranscript: string;
  speechRecognitionAlternatives?: Array<string | SpeechRecognitionAlternative>;
  scenarioContext?: ScenarioContextInput;
}

export interface AgentA2InlineError {
  category: AgentA2Category | string;
  span: string;
  correction: string;
  reasonShort: string;
}

export interface AgentA2ToA3Payload {
  errorCount: number;
  errorTypes: string[];
  severity: AgentA2Severity;
  repeatedPattern: boolean;
  shouldPause: boolean;
  pauseReason: string;
}

export interface AgentA2Output {
  errorsInline: AgentA2InlineError[];
  correctedSentence?: string;
  toA3: AgentA2ToA3Payload;
}

export interface AgentA2SessionState {
  turnCount: number;
  lastPauseTurn: number | null;
  recentErrorTypes: string[][];
}

export interface AgentA2AnalyzeOptions {
  state?: AgentA2SessionState;
}

interface ExportedPatternRule {
  regex: string;
  flags: string;
  hits: number;
  precision: number;
  recall: number;
  enabled: boolean;
}

interface ExportedLexiconPair {
  error: string;
  correction: string;
  count: number;
}

interface ExportedCategoryRules {
  patterns: ExportedPatternRule[];
  lexicon_pairs: ExportedLexiconPair[];
}

interface ExportedModelRules {
  categories: string[];
  rules: Record<string, ExportedCategoryRules>;
  pause: {
    category_default_pause?: Record<string, number>;
  };
  thresholds: {
    min_pattern_precision: number;
    min_lexicon_pair_count: number;
  };
}

interface LabelsMetadata {
  categories: string[];
  pause_map: Record<string, number>;
  severity_map: Record<string, string>;
}

interface SpanCandidate extends AgentA2InlineError {
  category: AgentA2Category;
  start: number;
  end: number;
  priority: number;
}

interface TokenSpan {
  word: string;
  lower: string;
  start: number;
  end: number;
}

const MODEL_RULES = rawModelRules as unknown as ExportedModelRules;
const LABELS_META = labelsConfig as unknown as LabelsMetadata;
const PAUSE_MAP: Record<string, number> = LABELS_META.pause_map ?? MODEL_RULES.pause?.category_default_pause ?? {};
const SEVERITY_MAP: Record<string, string> = LABELS_META.severity_map ?? {};

const MIN_PATTERN_PRECISION = MODEL_RULES.thresholds?.min_pattern_precision ?? 0.75;
const MIN_LEXICON_COUNT = MODEL_RULES.thresholds?.min_lexicon_pair_count ?? 3;
const RECENT_HISTORY_WINDOW = 5;

const NON_BLOCKING_STYLE_CATEGORIES = new Set<string>([
  'natural_phrasing',
  'grammatically_valid_but_formal_or_stiff',
]);

function preserveLeadingCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function capitalizeWord(word: string): string {
  if (!word) return word;
  return word[0].toUpperCase() + word.slice(1);
}

// Comprehensive everyday English + ESL curriculum dictionary so valid words are NEVER flagged as gibberish or typos
const CORE_ENGLISH_WORDS = new Set([
  // Function words, pronouns, determiners, prepositions, conjunctions, auxiliaries
  'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost', 'alone', 'along',
  'already', 'also', 'although', 'always', 'am', 'among', 'an', 'and', 'another', 'any', 'anybody',
  'anyone', 'anything', 'anyway', 'anywhere', 'are', 'aren\'t', 'around', 'as', 'at', 'away',
  'back', 'be', 'because', 'been', 'before', 'behind', 'being', 'below', 'beside', 'between',
  'both', 'but', 'by', 'can', 'can\'t', 'cannot', 'could', 'couldn\'t', 'did', 'didn\'t', 'do',
  'does', 'doesn\'t', 'doing', 'don\'t', 'done', 'down', 'during', 'each', 'either', 'else',
  'enough', 'even', 'ever', 'every', 'everybody', 'everyone', 'everything', 'everywhere', 'except',
  'far', 'few', 'for', 'from', 'further', 'had', 'hadn\'t', 'has', 'hasn\'t', 'have', 'haven\'t',
  'having', 'he', 'he\'d', 'he\'ll', 'he\'s', 'her', 'here', 'here\'s', 'hers', 'herself', 'him',
  'himself', 'his', 'how', 'however', 'i', 'i\'d', 'i\'ll', 'i\'m', 'i\'ve', 'if', 'in', 'indeed',
  'inside', 'instead', 'into', 'is', 'isn\'t', 'it', 'it\'s', 'its', 'itself', 'just', 'less',
  'let', 'let\'s', 'like', 'many', 'may', 'maybe', 'me', 'might', 'mine', 'more', 'most', 'much',
  'must', 'mustn\'t', 'my', 'myself', 'near', 'nearby', 'neither', 'never', 'next', 'no', 'nobody',
  'none', 'nor', 'not', 'nothing', 'now', 'nowhere', 'of', 'off', 'often', 'ok', 'okay', 'on',
  'once', 'one', 'only', 'or', 'other', 'others', 'our', 'ours', 'ourselves', 'out', 'outside',
  'over', 'own', 'perhaps', 'please', 'quite', 'rather', 'really', 'right', 'same', 'several',
  'shall', 'she', 'she\'d', 'she\'ll', 'she\'s', 'should', 'shouldn\'t', 'since', 'so', 'some',
  'somebody', 'someone', 'something', 'sometimes', 'somewhere', 'soon', 'still', 'such', 'sure',
  'than', 'that', 'that\'s', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'there\'s', 'these', 'they', 'they\'d', 'they\'ll', 'they\'re', 'they\'ve', 'this', 'those',
  'though', 'through', 'to', 'today', 'together', 'tomorrow', 'tonight', 'too', 'toward', 'towards',
  'under', 'until', 'up', 'upon', 'us', 'usually', 'very', 'was', 'wasn\'t', 'we', 'we\'d',
  'we\'ll', 'we\'re', 'we\'ve', 'well', 'were', 'weren\'t', 'what', 'what\'s', 'whatever', 'when',
  'where', 'wherever', 'whether', 'which', 'while', 'who', 'whoever', 'whom', 'whose', 'why',
  'will', 'with', 'within', 'without', 'won\'t', 'would', 'wouldn\'t', 'yes', 'yesterday', 'yet',
  'you', 'you\'d', 'you\'ll', 'you\'re', 'you\'ve', 'your', 'yours', 'yourself', 'yourselves',

  // Common verbs & irregular forms
  'accept', 'achieve', 'act', 'add', 'agree', 'allow', 'answer', 'appear', 'apply', 'appreciate',
  'arrive', 'ask', 'ate', 'attend', 'avoid', 'be', 'became', 'become', 'began', 'begin', 'begun',
  'believe', 'belong', 'borrow', 'bought', 'break', 'bring', 'broke', 'broken', 'brought', 'build',
  'built', 'buy', 'call', 'came', 'care', 'carry', 'catch', 'caught', 'change', 'chat', 'check',
  'choose', 'chose', 'chosen', 'clean', 'close', 'combine', 'come', 'compare', 'complete',
  'confirm', 'consider', 'continue', 'cook', 'cost', 'create', 'cut', 'decide', 'depend',
  'describe', 'design', 'develop', 'disagree', 'discuss', 'drank', 'draw', 'drew', 'drink',
  'drive', 'drove', 'earn', 'eat', 'eaten', 'enjoy', 'enter', 'examine', 'excuse', 'exist',
  'expect', 'explain', 'explore', 'fail', 'fall', 'feel', 'felt', 'fill', 'find', 'finish', 'fix',
  'flew', 'fly', 'follow', 'forget', 'forgot', 'forgotten', 'found', 'gave', 'get', 'give', 'go',
  'goes', 'going', 'gone', 'got', 'gotten', 'grab', 'grow', 'guess', 'happen', 'hate', 'hear',
  'heard', 'help', 'hold', 'hope', 'hurt', 'improve', 'include', 'increase', 'inform', 'join',
  'keep', 'kept', 'knew', 'know', 'known', 'laugh', 'learn', 'leave', 'left', 'lend', 'lent',
  'listen', 'live', 'look', 'lose', 'lost', 'love', 'made', 'make', 'manage', 'mean', 'meant',
  'meet', 'met', 'mind', 'miss', 'move', 'need', 'note', 'notice', 'offer', 'open', 'order',
  'paid', 'pass', 'pay', 'pick', 'plan', 'play', 'point', 'pour', 'practice', 'practise', 'prefer',
  'prepare', 'present', 'press', 'print', 'produce', 'promise', 'protect', 'provide', 'put',
  'ran', 'reach', 'read', 'realize', 'receive', 'recommend', 'record', 'reduce', 'relax', 'remain',
  'remember', 'remind', 'repeat', 'reply', 'report', 'require', 'rest', 'return', 'ride', 'ring',
  'run', 'said', 'sang', 'sat', 'save', 'saw', 'say', 'see', 'seem', 'seen', 'select', 'sell',
  'send', 'sent', 'serve', 'set', 'share', 'shop', 'show', 'shown', 'shut', 'sign', 'sing', 'sit',
  'sleep', 'slept', 'smell', 'smile', 'sold', 'solve', 'sound', 'speak', 'spend', 'spent', 'spoke',
  'spoken', 'stand', 'start', 'stay', 'stood', 'stop', 'study', 'suggest', 'support', 'suppose',
  'swam', 'swim', 'take', 'taken', 'talk', 'taste', 'taught', 'teach', 'tell', 'test', 'thank',
  'thanks', 'think', 'thought', 'throw', 'told', 'took', 'touch', 'train', 'travel', 'treat',
  'try', 'turn', 'understand', 'understood', 'use', 'visit', 'wait', 'wake', 'walk', 'want',
  'warm', 'wash', 'watch', 'wear', 'went', 'win', 'wish', 'woke', 'won', 'wonder', 'wore', 'work',
  'worry', 'write', 'written', 'wrote',

  // Common nouns (daily life, coffee shop, directions, school, STEM, career, IELTS)
  'ability', 'accident', 'account', 'activity', 'address', 'adult', 'advantage', 'advice', 'age',
  'air', 'airport', 'americano', 'amount', 'animal', 'answer', 'apartment', 'app', 'apple',
  'appointment', 'area', 'arm', 'art', 'article', 'assignment', 'assistant', 'attention', 'aunt',
  'autumn', 'avenue', 'baby', 'back', 'bag', 'baggage', 'bakery', 'balance', 'ball', 'banana',
  'bank', 'bar', 'barista', 'base', 'bathroom', 'beach', 'bean', 'beans', 'bed', 'bedroom', 'beer',
  'beginning', 'behavior', 'benefit', 'bicycle', 'bike', 'bill', 'bird', 'birthday', 'bit',
  'block', 'blog', 'board', 'boat', 'body', 'book', 'bookshelf', 'bookstore', 'boss', 'bottle',
  'bottom', 'box', 'boy', 'bread', 'break', 'breakfast', 'bridge', 'brother', 'budget', 'building',
  'bus', 'business', 'butter', 'button', 'cafe', 'café', 'cake', 'calendar', 'call', 'camera',
  'campus', 'can', 'candy', 'cappuccino', 'car', 'card', 'care', 'career', 'case', 'cash',
  'cat', 'center', 'centre', 'century', 'chair', 'challenge', 'chance', 'change', 'chapter',
  'character', 'charcoal', 'charge', 'chart', 'chat', 'check', 'cheese', 'chemistry', 'chess',
  'chicken', 'child', 'children', 'choice', 'chocolate', 'church', 'cinema', 'city', 'class',
  'classmate', 'classroom', 'client', 'climate', 'clock', 'clothes', 'cloud', 'club', 'coach',
  'coast', 'coat', 'coffee', 'cold', 'college', 'color', 'colour', 'communication', 'community',
  'company', 'computer', 'concept', 'concern', 'condition', 'confidence', 'connection', 'context',
  'control', 'conversation', 'cookie', 'corner', 'cost', 'counselor', 'counter', 'country',
  'couple', 'course', 'cousin', 'cream', 'credit', 'croissant', 'crosswalk', 'crowd', 'cup',
  'customer', 'dad', 'data', 'date', 'daughter', 'day', 'deal', 'debate', 'decaf', 'decision',
  'degree', 'delivery', 'department', 'design', 'desk', 'dessert', 'detail', 'development',
  'device', 'dictionary', 'difference', 'difficulty', 'dinner', 'direction', 'directions', 'discount',
  'discussion', 'dish', 'distance', 'doctor', 'document', 'dog', 'dollar', 'dollars', 'door',
  'dream', 'dress', 'drink', 'driver', 'ear', 'earth', 'east', 'economy', 'education', 'effect',
  'effort', 'egg', 'eggs', 'email', 'employee', 'employer', 'end', 'energy', 'engineer',
  'engineering', 'english', 'entrance', 'environment', 'equipment', 'error', 'espresso', 'essay',
  'evening', 'event', 'everyone', 'exam', 'example', 'exercise', 'exit', 'experience',
  'experiment', 'expert', 'explanation', 'expression', 'eye', 'face', 'fact', 'factory', 'fall',
  'family', 'fan', 'farm', 'father', 'favor', 'feature', 'fee', 'feedback', 'feeling', 'feet',
  'field', 'file', 'film', 'filter', 'filtration', 'finding', 'finger', 'fire', 'fish', 'flavor',
  'flight', 'floor', 'flower', 'foam', 'focus', 'food', 'foot', 'football', 'force', 'forest',
  'form', 'format', 'freedom', 'friday', 'friend', 'friends', 'front', 'fruit', 'fun',
  'function', 'furniture', 'future', 'gallery', 'game', 'garden', 'gas', 'gate', 'generation',
  'gift', 'girl', 'glass', 'glasses', 'goal', 'gold', 'government', 'grade', 'grammar',
  'grandfather', 'grandmother', 'gravel', 'ground', 'group', 'growth', 'guest', 'guide', 'guitar',
  'guy', 'gym', 'habit', 'hair', 'half', 'hall', 'hand', 'handle', 'hat', 'head', 'headset',
  'health', 'heart', 'heat', 'help', 'here', 'high', 'highway', 'hill', 'history', 'hobby',
  'holiday', 'home', 'homework', 'honey', 'hope', 'hospital', 'host', 'hotel', 'hour', 'hours',
  'house', 'human', 'humor', 'hundred', 'hypothesis', 'ice', 'iced', 'idea', 'ielts', 'image',
  'impact', 'importance', 'impression', 'improvement', 'income', 'industry', 'info',
  'information', 'ingredient', 'ink', 'input', 'instruction', 'interest', 'internet',
  'intersection', 'interview', 'introduction', 'investment', 'island', 'issue', 'item', 'jacket',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october',
  'november', 'december', 'job', 'journal', 'journey', 'joy', 'juice', 'key', 'keyboard', 'kid',
  'kids', 'kind', 'kitchen', 'knowledge', 'lab', 'laboratory', 'lack', 'lady', 'lake', 'land',
  'language', 'laptop', 'large', 'latte', 'law', 'layer', 'leader', 'leadership', 'leaf',
  'learner', 'learning', 'lecture', 'left', 'leg', 'lemon', 'lesson', 'letter', 'level',
  'library', 'life', 'light', 'line', 'link', 'list', 'literature', 'location', 'look', 'love',
  'luck', 'luggage', 'lunch', 'machine', 'magazine', 'mail', 'main', 'major', 'mall', 'man',
  'management', 'manager', 'manner', 'manual', 'map', 'mark', 'market', 'marketing', 'match',
  'matcha', 'material', 'math', 'mathematics', 'matter', 'meal', 'meaning', 'measure', 'meat',
  'media', 'medicine', 'medium', 'meeting', 'member', 'memory', 'men', 'mentor', 'menu',
  'message', 'method', 'middle', 'milk', 'million', 'mind', 'minute', 'minutes', 'mirror',
  'mistake', 'mix', 'mocha', 'mode', 'model', 'mom', 'moment', 'monday', 'money', 'monitor',
  'month', 'moon', 'morning', 'mother', 'motivation', 'mountain', 'mouse', 'mouth', 'movie',
  'museum', 'music', 'name', 'nation', 'nature', 'need', 'neighbor', 'neighbour', 'network',
  'news', 'newspaper', 'night', 'noise', 'noon', 'north', 'nose', 'note', 'notebook', 'notes',
  'nothing', 'notice', 'novel', 'number', 'nurse', 'nut', 'oat', 'object', 'objective', 'ocean',
  'office', 'officer', 'oil', 'onion', 'opinion', 'opportunity', 'option', 'orange', 'order',
  'organization', 'other', 'outcome', 'output', 'owner', 'page', 'pain', 'pair', 'paper',
  'paragraph', 'parent', 'parents', 'park', 'parking', 'part', 'partner', 'party', 'pass',
  'passenger', 'password', 'past', 'pastry', 'path', 'patient', 'pattern', 'pay', 'payment',
  'peace', 'pen', 'pencil', 'people', 'pepper', 'percent', 'period', 'person', 'pet', 'pharmacy',
  'phone', 'photo', 'phrase', 'physics', 'picture', 'pie', 'piece', 'place', 'plan', 'plane',
  'planet', 'plant', 'plastic', 'plate', 'platform', 'player', 'pleasure', 'poem', 'point',
  'police', 'policy', 'pollution', 'pool', 'population', 'position', 'possibility', 'post',
  'poster', 'pot', 'potato', 'potatoes', 'power', 'practice', 'presentation', 'pressure', 'price',
  'pride', 'principle', 'print', 'priority', 'privacy', 'prize', 'problem', 'process', 'product',
  'production', 'profession', 'professor', 'profile', 'program', 'progress', 'project', 'promise',
  'pronunciation', 'proposal', 'protein', 'public', 'purpose', 'quality', 'quantity', 'quarter',
  'question', 'queue', 'quiet', 'quiz', 'radio', 'rain', 'range', 'rate', 'ratio', 'reaction',
  'reader', 'reading', 'reason', 'receipt', 'recipe', 'record', 'region', 'register', 'relation',
  'relationship', 'report', 'request', 'research', 'resident', 'resource', 'respect', 'response',
  'rest', 'restaurant', 'restroom', 'result', 'resume', 'return', 'review', 'reward', 'rice',
  'ride', 'right', 'ring', 'risk', 'river', 'road', 'robot', 'robotics', 'role', 'room',
  'roommate', 'root', 'roundabout', 'route', 'routine', 'row', 'rule', 'safety', 'salad',
  'salary', 'sale', 'sales', 'salt', 'sample', 'sand', 'sandwich', 'saturday', 'sauce', 'schedule',
  'school', 'science', 'scientist', 'score', 'screen', 'sea', 'search', 'season', 'seat', 'second',
  'secret', 'section', 'sector', 'security', 'selection', 'self', 'semester', 'sense', 'sentence',
  'series', 'service', 'session', 'set', 'setting', 'shape', 'share', 'sheet', 'shelf', 'shirt',
  'shoe', 'shoes', 'shop', 'shopping', 'short', 'shot', 'shoulder', 'show', 'side', 'sidewalk',
  'sight', 'sign', 'signal', 'silence', 'size', 'skill', 'skills', 'sky', 'sleep', 'slice',
  'slide', 'small', 'smartphone', 'smell', 'smile', 'smoke', 'snack', 'snow', 'society', 'soda',
  'software', 'soil', 'solar', 'solution', 'son', 'song', 'sort', 'sound', 'soup', 'source',
  'south', 'soy', 'space', 'speaker', 'speaking', 'special', 'speech', 'speed', 'spell',
  'spelling', 'spirit', 'sport', 'sports', 'spot', 'spring', 'square', 'staff', 'stage', 'stairs',
  'stamp', 'stand', 'standard', 'star', 'start', 'state', 'statement', 'station', 'status', 'step',
  'stop', 'store', 'story', 'strategy', 'strawberry', 'street', 'strength', 'stress', 'structure',
  'student', 'students', 'study', 'stuff', 'style', 'subject', 'subway', 'success', 'sugar',
  'suggestion', 'suit', 'summer', 'sun', 'sunday', 'supermarket', 'support', 'surface', 'surprise',
  'survey', 'sustainability', 'sweet', 'sweetness', 'syrup', 'system', 'table', 'tablet', 'tag',
  'tail', 'take', 'talent', 'talk', 'tall', 'tap', 'target', 'task', 'taste', 'tax', 'tea',
  'teacher', 'team', 'teammate', 'teamwork', 'tech', 'technique', 'technology', 'teenager',
  'telephone', 'television', 'temperature', 'term', 'test', 'text', 'textbook', 'thank', 'theater',
  'theatre', 'theme', 'theory', 'thing', 'things', 'thought', 'thousand', 'thursday', 'ticket',
  'time', 'tip', 'title', 'toast', 'today', 'toe', 'toilet', 'tomato', 'tomorrow', 'tone', 'tool',
  'tools', 'tooth', 'top', 'topic', 'tour', 'tourist', 'town', 'toy', 'track', 'trade',
  'tradition', 'traffic', 'train', 'training', 'transition', 'transport', 'transportation',
  'trash', 'travel', 'tree', 'trend', 'trial', 'trick', 'trip', 'trouble', 'truck', 'truth',
  'tuesday', 'turn', 'tv', 'twin', 'type', 'umbrella', 'uncle', 'understanding', 'uniform', 'union',
  'unit', 'university', 'update', 'use', 'user', 'vacation', 'value', 'van', 'variety', 'vegetable',
  'vehicle', 'version', 'video', 'view', 'village', 'visit', 'visitor', 'vocabulary', 'voice',
  'volume', 'volunteer', 'vote', 'wait', 'waiter', 'walk', 'wall', 'wallet', 'war', 'warmth',
  'water', 'way', 'wealth', 'weather', 'web', 'website', 'wednesday', 'week', 'weekday', 'weekend',
  'weight', 'west', 'wheel', 'while', 'white', 'whole', 'wife', 'wifi', 'will', 'wind', 'window',
  'wine', 'winter', 'wire', 'wish', 'woman', 'women', 'wood', 'word', 'words', 'work', 'worker',
  'workload', 'world', 'worry', 'writing', 'year', 'years', 'yesterday', 'yoga', 'youth', 'zero', 'zone',

  // Common adjectives & adverbs
  'able', 'academic', 'acceptable', 'accurate', 'active', 'actual', 'actually', 'additional',
  'affordable', 'afraid', 'amazing', 'angry', 'annual', 'anxious', 'appropriate', 'available',
  'average', 'aware', 'awesome', 'bad', 'badly', 'basic', 'basically', 'beautiful', 'best',
  'better', 'big', 'bigger', 'biggest', 'bitter', 'black', 'blended', 'blue', 'bored', 'boring',
  'bright', 'broad', 'broken', 'brown', 'busy', 'calm', 'capable', 'careful', 'carefully',
  'casual', 'certain', 'certainly', 'cheap', 'cheaper', 'cheapest', 'cheerful', 'clean', 'clear',
  'clearly', 'clever', 'close', 'closed', 'cold', 'colder', 'coldest', 'comfortable', 'common',
  'competitive', 'complete', 'completely', 'complex', 'confident', 'confused', 'confusing',
  'consistent', 'constant', 'convenient', 'cool', 'correct', 'crazy', 'creative', 'critical',
  'crowded', 'cultural', 'curious', 'current', 'currently', 'cute', 'daily', 'dangerous', 'dark',
  'dead', 'dear', 'decent', 'deep', 'definitely', 'delicious', 'dependent', 'different',
  'difficult', 'digital', 'direct', 'directly', 'dirty', 'disappointed', 'double', 'downtown',
  'dry', 'due', 'eager', 'early', 'earlier', 'earliest', 'easy', 'easier', 'easiest', 'easily',
  'economic', 'economical', 'educational', 'effective', 'efficient', 'electric', 'electronic',
  'empty', 'energetic', 'enormous', 'entire', 'environmental', 'equal', 'especially', 'essential',
  'exact', 'exactly', 'excellent', 'excited', 'exciting', 'expensive', 'experienced', 'extra',
  'extreme', 'extremely', 'fair', 'false', 'familiar', 'famous', 'fantastic', 'fast', 'faster',
  'fastest', 'fat', 'favorite', 'favourite', 'female', 'final', 'finally', 'financial', 'fine',
  'first', 'fit', 'flat', 'flexible', 'fluent', 'fluently', 'focused', 'foreign', 'formal',
  'former', 'fortunate', 'fortunately', 'forward', 'frank', 'frankly', 'free', 'frequent',
  'frequently', 'fresh', 'friendly', 'full', 'fully', 'fun', 'funny', 'general', 'generally',
  'generous', 'gentle', 'glad', 'global', 'good', 'gorgeous', 'gradual', 'grateful', 'great',
  'green', 'grey', 'gray', 'happy', 'happily', 'hard', 'hardly', 'harmful', 'healthy', 'heavy',
  'heavily', 'helpful', 'high', 'highly', 'historical', 'honest', 'honestly', 'hopeful', 'horrible',
  'hot', 'hotter', 'hottest', 'huge', 'hungry', 'ideal', 'ill', 'immediate', 'immediately',
  'important', 'impossible', 'impressive', 'independent', 'individual', 'indoor', 'industrial',
  'informal', 'initial', 'inner', 'intelligent', 'intense', 'interested', 'interesting',
  'international', 'involved', 'joint', 'junior', 'keen', 'kind', 'kindly', 'known', 'large',
  'larger', 'largest', 'last', 'late', 'later', 'latest', 'latter', 'lazy', 'leading', 'legal',
  'less', 'likely', 'limited', 'little', 'live', 'lively', 'local', 'lonely', 'long', 'longer',
  'longest', 'loose', 'loud', 'loudly', 'lovely', 'low', 'lower', 'lowest', 'lucky', 'mad',
  'magic', 'main', 'mainly', 'major', 'male', 'manual', 'massive', 'mature', 'maximum', 'mean',
  'meaningful', 'medical', 'mental', 'mild', 'minimum', 'minor', 'mobile', 'modern', 'modest',
  'monthly', 'moral', 'more', 'most', 'mostly', 'multiple', 'musical', 'narrow', 'national',
  'native', 'natural', 'naturally', 'near', 'nearly', 'neat', 'necessary', 'negative', 'nervous',
  'new', 'newer', 'newest', 'nice', 'nicer', 'nicest', 'noisy', 'normal', 'normally', 'obvious',
  'obviously', 'odd', 'official', 'old', 'older', 'oldest', 'online', 'only', 'open', 'opposite',
  'optional', 'ordinary', 'organic', 'original', 'other', 'outdoor', 'outer', 'overall', 'own',
  'particular', 'particularly', 'passionate', 'patient', 'peaceful', 'perfect', 'perfectly',
  'permanent', 'personal', 'personally', 'physical', 'pink', 'plain', 'pleasant', 'polite',
  'politely', 'political', 'poor', 'popular', 'positive', 'possible', 'possibly', 'potential',
  'powerful', 'practical', 'precise', 'preferable', 'prepared', 'present', 'pretty', 'previous',
  'primary', 'private', 'probable', 'probably', 'productive', 'professional', 'proper',
  'properly', 'proud', 'public', 'pure', 'purple', 'quick', 'quickly', 'quiet', 'quietly',
  'rapid', 'rare', 'rarely', 'raw', 'ready', 'real', 'realistic', 'really', 'reasonable',
  'recent', 'recently', 'red', 'regular', 'regularly', 'related', 'relative', 'relevant',
  'reliable', 'remote', 'responsible', 'rich', 'right', 'rough', 'round', 'royal', 'rude', 'sad',
  'safe', 'safely', 'same', 'satisfied', 'scared', 'scientific', 'second', 'secondary', 'secret',
  'secure', 'senior', 'sensitive', 'separate', 'serious', 'seriously', 'severe', 'sharp', 'short',
  'shorter', 'shortest', 'shy', 'sick', 'significant', 'silent', 'silly', 'silver', 'similar',
  'simple', 'simply', 'sincere', 'single', 'slow', 'slowly', 'small', 'smaller', 'smallest',
  'smart', 'smooth', 'social', 'soft', 'solar', 'solid', 'sorry', 'sour', 'southern', 'spare',
  'special', 'specific', 'specifically', 'spicy', 'spiritual', 'stable', 'standard', 'steady',
  'steep', 'stiff', 'still', 'straight', 'strange', 'strict', 'strong', 'stronger', 'strongest',
  'strongly', 'stuck', 'stupid', 'successful', 'sudden', 'suddenly', 'sufficient', 'suitable',
  'sunny', 'super', 'sure', 'surely', 'surprised', 'surprising', 'sweet', 'tall', 'taller',
  'tallest', 'tasty', 'technical', 'temporary', 'terrible', 'thick', 'thin', 'thirsty',
  'thorough', 'tight', 'tiny', 'tired', 'tiring', 'total', 'totally', 'tough', 'traditional',
  'true', 'truly', 'typical', 'typically', 'ugly', 'unable', 'uncomfortable', 'unfair',
  'unfortunate', 'unfortunately', 'unique', 'universal', 'unknown', 'unlikely', 'unnecessary',
  'unpleasant', 'unusual', 'upper', 'upset', 'urban', 'urgent', 'useful', 'useless', 'usual',
  'usually', 'valid', 'valuable', 'various', 'vast', 'virtual', 'visible', 'visual', 'vital',
  'warm', 'weak', 'wealthy', 'weekly', 'weird', 'welcome', 'well', 'western', 'wet', 'white',
  'whole', 'wide', 'widely', 'wild', 'willing', 'wise', 'wonderful', 'wooden', 'working',
  'worried', 'worse', 'worst', 'worth', 'wrong', 'yellow', 'young', 'younger', 'youngest',
  // Common numbers & greetings/interjections & Vietnamese proper nouns
  'hi', 'hello', 'hey', 'bye', 'goodbye', 'please', 'sorry', 'wow', 'oh', 'ah', 'um', 'uh',
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'twenty', 'thirty', 'forty', 'fifty',
  'hundred', 'thousand', 'vietnam', 'vietnamese', 'hanoi', 'saigon', 'hue', 'linh', 'minh', 'nam',
  'lan', 'huy', 'mai', 'duc', 'trang', 'khoa', 'ha', 'phuong', 'tuan', 'binh', 'chi', 'dat',
  'giang', 'hung', 'khanh', 'loan', 'quan', 'hoa', 'long', 'thao', 'quang', 'vy', 'dung', 'hieu',
  'ngoc', 'son', 'yen', 'americano', 'espresso', 'cappuccino', 'macchiato', 'matcha', 'boba',
  'venti', 'grande', 'decaf', 'wifi', 'app', 'apps', 'email', 'emails', 'online', 'podcast', 'podcasts',
]);

function isKnownEnglishWord(lower: string): boolean {
  if (CORE_ENGLISH_WORDS.has(lower)) return true;
  if (lower.endsWith("'s") && CORE_ENGLISH_WORDS.has(lower.slice(0, -2))) return true;
  if (lower.endsWith('s') && lower.length > 3 && CORE_ENGLISH_WORDS.has(lower.slice(0, -1))) return true;
  if (lower.endsWith('es') && lower.length > 4 && CORE_ENGLISH_WORDS.has(lower.slice(0, -2))) return true;
  if (lower.endsWith('ies') && lower.length > 4 && CORE_ENGLISH_WORDS.has(`${lower.slice(0, -3)}y`)) return true;
  if (lower.endsWith('ed') && lower.length > 4) {
    const stem = lower.slice(0, -2);
    if (CORE_ENGLISH_WORDS.has(stem) || CORE_ENGLISH_WORDS.has(`${stem}e`)) return true;
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2] && CORE_ENGLISH_WORDS.has(stem.slice(0, -1))) {
      return true;
    }
  }
  if (lower.endsWith('ing') && lower.length > 5) {
    const stem = lower.slice(0, -3);
    if (CORE_ENGLISH_WORDS.has(stem) || CORE_ENGLISH_WORDS.has(`${stem}e`)) return true;
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2] && CORE_ENGLISH_WORDS.has(stem.slice(0, -1))) {
      return true;
    }
  }
  if (lower.endsWith('ly') && lower.length > 4 && CORE_ENGLISH_WORDS.has(lower.slice(0, -2))) return true;
  return false;
}

const CONTEXT_FREE_PATTERN_CORRECTIONS: Record<
  string,
  { category: AgentA2Category; correction: (match: string) => string; reasonShort: string }
> = {
  '\\binterested\\s+on\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'interested in'),
    reasonShort: 'Use "interested in" instead of "interested on".',
  },
  '\\bgood\\s+in\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'good at'),
    reasonShort: 'Use "good at" for skills or subjects.',
  },
  '\\bafraid\\s+from\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'afraid of'),
    reasonShort: 'Use "afraid of" instead of "afraid from".',
  },
  '\\bdepend\\s+of\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'depend on'),
    reasonShort: 'Use "depend on" instead of "depend of".',
  },
  '\\barrive\\s+to\\s+the\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'arrive at the'),
    reasonShort: 'Use "arrive at" or "arrive in", not "arrive to".',
  },
  '\\barrive\\s+to\\b': {
    category: 'wrong_preposition_with_verb_adj_noun',
    correction: (m) => preserveLeadingCase(m, 'arrive at'),
    reasonShort: 'Use "arrive at" or "arrive in", not "arrive to".',
  },
  '\\bin\\s+friday\\b': {
    category: 'wrong_preposition_in_on_at_time_place',
    correction: (m) => preserveLeadingCase(m, 'on Friday'),
    reasonShort: 'Use "on" with days of the week.',
  },
  '\\bin\\s+monday\\b': {
    category: 'wrong_preposition_in_on_at_time_place',
    correction: (m) => preserveLeadingCase(m, 'on Monday'),
    reasonShort: 'Use "on" with days of the week.',
  },
  '\\bthere\\s+are\\s+a\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'there is a'),
    reasonShort: 'Use singular "there is a" before a singular noun.',
  },
  '\\bthere\\s+is\\s+many\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'there are many'),
    reasonShort: 'Use plural "there are" with "many".',
  },
  '\\bis\\s+many\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'are many'),
    reasonShort: 'Use plural "are" with "many".',
  },
  '\\bthere\\s+is\\s+two\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'there are two'),
    reasonShort: 'Use plural "there are" with "two".',
  },
  '\\bis\\s+two\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'are two'),
    reasonShort: 'Use plural "are" with "two".',
  },
  '\\bthere\\s+is\\s+several\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'there are several'),
    reasonShort: 'Use plural "there are" with "several".',
  },
  '\\bis\\s+several\\b': {
    category: 'subject_verb_agreement_error',
    correction: (m) => preserveLeadingCase(m, 'are several'),
    reasonShort: 'Use plural "are" with "several".',
  },
  '\\bvery\\s+likes\\b': {
    category: 'false_friend_or_literal_calque',
    correction: (m) => preserveLeadingCase(m, 'really likes'),
    reasonShort: 'Use "really likes" instead of "very likes".',
  },
  '\\bvery\\s+like\\b': {
    category: 'false_friend_or_literal_calque',
    correction: (m) => preserveLeadingCase(m, 'really like'),
    reasonShort: 'Use "really like" instead of "very like".',
  },
  '\\bmany\\s+this\\b': {
    category: 'wrong_quantifier_or_measure_word',
    correction: (m) => preserveLeadingCase(m, 'this much'),
    reasonShort: 'Use "this much" instead of "many this".',
  },
  '\\bextremely\\s+this\\b': {
    category: 'wrong_quantifier_or_measure_word',
    correction: (m) => preserveLeadingCase(m, 'this much'),
    reasonShort: 'Use "this much" instead of "extremely this".',
  },
};

const SINGLE_CHAR_TYPO_MAP: Record<string, string> = {
  helllo: 'hello',
  helo: 'hello',
  hllo: 'hello',
  cofe: 'coffee',
  coffe: 'coffee',
  cofffe: 'coffee',
  lattee: 'latte',
  latee: 'latte',
  pleasse: 'please',
  plase: 'please',
  thankss: 'thanks',
  watr: 'water',
  warter: 'water',
  ordr: 'order',
  orderr: 'order',
  suger: 'sugar',
  sugr: 'sugar',
  sorrry: 'sorry',
  goood: 'good',
  mornng: 'morning',
  schol: 'school',
  studnt: 'student',
  sandwitch: 'sandwich',
  chocolat: 'chocolate',
  chcolate: 'chocolate',
  improtant: 'important',
  yesterdy: 'yesterday',
  yestarday: 'yesterday',
  tomorow: 'tomorrow',
  technolgy: 'technology',
  univeristy: 'university',
  libary: 'library',
  intrested: 'interested',
  diffrent: 'different',
};

const TRANSPOSITION_TYPO_MAP: Record<string, string> = {
  teh: 'the',
  htat: 'that',
  waht: 'what',
  wnat: 'want',
  liek: 'like',
  godo: 'good',
  thnak: 'thank',
  drnik: 'drink',
  recieve: 'receive',
  freind: 'friend',
  thier: 'their',
  becuase: 'because',
  studnet: 'student',
  pelase: 'please',
  cofefe: 'coffee',
  odrer: 'order',
  monring: 'morning',
  lirbary: 'library',
  porject: 'project',
  taecher: 'teacher',
  scinece: 'science',
  waether: 'weather',
  staiton: 'station',
  betweem: 'between',
  langauge: 'language',
  eductaion: 'education',
  musuem: 'museum',
  frist: 'first',
  wrok: 'work',
};

const VOWEL_DOUBLE_TYPO_MAP: Record<string, string> = {
  begining: 'beginning',
  untill: 'until',
  tommorrow: 'tomorrow',
  realy: 'really',
  alway: 'always',
  definately: 'definitely',
  seperate: 'separate',
  enviroment: 'environment',
  goverment: 'government',
  experiance: 'experience',
  recomend: 'recommend',
  restuarant: 'restaurant',
  grammer: 'grammar',
  calender: 'calendar',
  capuccino: 'cappuccino',
  cappucino: 'cappuccino',
  expresso: 'espresso',
  reciept: 'receipt',
  receit: 'receipt',
  croisant: 'croissant',
  becasue: 'because',
  beacuse: 'because',
  wich: 'which',
  carreer: 'career',
};

function buildDroppedConsonantMap(): Map<string, string> {
  const map = new Map<string, string>();
  const exported = MODEL_RULES.rules?.final_consonant_or_phonetic_spelling_slip?.lexicon_pairs ?? [];
  for (const pair of exported) {
    if (pair.count < MIN_LEXICON_COUNT) continue;
    const err = pair.error.toLowerCase();
    const corr = pair.correction.toLowerCase();
    if (CORE_ENGLISH_WORDS.has(err)) continue;
    if (corr.startsWith(err) && corr.length > err.length) {
      map.set(err, corr);
    }
  }
  const extraPairs: Array<[string, string]> = [
    ['secon', 'second'], ['firs', 'first'], ['bes', 'best'], ['nex', 'next'],
    ['mos', 'most'], ['las', 'last'], ['fas', 'fast'], ['jus', 'just'],
    ['har', 'hard'], ['col', 'cold'], ['frend', 'friend'], ['frien', 'friend'],
    ['friens', 'friends'], ['studen', 'student'], ['studens', 'students'],
    ['wan', 'want'], ['wen', 'went'], ['hel', 'help'], ['wor', 'work'],
    ['star', 'start'], ['spea', 'speak'], ['drin', 'drink'], ['thin', 'think'],
    ['difficul', 'difficult'], ['importan', 'important'], ['differen', 'different'],
    ['pleas', 'please'], ['breakfas', 'breakfast'], ['restauran', 'restaurant'],
    ['apartmen', 'apartment'], ['projec', 'project'], ['scien', 'science'],
    ['experimen', 'experiment'], ['repor', 'report'], ['subjec', 'subject'],
    ['caree', 'career'], ['intervie', 'interview'], ['degre', 'degree'],
    ['marke', 'market'], ['stree', 'street'], ['ligh', 'light'], ['righ', 'right'],
    ['lef', 'left'], ['straigh', 'straight'], ['traffi', 'traffic'],
    ['statio', 'station'], ['ticke', 'ticket'], ['receip', 'receipt'],
    ['croissan', 'croissant'], ['sandwic', 'sandwich'], ['technolog', 'technology'],
    ['educatio', 'education'], ['interne', 'internet'], ['paren', 'parent'],
    ['helpe', 'helped'], ['aske', 'asked'], ['talke', 'talked'], ['walke', 'walked'],
    ['finishe', 'finished'], ['starte', 'started'], ['watche', 'watched'],
    ['visite', 'visited'], ['excellen', 'excellent'], ['confiden', 'confident'],
    ['convenien', 'convenient'], ['environmen', 'environment'],
    ['developmen', 'development'], ['governmen', 'government'], ['managemen', 'management'],
  ];
  for (const [err, corr] of extraPairs) {
    if (!map.has(err) && !CORE_ENGLISH_WORDS.has(err)) {
      map.set(err, corr);
    }
  }
  return map;
}

const DROPPED_CONSONANT_MAP = buildDroppedConsonantMap();

function buildPastTenseVerbMap(): Map<string, string> {
  const map = new Map<string, string>([
    ['go', 'went'], ['come', 'came'], ['see', 'saw'], ['do', 'did'], ['eat', 'ate'],
    ['buy', 'bought'], ['take', 'took'], ['make', 'made'], ['give', 'gave'], ['get', 'got'],
    ['have', 'had'], ['has', 'had'], ['is', 'was'], ['am', 'was'], ['are', 'were'],
    ['watch', 'watched'], ['visit', 'visited'], ['play', 'played'], ['work', 'worked'],
    ['study', 'studied'], ['finish', 'finished'], ['start', 'started'], ['walk', 'walked'],
    ['talk', 'talked'], ['help', 'helped'], ['tell', 'told'], ['say', 'said'],
    ['speak', 'spoke'], ['write', 'wrote'], ['meet', 'met'], ['find', 'found'],
    ['think', 'thought'], ['feel', 'felt'], ['want', 'wanted'], ['need', 'needed'],
    ['try', 'tried'], ['call', 'called'], ['ask', 'asked'], ['wait', 'waited'],
    ['stay', 'stayed'], ['learn', 'learned'], ['bring', 'brought'], ['hear', 'heard'],
    ['sleep', 'slept'], ['run', 'ran'], ['spend', 'spent'], ['leave', 'left'],
    ['forget', 'forgot'], ['begin', 'began'], ['drink', 'drank'], ['win', 'won'],
    ['pay', 'paid'], ['send', 'sent'], ['teach', 'taught'], ['catch', 'caught'],
    ['break', 'broke'], ['choose', 'chose'], ['wear', 'wore'], ['swim', 'swam'],
    ['sing', 'sang'], ['fly', 'flew'], ['drive', 'drove'], ['order', 'ordered'],
    ['arrive', 'arrived'], ['decide', 'decided'], ['plan', 'planned'], ['prepare', 'prepared'],
    ['join', 'joined'], ['open', 'opened'], ['close', 'closed'], ['love', 'loved'],
    ['like', 'liked'], ['live', 'lived'], ['move', 'moved'], ['stop', 'stopped'],
    ['use', 'used'], ['cook', 'cooked'], ['clean', 'cleaned'], ['travel', 'traveled'],
    ['enjoy', 'enjoyed'], ['explain', 'explained'], ['listen', 'listened'], ['look', 'looked'],
    ['miss', 'missed'], ['pass', 'passed'], ['fail', 'failed'], ['lose', 'lost'],
    ['keep', 'kept'], ['know', 'knew'], ['understand', 'understood'], ['remember', 'remembered'],
  ]);

  const exported = MODEL_RULES.rules?.missing_past_tense_marker?.lexicon_pairs ?? [];
  for (const pair of exported) {
    if (pair.count < MIN_LEXICON_COUNT) continue;
    const err = pair.error.toLowerCase();
    const corr = pair.correction.toLowerCase();
    if (/^[a-z]+$/.test(err) && /^[a-z]+$/.test(corr) && !map.has(err)) {
      map.set(err, corr);
    }
  }
  return map;
}

const PAST_TENSE_VERB_MAP = buildPastTenseVerbMap();

const PAST_TO_BASE_MAP: Record<string, string> = {
  went: 'go', came: 'come', saw: 'see', did: 'do', ate: 'eat', bought: 'buy',
  took: 'take', made: 'make', gave: 'give', got: 'get', had: 'have', was: 'be',
  were: 'be', watched: 'watch', visited: 'visit', played: 'play', worked: 'work',
  studied: 'study', finished: 'finish', started: 'start', walked: 'walk', talked: 'talk',
  helped: 'help', told: 'tell', said: 'say', spoke: 'speak', wrote: 'write',
  met: 'meet', found: 'find', thought: 'think', felt: 'feel', wanted: 'want',
  needed: 'need', tried: 'try', called: 'call', asked: 'ask', waited: 'wait',
  stayed: 'stay', learned: 'learn', brought: 'bring', heard: 'hear', slept: 'sleep',
  ran: 'run', spent: 'spend', left: 'leave', forgot: 'forget', began: 'begin',
  drank: 'drink', won: 'win', paid: 'pay', sent: 'send', taught: 'teach',
  caught: 'catch', broke: 'break', chose: 'choose', wore: 'wear', swam: 'swim',
  sang: 'sing', flew: 'fly', drove: 'drive', ordered: 'order', arrived: 'arrive',
  decided: 'decide', enjoyed: 'enjoy', liked: 'like',
};

const PAST_TIME_MARKER_REGEX =
  /\b(yesterday|last\s+(?:night|week|month|year|weekend|summer|winter|spring|fall|autumn|time|semester|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:\d+|a\s+few|two|three|four|five|several|many)\s+(?:minutes?|hours?|days?|weeks?|months?|years?)\s+ago|ago|earlier\s+today|the\s+other\s+day|when\s+i\s+was|back\s+then|in\s+(?:19\d\d|20[0-2]\d)|before\s+that)\b/i;

const FUTURE_TIME_MARKER_REGEX = /\b(tomorrow|next\s+(?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in\s+\d+\s+(?:days|weeks|months))\b/i;

const MODAL_OR_AUX_BEFORE_VERB = new Set([
  'to', 'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must',
  'do', 'did', "didn't", "don't", "doesn't", 'let', "let's", 'help', 'make',
  'had', 'have', 'has',
]);

const DROPPED_CLUSTER_SUFFIXES = new Set([
  't', 'd', 's', 'k', 'p', 'l', 'n', 'st', 'nd', 'ld', 'nt', 'kt', 'sk', 'rk',
  'pt', 'ft', 'ct', 'th', 'ch', 'sh', 'ed', 'es', 'ts', 'ds', 'ks', 'ps',
]);

const SILENT_H_WORDS = new Set(['hour', 'hours', 'honest', 'honor', 'honour', 'heir']);
const CONSONANT_SOUND_VOWEL_PREFIXES = /^(uni(?:vers|t|form|que|on|ted)?|use(?:ful|r|d)?|euro|one|once)/i;

const DETERMINERS = new Set([
  'a', 'an', 'the', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
  'this', 'that', 'these', 'those', 'some', 'any', 'no', 'every', 'each',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'many', 'much', 'several', 'few', 'another', 'other', 'such', 'what', 'which', 'whose',
]);

const SINGULAR_COUNTABLE_NOUNS = new Set([
  'apple', 'apartment', 'bag', 'bakery', 'bank', 'barista', 'bike', 'bill', 'book',
  'bottle', 'boy', 'break', 'brother', 'building', 'bus', 'cafe', 'café', 'cake',
  'camera', 'car', 'career', 'chair', 'chart', 'child', 'city', 'class', 'classmate',
  'club', 'company', 'computer', 'corner', 'country', 'course', 'cousin', 'croissant',
  'cup', 'customer', 'day', 'degree', 'desk', 'device', 'dictionary', 'direction',
  'doctor', 'dog', 'drink', 'driver', 'egg', 'email', 'engineer', 'essay', 'exam',
  'example', 'experiment', 'family', 'father', 'filter', 'friend', 'game', 'girl',
  'glass', 'goal', 'group', 'habit', 'hospital', 'hotel', 'hour', 'house', 'idea',
  'interview', 'item', 'jacket', 'job', 'journal', 'kitchen', 'laptop', 'latte',
  'lesson', 'letter', 'library', 'light', 'machine', 'manager', 'manual', 'map',
  'market', 'meal', 'meeting', 'menu', 'message', 'minute', 'mistake', 'month',
  'mother', 'movie', 'museum', 'notebook', 'novel', 'office', 'opinion', 'option',
  'orange', 'order', 'park', 'partner', 'pastry', 'pen', 'pencil', 'person', 'phone',
  'photo', 'picture', 'place', 'plan', 'plane', 'plant', 'plate', 'poem', 'poster',
  'presentation', 'problem', 'program', 'project', 'question', 'quiz', 'reason',
  'receipt', 'report', 'restaurant', 'resume', 'result', 'room', 'sandwich', 'schedule',
  'school', 'scientist', 'sentence', 'shirt', 'shop', 'sister', 'skill', 'smartphone',
  'snack', 'song', 'station', 'step', 'store', 'story', 'street', 'student', 'subject',
  'subway', 'system', 'table', 'tablet', 'task', 'teacher', 'team', 'teammate',
  'test', 'textbook', 'ticket', 'tool', 'topic', 'town', 'train', 'trip', 'umbrella',
  'university', 'video', 'village', 'visit', 'visitor', 'walk', 'wallet', 'website',
  'week', 'window', 'word', 'year',
]);

const COUNTABLE_IRREGULAR_PLURALS: Record<string, string> = {
  person: 'people',
  child: 'children',
  man: 'men',
  woman: 'women',
  foot: 'feet',
  tooth: 'teeth',
  mouse: 'mice',
};

function pluralizeNoun(noun: string): string {
  const lower = noun.toLowerCase();
  if (COUNTABLE_IRREGULAR_PLURALS[lower]) return COUNTABLE_IRREGULAR_PLURALS[lower];
  if (/(s|sh|ch|x|z)$/i.test(lower)) return `${noun}es`;
  if (/[^aeiou]y$/i.test(lower)) return `${noun.slice(0, -1)}ies`;
  return `${noun}s`;
}

function chooseIndefiniteArticle(nextWord: string): 'a' | 'an' {
  const lower = nextWord.toLowerCase();
  const vowelSound =
    (/^[aeiou]/i.test(lower) && !CONSONANT_SOUND_VOWEL_PREFIXES.test(lower)) ||
    SILENT_H_WORDS.has(lower);
  return vowelSound ? 'an' : 'a';
}

function normalizeAlternativeStrings(
  alternatives?: Array<string | SpeechRecognitionAlternative>
): string[] {
  if (!Array.isArray(alternatives)) return [];
  return alternatives
    .map((alt) => (typeof alt === 'string' ? alt : alt?.transcript ?? ''))
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractTargetVocabulary(scenarioContext?: ScenarioContextInput): string[] {
  if (!scenarioContext || typeof scenarioContext === 'string') return [];
  const raw = (scenarioContext as { targetVocabulary?: unknown }).targetVocabulary;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .flatMap((phrase) => phrase.toLowerCase().split(/\s+/))
    .map((w) => w.replace(/[^a-z']/g, ''))
    .filter((w) => w.length >= 3);
}

function extractScenarioId(scenarioContext?: ScenarioContextInput): string {
  if (!scenarioContext) return '';
  if (typeof scenarioContext === 'string') return scenarioContext.toLowerCase();
  const id = (scenarioContext as { scenarioId?: unknown }).scenarioId;
  const title = (scenarioContext as { title?: unknown }).title;
  return `${typeof id === 'string' ? id : ''} ${typeof title === 'string' ? title : ''}`.toLowerCase();
}

function tokenizeWithSpans(text: string): TokenSpan[] {
  const tokens: TokenSpan[] = [];
  const regex = /[A-Za-z]+(?:'[A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      word: match[0],
      lower: match[0].toLowerCase(),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  const dp: number[][] = Array.from({ length: la + 1 }, () => Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[la][lb];
}

function isAdjacentTransposition(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const diffs: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diffs.push(i);
  }
  return (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    a[diffs[0]] === b[diffs[1]] &&
    a[diffs[1]] === b[diffs[0]]
  );
}

function looksLikeGibberishToken(lower: string): boolean {
  if (lower.length < 3) return false;
  if (/([a-z])\1{3,}/.test(lower)) return true; // 4+ identical letters like aaaa / hhhhh
  if (lower.length >= 4 && !/[aeiouy]/.test(lower)) return true; // no vowels at all in >=4 chars (dbshfvf)
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(lower)) return true; // 5+ consecutive consonants
  return false;
}

// --------------------------------------------------------------------------- //
// B. Spelling, Gibberish, Code-Switching, Capitalization & Apostrophe Detectors
// --------------------------------------------------------------------------- //
function detectCodeSwitchingAndGibberish(
  text: string,
  tokens: TokenSpan[],
  targetVocab: string[],
  candidates: SpanCandidate[]
): boolean {
  // 1. Vietnamese diacritics (excluding valid English loanword "café"/"cafés")
  const sanitizedForDiacritics = text.replace(
    /(^|[^a-zA-ZÀ-ỹ])caf[eé]s?(?=$|[^a-zA-ZÀ-ỹ])/gi,
    '$1cafe'
  );
  if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(sanitizedForDiacritics)) {
    candidates.push({
      category: 'code_switching_or_untranslated_l1',
      span: text,
      correction: '[Please express this turn in English]',
      reasonShort: 'Vietnamese words/diacritics detected — please use English for this conversation.',
      start: 0,
      end: text.length,
      priority: 100,
    });
    return true;
  }

  // Common unaccented Vietnamese L1 phrases
  if (
    /\b(toi\s+muon|cho\s+toi|mot\s+ly|ca\s+phe|tra\s+sua|xin\s+chao|cam\s+on|bao\s+nhieu|khong\s+biet|nha\s+ve\s+sinh|o\s+dau)\b/i.test(
      text
    )
  ) {
    candidates.push({
      category: 'code_switching_or_untranslated_l1',
      span: text,
      correction: '[Please translate into English]',
      reasonShort: 'Untranslated Vietnamese phrase detected — try expressing this in English.',
      start: 0,
      end: text.length,
      priority: 100,
    });
    return true;
  }

  // Symbol-only / non-alphabetic input (e.g., "???", "12345", "---")
  if (!/[a-zA-Z]/.test(text)) {
    candidates.push({
      category: 'non_word_or_gibberish',
      span: text,
      correction: '[Please enter a valid English response]',
      reasonShort: 'No recognizable English words found.',
      start: 0,
      end: text.length,
      priority: 100,
    });
    return true;
  }

  // Alphanumeric keyboard mash like "abc123xyz" or "dbsh99"
  const alphaNumMash = /\b(?=[a-z0-9]*[a-z])(?=[a-z0-9]*\d)[a-z0-9]{5,}\b/gi;
  let anMatch: RegExpExecArray | null;
  while ((anMatch = alphaNumMash.exec(text)) !== null) {
    if (/^\d+(st|nd|rd|th|am|pm)$/i.test(anMatch[0])) continue;
    candidates.push({
      category: 'non_word_or_gibberish',
      span: anMatch[0],
      correction: '[unclear word]',
      reasonShort: `"${anMatch[0]}" does not look like a valid English word.`,
      start: anMatch.index,
      end: anMatch.index + anMatch[0].length,
      priority: 99,
    });
  }

  const vocabSet = new Set(targetVocab);
  let gibberishFound = false;

  for (const tok of tokens) {
    const lower = tok.lower;
    if (
      isKnownEnglishWord(lower) ||
      vocabSet.has(lower) ||
      SINGLE_CHAR_TYPO_MAP[lower] ||
      TRANSPOSITION_TYPO_MAP[lower] ||
      VOWEL_DOUBLE_TYPO_MAP[lower] ||
      DROPPED_CONSONANT_MAP.has(lower)
    ) {
      continue;
    }

    if (looksLikeGibberishToken(lower)) {
      candidates.push({
        category: 'non_word_or_gibberish',
        span: tok.word,
        correction: '[unclear word]',
        reasonShort: `"${tok.word}" is not a valid English word (random/unintelligible letters).`,
        start: tok.start,
        end: tok.end,
        priority: 99,
      });
      gibberishFound = true;
    }
  }

  // Also catch single-token input that isn't a known word and isn't close (DL<=1) to any English word
  if (!gibberishFound && tokens.length === 1) {
    const tok = tokens[0];
    const lower = tok.lower;
    const isAlreadyKnownOrTypo =
      isKnownEnglishWord(lower) ||
      vocabSet.has(lower) ||
      Boolean(SINGLE_CHAR_TYPO_MAP[lower]) ||
      Boolean(TRANSPOSITION_TYPO_MAP[lower]) ||
      Boolean(VOWEL_DOUBLE_TYPO_MAP[lower]) ||
      DROPPED_CONSONANT_MAP.has(lower);

    if (!isAlreadyKnownOrTypo && lower.length >= 4) {
      let hasCloseEnglishMatch = false;
      for (const word of CORE_ENGLISH_WORDS) {
        if (Math.abs(word.length - lower.length) > 1) continue;
        if (damerauLevenshtein(lower, word) === 1) {
          hasCloseEnglishMatch = true;
          break;
        }
      }
      if (!hasCloseEnglishMatch) {
        candidates.push({
          category: 'non_word_or_gibberish',
          span: tok.word,
          correction: '[Please enter a valid English word or sentence]',
          reasonShort: `"${tok.word}" is not a recognizable English word.`,
          start: tok.start,
          end: tok.end,
          priority: 99,
        });
        gibberishFound = true;
      }
    }
  }

  return gibberishFound;
}

const APOSTROPHE_CONTRACTION_MAP: Record<string, string> = {
  dont: "don't",
  cant: "can't",
  wont: "won't",
  didnt: "didn't",
  doesnt: "doesn't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  havent: "haven't",
  hasnt: "hasn't",
  hadnt: "hadn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  shouldnt: "shouldn't",
  im: "I'm",
  ive: "I've",
  youre: "you're",
  theyre: "they're",
  thats: "that's",
  whats: "what's",
};

function detectSpellingAndOrthography(
  text: string,
  tokens: TokenSpan[],
  targetVocab: string[],
  candidates: SpanCandidate[]
): void {
  const vocabTargets = Array.from(new Set([...Array.from(CORE_ENGLISH_WORDS), ...targetVocab]));
  const vocabSet = new Set(vocabTargets);

  // 1. Capitalization: standalone lowercase "i"
  const lowerIRegex = /\bi\b/g;
  let m: RegExpExecArray | null;
  while ((m = lowerIRegex.exec(text)) !== null) {
    candidates.push({
      category: 'capitalization_error',
      span: m[0],
      correction: 'I',
      reasonShort: 'Always capitalize the pronoun "I".',
      start: m.index,
      end: m.index + 1,
      priority: 97,
    });
  }

  // Capitalization: lowercase days / English / Vietnam / Hanoi / IELTS
  const properNounRegex =
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|english|vietnam|vietnamese|hanoi|ielts)\b/g;
  while ((m = properNounRegex.exec(text)) !== null) {
    if (m[0] === m[0].toLowerCase()) {
      const fixed = m[0].toLowerCase() === 'ielts' ? 'IELTS' : capitalizeWord(m[0]);
      candidates.push({
        category: 'capitalization_error',
        span: m[0],
        correction: fixed,
        reasonShort: `Capitalize proper nouns like "${fixed}".`,
        start: m.index,
        end: m.index + m[0].length,
        priority: 86,
      });
    }
  }

  // Capitalization: lowercase sentence start when multi-word sentence (>=2 words)
  if (tokens.length >= 2) {
    const first = tokens[0];
    if (
      first.start === 0 &&
      first.lower !== 'i' &&
      first.word[0] === first.word[0].toLowerCase() &&
      first.word[0] !== first.word[0].toUpperCase() &&
      isKnownEnglishWord(first.lower)
    ) {
      candidates.push({
        category: 'capitalization_error',
        span: first.word,
        correction: capitalizeWord(first.word),
        reasonShort: 'Capitalize the first word of a sentence.',
        start: first.start,
        end: first.end,
        priority: 84,
      });
    }
  }

  // 2. Apostrophe errors
  for (const tok of tokens) {
    const fixedContraction = APOSTROPHE_CONTRACTION_MAP[tok.lower];
    if (fixedContraction) {
      candidates.push({
        category: 'punctuation_or_apostrophe_error',
        span: tok.word,
        correction: fixedContraction.startsWith("I'") ? fixedContraction : preserveLeadingCase(tok.word, fixedContraction),
        reasonShort: `Add the apostrophe in "${fixedContraction}".`,
        start: tok.start,
        end: tok.end,
        priority: 94,
      });
    }
  }

  // Contextual "id like/love/prefer" and "ill go/be/have/take/order"
  const contextualApostrophes: Array<{ regex: RegExp; corr: (m: RegExpExecArray) => string; reason: string }> = [
    {
      regex: /\b(id)\s+(like|love|prefer|rather)\b/gi,
      corr: (mx) => `I'd ${mx[2]}`,
      reason: 'Use the contraction "I\'d" (I would).',
    },
    {
      regex: /\b(ill)\s+(be|go|have|get|take|order|check|try|bring|send|tell|ask)\b/gi,
      corr: (mx) => `I'll ${mx[2]}`,
      reason: 'Use the contraction "I\'ll" (I will).',
    },
  ];
  for (const rule of contextualApostrophes) {
    while ((m = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'punctuation_or_apostrophe_error',
        span: m[0],
        correction: rule.corr(m),
        reasonShort: rule.reason,
        start: m.index,
        end: m.index + m[0].length,
        priority: 94,
      });
    }
  }

  // 3. Homophones (context-checked to avoid false positives)
  const homophoneRules: Array<{ regex: RegExp; corr: (m: RegExpExecArray) => string; reason: string; spanGroup?: number }> = [
    {
      regex: /\b(there)\s+(notebook|book|bag|phone|laptop|coffee|latte|drink|project|teacher|friend|car|house|name|table|order)\b/gi,
      corr: (mx) => `${preserveLeadingCase(mx[1], 'their')} ${mx[2]}`,
      reason: 'Use possessive "their" before a noun instead of "there".',
    },
    {
      regex: /\b(their)\s+(is|are|was|were|going|coming|waiting|studying)\b/gi,
      corr: (mx) => `${preserveLeadingCase(mx[1], mx[2].toLowerCase().endsWith('ing') ? "they're" : 'there')} ${mx[2]}`,
      reason: 'Use "there" (location/existence) or "they\'re" (they are), not "their".',
    },
    {
      regex: /\b(your)\s+(right|wrong|welcome|late|early|ready|amazing|great|going|coming)\b/gi,
      corr: (mx) => `${preserveLeadingCase(mx[1], "you're")} ${mx[2]}`,
      reason: 'Use "you\'re" (you are) before adjectives/verbs instead of "your".',
    },
    {
      regex: /\b(you're)\s+(name|order|coffee|latte|tea|bag|book|phone|ticket|turn|receipt)\b/gi,
      corr: (mx) => `${preserveLeadingCase(mx[1], 'your')} ${mx[2]}`,
      reason: 'Use possessive "your" before a noun instead of "you\'re".',
    },
    {
      regex: /\b(its)\s+(too|very|really|so|quite|hot|cold|warm|great|good|nice|ready|open|closed)\b/gi,
      corr: (mx) => `${preserveLeadingCase(mx[1], "it's")} ${mx[2]}`,
      reason: 'Use "it\'s" (it is) instead of possessive "its".',
    },
    {
      regex: /\bis\s+(to)\s+(sweet|hot|cold|expensive|cheap|far|late|early|loud|busy|big|small|good|bad|hard|difficult)\b/gi,
      corr: (mx) => `is too ${mx[2]}`,
      reason: 'Use "too" (excessively) instead of "to".',
    },
    {
      regex: /\bmore\s+(then)\b/gi,
      corr: () => 'more than',
      reason: 'Use "than" for comparisons, not "then".',
    },
  ];
  for (const rule of homophoneRules) {
    while ((m = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'spelling_homophone_confusion',
        span: m[0],
        correction: rule.corr(m),
        reasonShort: rule.reason,
        start: m.index,
        end: m.index + m[0].length,
        priority: 92,
      });
    }
  }

  // 4. Token-level spelling typos (single-char, transposition, vowel/double-letter)
  for (const tok of tokens) {
    const lower = tok.lower;
    if (lower.length < 3 || isKnownEnglishWord(lower) || vocabSet.has(lower)) {
      continue;
    }

    if (SINGLE_CHAR_TYPO_MAP[lower]) {
      const target = SINGLE_CHAR_TYPO_MAP[lower];
      candidates.push({
        category: 'spelling_typo_single_char',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, target),
        reasonShort: `Spelling typo: "${tok.word}" → "${target}".`,
        start: tok.start,
        end: tok.end,
        priority: 96,
      });
      continue;
    }

    if (TRANSPOSITION_TYPO_MAP[lower]) {
      const target = TRANSPOSITION_TYPO_MAP[lower];
      candidates.push({
        category: 'spelling_typo_transposition',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, target),
        reasonShort: `Swapped letters: "${tok.word}" → "${target}".`,
        start: tok.start,
        end: tok.end,
        priority: 96,
      });
      continue;
    }

    if (VOWEL_DOUBLE_TYPO_MAP[lower]) {
      const target = VOWEL_DOUBLE_TYPO_MAP[lower];
      candidates.push({
        category: 'spelling_vowel_or_double_letter',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, target),
        reasonShort: `Vowel/double-letter spelling: "${tok.word}" → "${target}".`,
        start: tok.start,
        end: tok.end,
        priority: 96,
      });
      continue;
    }

    // Repeated 3+ consecutive letters (e.g. "helllo", "pleassse", "goood")
    if (/([a-z])\1{2,}/.test(lower)) {
      const collapsedTwo = lower.replace(/([a-z])\1{2,}/g, '$1$1');
      const collapsedOne = lower.replace(/([a-z])\1{2,}/g, '$1');
      const best = isKnownEnglishWord(collapsedTwo)
        ? collapsedTwo
        : isKnownEnglishWord(collapsedOne)
          ? collapsedOne
          : collapsedTwo;
      candidates.push({
        category: 'spelling_typo_single_char',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, best),
        reasonShort: `Extra repeated letter(s): "${tok.word}" → "${best}".`,
        start: tok.start,
        end: tok.end,
        priority: 95,
      });
      continue;
    }

    // Edit-distance-1 check against dictionary (excluding gibberish already flagged)
    if (lower.length >= 4 && !looksLikeGibberishToken(lower) && !DROPPED_CONSONANT_MAP.has(lower)) {
      for (const target of vocabTargets) {
        if (target.length < 4 || Math.abs(target.length - lower.length) > 1) continue;
        if (target[0] !== lower[0]) continue;
        if (damerauLevenshtein(lower, target) === 1) {
          const cat: AgentA2Category = isAdjacentTransposition(lower, target)
            ? 'spelling_typo_transposition'
            : 'spelling_typo_single_char';
          candidates.push({
            category: cat,
            span: tok.word,
            correction: preserveLeadingCase(tok.word, target),
            reasonShort: `Possible spelling typo: "${tok.word}" → "${target}".`,
            start: tok.start,
            end: tok.end,
            priority: 82,
          });
          break;
        }
      }
    }
  }
}

// --------------------------------------------------------------------------- //
// Exported Rules + Dropped Consonant / Phonetic Slip Detector
// --------------------------------------------------------------------------- //
function detectExportedModelPatterns(text: string, candidates: SpanCandidate[]): void {
  const categories = MODEL_RULES.categories ?? [];
  for (const cat of categories) {
    if (cat === 'natural_phrasing' || cat === 'none') continue;
    const patterns = MODEL_RULES.rules?.[cat]?.patterns ?? [];
    for (const rule of patterns) {
      if (!rule.enabled || rule.precision < MIN_PATTERN_PRECISION) continue;
      const spec = CONTEXT_FREE_PATTERN_CORRECTIONS[rule.regex];
      if (!spec) continue;

      const flags = rule.flags.includes('g') ? rule.flags : `${rule.flags}g`;
      const regex = new RegExp(rule.regex, flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        candidates.push({
          category: spec.category,
          span: match[0],
          correction: spec.correction(match[0]),
          reasonShort: spec.reasonShort,
          start: match.index,
          end: match.index + match[0].length,
          priority: 90,
        });
      }
    }
  }
}

function isDroppedFinalConsonantMatch(spoken: string, target: string): boolean {
  if (spoken.length < 3 || target.length <= spoken.length) return false;
  if (CORE_ENGLISH_WORDS.has(spoken)) return false;

  if (target.startsWith(spoken)) {
    const omitted = target.slice(spoken.length);
    if (DROPPED_CLUSTER_SUFFIXES.has(omitted)) return true;
  }

  if (
    target.length - spoken.length <= 2 &&
    spoken.slice(0, -1) === target.slice(0, spoken.length - 1)
  ) {
    const lastSpoken = spoken[spoken.length - 1];
    const targetTail = target.slice(spoken.length - 1);
    const voicePairs: Record<string, string[]> = {
      p: ['b', 'pt', 'p'],
      b: ['p', 'bt'],
      t: ['d', 'ts', 'th'],
      d: ['t', 'ds'],
      k: ['g', 'kt', 'ks', 'ck'],
      s: ['z', 'st', 'sk', 'ce'],
    };
    const equivalents = voicePairs[lastSpoken];
    if (equivalents?.some((eq) => targetTail === eq)) {
      return true;
    }
  }
  return false;
}

function detectFinalConsonantSlips(
  text: string,
  tokens: TokenSpan[],
  alternatives: string[],
  targetVocab: string[],
  candidates: SpanCandidate[]
): void {
  const referenceWords = new Set<string>(targetVocab);
  for (const alt of alternatives) {
    for (const tok of tokenizeWithSpans(alt)) {
      referenceWords.add(tok.lower);
    }
  }

  for (const tok of tokens) {
    const lexiconCorrection = DROPPED_CONSONANT_MAP.get(tok.lower);
    if (lexiconCorrection && lexiconCorrection !== tok.lower) {
      candidates.push({
        category: 'final_consonant_or_phonetic_spelling_slip',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, lexiconCorrection),
        reasonShort: `Keep the final consonant(s) in "${lexiconCorrection}".`,
        start: tok.start,
        end: tok.end,
        priority: 95,
      });
      continue;
    }

    if (isKnownEnglishWord(tok.lower)) continue;

    for (const refWord of referenceWords) {
      if (isDroppedFinalConsonantMatch(tok.lower, refWord)) {
        candidates.push({
          category: 'final_consonant_or_phonetic_spelling_slip',
          span: tok.word,
          correction: preserveLeadingCase(tok.word, refWord),
          reasonShort: `Final consonant(s) dropped; likely "${refWord}".`,
          start: tok.start,
          end: tok.end,
          priority: 85,
        });
        break;
      }
    }
  }

  const phraseParticiples: Array<{ regex: RegExp; replace: (m: RegExpExecArray) => string; reason: string }> = [
    {
      regex: /\bice\s+(coffee|latte|tea|americano|matcha|mocha|espresso|water)\b/gi,
      replace: (m) => `${preserveLeadingCase(m[0], 'iced')} ${m[1].toLowerCase()}`,
      reason: 'Include the final /t/ sound in "iced".',
    },
    {
      regex: /\b(fry|scramble|toast|whip|smoke|bake)\s+(rice|chicken|egg|eggs|bread|cream|salmon|potato|potatoes)\b/gi,
      replace: (m) => {
        const map: Record<string, string> = {
          fry: 'fried', scramble: 'scrambled', toast: 'toasted',
          whip: 'whipped', smoke: 'smoked', bake: 'baked',
        };
        return `${preserveLeadingCase(m[1], map[m[1].toLowerCase()] ?? m[1])} ${m[2]}`;
      },
      reason: 'Use the "-ed" participle ending for prepared food adjectives.',
    },
    {
      regex: /\b(use|suppose)\s+to\b/gi,
      replace: (m) => `${preserveLeadingCase(m[1], `${m[1].toLowerCase()}d`)} to`,
      reason: 'Keep the final "-d" in "used to" / "supposed to".',
    },
    {
      regex: /\bpay\s+by\s+car\b/gi,
      replace: (m) => preserveLeadingCase(m[0], 'pay by card'),
      reason: 'Keep the final /d/ in "card" ("pay by card").',
    },
  ];

  for (const rule of phraseParticiples) {
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'final_consonant_or_phonetic_spelling_slip',
        span: match[0],
        correction: rule.replace(match),
        reasonShort: rule.reason,
        start: match.index,
        end: match.index + match[0].length,
        priority: 92,
      });
    }
  }
}

// --------------------------------------------------------------------------- //
// C. Vocabulary, Collocations, Awkward Requests, Register, Pleonasm, Quantifiers
// --------------------------------------------------------------------------- //
function detectVocabularyCollocationsAndRegister(
  text: string,
  scenarioId: string,
  candidates: SpanCandidate[]
): void {
  const rules: Array<{
    regex: RegExp;
    category: AgentA2Category;
    correction: (m: RegExpExecArray) => string;
    reason: string;
    priority?: number;
    spanGroup?: number;
  }> = [
    // Awkward / blunt service ordering ("i want a cofe", "give me a latte", "for me a coffee")
    {
      regex: /\b(?:(?:i|me|we)\s+)(want(?:\s+to\s+(?:buy|order|get|have))?)\s+(?:a\s+(?:cup|glass|bottle|mug)\s+of\s+|a|an|one|some|the)?\s*(?:hot|iced|cold|warm|small|medium|large)?\s*(coffee|cofe|coffe|latte|tea|matcha|espresso|cappuccino|americano|mocha|water|juice|milk\s+tea|croissant|sandwich|cake|bread|drink|menu|receipt|bill)\b/gi,
      category: 'awkward_request_or_ordering_phrasing',
      correction: (m) => (m[1].toLowerCase().includes('to ') ? 'would like to order' : 'would like'),
      reason: 'In a café or shop, use polite "I\'d like..." or "Could I have..." instead of blunt "I want...".',
      priority: 95,
      spanGroup: 1,
    },
    {
      regex: /\b(give\s+me|bring\s+me)\s+(?:a|an|one|the|some)?\s*(?:hot|iced|cold|warm|small|medium|large)?\s*(coffee|cofe|latte|tea|matcha|espresso|cappuccino|water|menu|receipt|bill|sugar|milk|croissant|sandwich)\b/gi,
      category: 'awkward_request_or_ordering_phrasing',
      correction: (m) => `${m.index === 0 ? 'Could I have' : preserveLeadingCase(m[1], 'could I have')} ${m[0].slice(m[1].length).trim()}`,
      reason: 'Use polite "Could I have... please?" instead of direct "Give me / Bring me...".',
      priority: 94,
    },
    {
      regex: /\bfor\s+me\s+(?:a|an|one)\s+(coffee|cofe|latte|tea|croissant|sandwich|water|drink)\b/gi,
      category: 'awkward_request_or_ordering_phrasing',
      correction: (m) => `${preserveLeadingCase(m[0], "I'd like")} ${chooseIndefiniteArticle(m[1])} ${m[1].toLowerCase()}`,
      reason: 'Use "I\'d like a..." when ordering.',
      priority: 92,
    },
    // Stiff / overly textbook yet grammatically valid phrasing (non-blocking style note)
    {
      regex: /\b(most\s+appreciative\s+if\s+you\s+could\s+provide|exceedingly\s+grateful\s+if\s+you\s+could(?:\s+kindly)?\s+provide(?:\s+me\s+with)?|kindly\s+provide\s+me\s+with|desirous\s+of\s+purchasing|permit\s+me\s+to\s+express|experiencing\s+considerable\s+fatigue|kindly\s+furnish\s+me\s+with|possess\s+knowledge\s+regarding)\b/gi,
      category: 'grammatically_valid_but_formal_or_stiff',
      correction: (m) => {
        const low = m[1].toLowerCase();
        if (low.includes('appreciative') || low.includes('grateful') || low.includes('provide') || low.includes('furnish')) return 'Could I have';
        if (low.includes('desirous')) return "I'd like to buy";
        if (low.includes('fatigue')) return 'feeling really tired';
        if (low.includes('possess knowledge')) return 'know';
        return 'thank you for';
      },
      reason: 'Grammatically correct, though overly stiff for casual everyday speaking.',
      priority: 85,
    },
    // Too formal / archaic register
    {
      regex: /\b(henceforth|pray\s+tell|whither|thou\s+art|thy|shall\s+partake\s+of|kindly\s+bestow\s+upon)\b/gi,
      category: 'wrong_register_too_formal',
      correction: (m) => {
        const low = m[1].toLowerCase();
        if (low.includes('pray tell')) return 'excuse me';
        if (low.includes('whither')) return 'where';
        if (low.includes('bestow')) return 'give';
        return "I'll have";
      },
      reason: 'This phrasing is archaic/overly formal for modern conversation.',
      priority: 90,
    },
    // Too informal / slang
    {
      regex: /\b(yo|bruh|gimme|dunno|lemme|tbh|plz|thx|ain't|comin)\b/gi,
      category: 'wrong_register_too_informal_or_slang',
      correction: (m) => {
        const map: Record<string, string> = {
          yo: 'hi', bruh: 'excuse me', gimme: 'could I have', dunno: "don't know",
          lemme: 'let me', tbh: 'to be honest', plz: 'please', thx: 'thanks',
          "ain't": "don't have", comin: 'coming',
        };
        return preserveLeadingCase(m[1], map[m[1].toLowerCase()] ?? m[1]);
      },
      reason: 'Too slangy or casual for polite real-life / exam communication.',
      priority: 91,
    },
    // Semantic word choice confusions
    {
      regex: /\bborrow\s+(me|him|her|us|them)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => `${preserveLeadingCase(m[0], 'lend')} ${m[1]}`,
      reason: 'Use "lend" (give temporarily) instead of "borrow" (take temporarily).',
    },
    {
      regex: /\blearned\s+(us|me|them|him|her)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => `${preserveLeadingCase(m[0], 'taught')} ${m[1]}`,
      reason: 'Use "taught" instead of "learned" when someone teaches another person.',
    },
    {
      regex: /\b(say|says)\s+(me|him|her|us|them)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => `${preserveLeadingCase(m[1], m[1].toLowerCase() === 'says' ? 'tells' : 'tell')} ${m[2]}`,
      reason: 'Use "tell" before a person ("tell me"), not "say me".',
    },
    {
      regex: /\b(am|is|are|was|were|feel|very|really)\s+(boring)\s+(in|during|with)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => `${m[1]} bored ${m[3]}`,
      reason: 'Use "bored" for how a person feels; "boring" describes the activity.',
    },
    {
      regex: /\b(project|lesson|book|topic|class|movie|story|experiment)\s+is\s+(?:very|really|so)?\s*(interested)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => `${m[1]} is interesting`,
      reason: 'Use "interesting" to describe things/topics, not "interested".',
    },
    {
      regex: /\blooked\s+(?:a|the)\s+(movie|film|video|show|game)\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => m[0].replace(/^looked/i, (x) => preserveLeadingCase(x, 'watched')),
      reason: 'Use "watched" for movies, videos, and shows.',
    },
    {
      regex: /\bwins\s+(?:a\s+lot\s+of\s+)?money\b/gi,
      category: 'wrong_word_choice_semantic',
      correction: (m) => m[0].replace(/^wins/i, (x) => preserveLeadingCase(x, 'earns')),
      reason: 'Use "earn money" for a job, not "win money".',
    },
    // Unnatural collocations
    {
      regex: /\bstrong\s+rain\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => preserveLeadingCase(m[0], 'heavy rain'),
      reason: 'Natural collocation is "heavy rain", not "strong rain".',
    },
    {
      regex: /\bheavy\s+wind\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => preserveLeadingCase(m[0], 'strong wind'),
      reason: 'Natural collocation is "strong wind", not "heavy wind".',
    },
    {
      regex: /\b(make|makes|made)\s+(homework|a\s+mistake|a\s+decision)\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => {
        const noun = m[2].toLowerCase();
        if (noun === 'homework') {
          const v = m[1].toLowerCase() === 'made' ? 'did' : m[1].toLowerCase() === 'makes' ? 'does' : 'do';
          return `${preserveLeadingCase(m[1], v)} homework`;
        }
        return m[0];
      },
      reason: 'Use "do homework" (and "make a mistake / decision").',
    },
    {
      regex: /\b(do|does|did)\s+(a\s+mistake|mistakes|a\s+decision)\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => {
        const v = m[1].toLowerCase() === 'did' ? 'made' : m[1].toLowerCase() === 'does' ? 'makes' : 'make';
        return `${preserveLeadingCase(m[1], v)} ${m[2]}`;
      },
      reason: 'Use "make a mistake" / "make a decision", not "do".',
    },
    {
      regex: /\b(make|makes|made)\s+(a\s+photo|photos|pictures)\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => {
        const v = m[1].toLowerCase() === 'made' ? 'took' : m[1].toLowerCase() === 'makes' ? 'takes' : 'take';
        return `${preserveLeadingCase(m[1], v)} ${m[2]}`;
      },
      reason: 'Use "take a photo", not "make a photo".',
    },
    {
      regex: /\beat\s+medicine\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => preserveLeadingCase(m[0], 'take medicine'),
      reason: 'Use "take medicine", not "eat medicine".',
    },
    {
      regex: /\bdrink\s+soup\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => preserveLeadingCase(m[0], 'have soup'),
      reason: 'Use "eat soup" or "have soup", not "drink soup".',
    },
    {
      regex: /\bgive\s+an\s+exam\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => preserveLeadingCase(m[0], 'take an exam'),
      reason: 'Students "take an exam" (teachers "give an exam").',
    },
    {
      regex: /\b(open|close)\s+the\s+(light|lights|fan|tv|television|air\s+conditioner|ac|computer|laptop)\b/gi,
      category: 'unnatural_collocation',
      correction: (m) => {
        const action = m[1].toLowerCase() === 'open' ? 'turn on' : 'turn off';
        return `${preserveLeadingCase(m[1], action)} the ${m[2]}`;
      },
      reason: 'Use "turn on / turn off" for lights and electronics.',
    },
    // Redundant wording / pleonasm
    {
      regex: /\b(return|reply)\s+back\b/gi,
      category: 'redundant_wording_or_pleonasm',
      correction: (m) => m[1],
      reason: 'Remove the redundant "back" after "return" or "reply".',
    },
    {
      regex: /\brepeat\s+(?:that\s+|the\s+\w+\s+)?(again)\b/gi,
      category: 'redundant_wording_or_pleonasm',
      correction: () => '',
      reason: '"Repeat" already means "again"; remove "again".',
      spanGroup: 1,
    },
    {
      regex: /\benter\s+inside\b/gi,
      category: 'redundant_wording_or_pleonasm',
      correction: (m) => preserveLeadingCase(m[0], 'enter'),
      reason: 'Use "enter" without "inside".',
    },
    {
      regex: /\bdiscuss\s+about\b/gi,
      category: 'redundant_wording_or_pleonasm',
      correction: (m) => preserveLeadingCase(m[0], 'discuss'),
      reason: '"Discuss" does not need "about" ("discuss the topic").',
    },
    {
      regex: /\bcombine\s+together\b/gi,
      category: 'redundant_wording_or_pleonasm',
      correction: (m) => preserveLeadingCase(m[0], 'combine'),
      reason: '"Combine" already means "together".',
    },
    // Missing key content word
    {
      regex: /\b(i|he|she|it|we|they|you)\s+(very|really|so)\s+(happy|sad|tired|busy|hungry|thirsty|sorry|ready|excited|interested|afraid|sure|late|good|bad|nervous|proud|grateful)\b/gi,
      category: 'missing_key_content_word',
      correction: (m) => {
        const s = m[1].toLowerCase();
        const be = s === 'i' ? 'am' : s === 'he' || s === 'she' || s === 'it' ? 'is' : 'are';
        return `${m[1]} ${be} ${m[2]} ${m[3]}`;
      },
      reason: 'Include the linking verb "am/is/are" before adjectives.',
      priority: 92,
    },
    {
      regex: /\b(it|this|that|the\s+coffee|the\s+food|the\s+project|the\s+weather|my\s+friend|my\s+teacher)\s+(very|so|too|really)\s+(good|nice|great|delicious|expensive|cheap|important|helpful|interesting|difficult|easy|hard|hot|cold|warm|busy|kind|friendly)\b/gi,
      category: 'missing_key_content_word',
      correction: (m) => `${m[1]} is ${m[2]} ${m[3]}`,
      reason: 'Include "is" between the subject and adjective.',
      priority: 92,
    },
    {
      regex: /\b(i)\s+(a|an)\s+(iced\s+)?(coffee|latte|tea|croissant|sandwich|espresso|cappuccino|americano|matcha)\b/gi,
      category: 'missing_key_content_word',
      correction: (m) => `${m[1]} would like ${m[2]} ${m[3] ?? ''}${m[4]}`.replace(/\s{2,}/g, ' '),
      reason: 'Missing main verb (e.g., "I would like a...").',
      priority: 93,
    },
    // Idiom / fixed expression errors
    {
      regex: /\bin\s+the\s+other\s+hand\b/gi,
      category: 'idiom_or_fixed_expression_error',
      correction: (m) => preserveLeadingCase(m[0], 'on the other hand'),
      reason: 'The fixed expression is "on the other hand".',
    },
    {
      regex: /\bby\s+my\s+opinion\b/gi,
      category: 'idiom_or_fixed_expression_error',
      correction: (m) => preserveLeadingCase(m[0], 'in my opinion'),
      reason: 'Say "in my opinion", not "by my opinion".',
    },
    {
      regex: /\bfrom\s+my\s+view\s+of\s+point\b/gi,
      category: 'idiom_or_fixed_expression_error',
      correction: (m) => preserveLeadingCase(m[0], 'from my point of view'),
      reason: 'The fixed phrase is "from my point of view".',
    },
    {
      regex: /\btake\s+care\s+about\b/gi,
      category: 'idiom_or_fixed_expression_error',
      correction: (m) => preserveLeadingCase(m[0], 'take care of'),
      reason: 'Use "take care of", not "take care about".',
    },
    {
      regex: /\bat\s+the\s+final\s+of\s+the\s+day\b/gi,
      category: 'idiom_or_fixed_expression_error',
      correction: (m) => preserveLeadingCase(m[0], 'at the end of the day'),
      reason: 'The idiom is "at the end of the day".',
    },
    // Quantifier / measure word errors
    {
      regex: /\bhow\s+many\s+(money|time|homework|water|information|advice|furniture|traffic|sugar|milk|coffee|tea|rice)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${preserveLeadingCase(m[0], 'how much')} ${m[1]}`,
      reason: 'Use "how much" with uncountable nouns.',
    },
    {
      regex: /\bmany\s+(money|time|homework|water|information|advice|furniture|equipment|knowledge|traffic|luggage|baggage|research|sugar|milk|coffee|tea|rice|bread|news|music|weather)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${preserveLeadingCase(m[0], 'much')} ${m[1].toLowerCase()}`,
      reason: 'Use "much" or "a lot of" instead of "many" with uncountable nouns.',
    },
    {
      regex: /\b(how\s+much|too\s+much)\s+(people|students|friends|cups|coffees|lattes|books|days|hours|years|minutes|options|problems|questions|projects|cars|mistakes)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${m[1].replace(/much/i, 'many')} ${m[2]}`,
      reason: 'Use "many" instead of "much" with plural countable nouns.',
    },
    {
      regex: /\b(a\s+few)\s+(advice|information|homework|water|time|money|sugar|milk|coffee)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${preserveLeadingCase(m[1], 'a little')} ${m[2]}`,
      reason: 'Use "a little" (not "a few") with uncountable nouns.',
    },
    {
      regex: /\b(a\s+little)\s+(packets|cups|students|books|friends|questions|minutes)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${preserveLeadingCase(m[1], 'a few')} ${m[2]}`,
      reason: 'Use "a few" (not "a little") with plural countable nouns.',
    },
    {
      regex: /\b(less)\s+(students|people|friends|cups|books|mistakes|options|questions)\b/gi,
      category: 'wrong_quantifier_or_measure_word',
      correction: (m) => `${preserveLeadingCase(m[1], 'fewer')} ${m[2]}`,
      reason: 'Use "fewer" with plural countable nouns.',
    },
    // Literal Vietnamese calques
    {
      regex: /\b(i|he|she|we|they|you)\s+(have|has)\s+(\d+)\s+years?\s+old\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => {
        const s = m[1].toLowerCase();
        const be = s === 'i' ? 'am' : s === 'he' || s === 'she' ? 'is' : 'are';
        return `${m[1]} ${be} ${m[3]} years old`;
      },
      reason: 'Use "am/is/are ... years old", not "have ... years old".',
    },
    {
      regex: /\b(i)\s+(from)\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => `${m[1]} am from`,
      reason: 'Use "I am from..." instead of omitting "am".',
    },
    {
      regex: /\bhow\s+much\s+price\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => preserveLeadingCase(m[0], 'how much is it'),
      reason: 'Use "How much is it?" instead of "how much price".',
    },
    {
      regex: /\bhow\s+many\s+cost\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => preserveLeadingCase(m[0], 'how much does it cost'),
      reason: 'Use "How much does it cost?" instead of "how many cost".',
    },
    {
      regex: /\b(book|novel|movie|story|idea|project|report|manual|jacket|shirt|laptop|phone|notebook|coffee|latte|tea|friend|person|place|question|problem)\s+(interesting|boring|famous|cheap|expensive|short|long|simple|small|big|old|new|blue|red|green|black|white|hot|cold|iced|warm|good|bad|funny|kind|helpful|important|difficult|easy)\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => `${m[2]} ${m[1]}`,
      reason: 'Place adjectives BEFORE the noun in English (e.g., "interesting book").',
    },
    {
      regex: /\b(homework|assignments|tests|exercises|projects|reports|tasks|emails|plants|lessons|photos|quizzes|stamps|chores|meetings|books|friends|students|people|questions|problems)\s+many\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => {
        const noun = m[1].toLowerCase();
        const quant = noun === 'homework' ? 'a lot of' : 'so many';
        return `${preserveLeadingCase(m[1], quant)} ${noun}`;
      },
      reason: 'Place "so many / a lot of" BEFORE the noun, not after.',
    },
    {
      regex: /\b(very)\s+(like|love|enjoy|want|need|hate|miss|appreciate|prefer)\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => `${preserveLeadingCase(m[1], 'really')} ${m[2]}`,
      reason: 'Use "really" instead of "very" before verbs.',
    },
    {
      regex: /\bstudy\s+hardly\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => preserveLeadingCase(m[0], 'study hard'),
      reason: '"Hardly" means "almost not"; use "study hard".',
    },
    {
      regex: /\bspeak\s+english\s+(?:very\s+)?good\b/gi,
      category: 'false_friend_or_literal_calque',
      correction: (m) => preserveLeadingCase(m[0], m[0].toLowerCase().includes('very') ? 'speak English very well' : 'speak English well'),
      reason: 'Use the adverb "well" (not "good") after a verb.',
    },
  ];

  for (const rule of rules) {
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      const targetSpan = rule.spanGroup ? match[rule.spanGroup] : match[0];
      const offset = rule.spanGroup ? match[0].indexOf(targetSpan) : 0;
      const start = match.index + Math.max(0, offset);
      candidates.push({
        category: rule.category,
        span: targetSpan,
        correction: rule.correction(match),
        reasonShort: rule.reason,
        start,
        end: start + targetSpan.length,
        priority: rule.priority ?? 90,
      });
    }
  }

  // Pragmatic mismatch checks based on active scenario
  if (scenarioId.includes('coffee') || scenarioId.includes('ordering') || scenarioId.includes('food')) {
    if (/\b(turn\s+left|turn\s+right|traffic\s+light|walk\s+two\s+blocks)\b/i.test(text) && !/\b(coffee|latte|tea|drink|order|cafe|café)\b/i.test(text)) {
      candidates.push({
        category: 'pragmatic_mismatch_off_topic_or_non_sequitur',
        span: text,
        correction: "I'd like an iced coffee, please.",
        reasonShort: 'This sounds like street directions rather than a café order.',
        start: 0,
        end: text.length,
        priority: 80,
      });
    }
  } else if (scenarioId.includes('direction')) {
    if (/\b(less\s+sugar|oat\s+milk|iced\s+latte|for\s+here\s+or\s+to\s+go)\b/i.test(text) && !/\b(where|street|station|walk|turn|left|right|block|cafe|café)\b/i.test(text)) {
      candidates.push({
        category: 'pragmatic_mismatch_off_topic_or_non_sequitur',
        span: text,
        correction: 'Could you tell me where the nearest station is?',
        reasonShort: 'This sounds like a drink order rather than asking for directions.',
        start: 0,
        end: text.length,
        priority: 80,
      });
    }
  }
}

// --------------------------------------------------------------------------- //
// D. Verb Tense, Aspect, Auxiliaries, Modals, Gerund/Infinitive, Voice, Cond.
// --------------------------------------------------------------------------- //
function conjugate3rdPersonSingular(verb: string): string {
  const lower = verb.toLowerCase();
  if (lower === 'have') return 'has';
  if (lower === 'do') return 'does';
  if (lower === 'go') return 'goes';
  if (/(s|sh|ch|x|z|o)$/i.test(lower)) return `${verb}es`;
  if (/[^aeiou]y$/i.test(lower)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

function detectVerbAndTenseErrors(
  text: string,
  tokens: TokenSpan[],
  candidates: SpanCandidate[]
): void {
  const presentVerbList =
    'go|like|love|want|need|know|think|make|work|live|play|study|speak|say|eat|drink|come|do|take|give|get|see|look|feel|seem|become|help|show|mean|keep|start|begin|try|ask|use|find|tell|call|wait|stay|run|pay|buy|sell|cost|taste|smell|sound|depend|belong|agree|disagree|prefer|enjoy|hope|plan';

  const rules: Array<{
    regex: RegExp;
    category: AgentA2Category;
    correction: (m: RegExpExecArray) => string;
    reason: string;
    priority?: number;
    spanGroup?: number;
  }> = [
    // Wrong verb form after auxiliary or modal
    {
      regex: /\b(did|didn't|did\s+not)\s+(went|came|saw|did|ate|bought|took|made|gave|got|had|was|were|watched|visited|played|worked|studied|finished|started|walked|talked|helped|told|said|spoke|wrote|met|found|thought|felt|wanted|needed|tried|called|asked|waited|stayed|learned|brought|heard|slept|ran|spent|left|forgot|began|drank|won|paid|sent|taught|caught|broke|chose|wore|swam|sang|flew|drove|ordered|arrived|decided|enjoyed|liked)\b/gi,
      category: 'wrong_verb_form_after_auxiliary_or_modal',
      correction: (m) => `${m[1]} ${PAST_TO_BASE_MAP[m[2].toLowerCase()] ?? m[2].toLowerCase()}`,
      reason: 'Use the base verb after "did" or "didn\'t".',
      priority: 95,
    },
    {
      regex: /\b(can|could|will|would|should|must|may|might)\s+to\s+([a-z]+)\b/gi,
      category: 'wrong_verb_form_after_auxiliary_or_modal',
      correction: (m) => `${m[1]} ${m[2]}`,
      reason: 'Do not use "to" after modal verbs.',
      priority: 94,
    },
    {
      regex: /\b(can|could|will|would|should|must|may|might)\s+(goes|went|going|wants|likes|ordered|buying|speaks|spoke|did|made|had|has)\b/gi,
      category: 'wrong_verb_form_after_auxiliary_or_modal',
      correction: (m) => {
        const baseMap: Record<string, string> = {
          goes: 'go', went: 'go', going: 'go', wants: 'want', likes: 'like',
          ordered: 'order', buying: 'buy', speaks: 'speak', spoke: 'speak',
          did: 'do', made: 'make', had: 'have', has: 'have',
        };
        return `${m[1]} ${baseMap[m[2].toLowerCase()] ?? m[2].toLowerCase()}`;
      },
      reason: 'Use the base verb after modal verbs.',
      priority: 93,
    },
    {
      regex: /\bto\s+(went|came|saw|ate|bought|did|had|goes|likes|wants|needs|ordered)\b/gi,
      category: 'wrong_verb_form_after_auxiliary_or_modal',
      correction: (m) => `to ${PAST_TO_BASE_MAP[m[1].toLowerCase()] ?? m[1].toLowerCase()}`,
      reason: 'Use the base verb after "to".',
      priority: 93,
    },
    {
      regex: /\b(buyed|goed|eated|drinked|comed|taked|gived|maked|writed|speaked|runned|finded|thinked|feeled|sleeped|keeped|teached|catched|breaked|choosed|drived|knowed|sayed)\b/gi,
      category: 'wrong_tense_past_vs_present',
      correction: (m) => {
        const irregularMap: Record<string, string> = {
          buyed: 'bought', goed: 'went', eated: 'ate', drinked: 'drank',
          comed: 'came', taked: 'took', gived: 'gave', maked: 'made',
          writed: 'wrote', speaked: 'spoke', runned: 'ran', finded: 'found',
          thinked: 'thought', feeled: 'felt', sleeped: 'slept', keeped: 'kept',
          teached: 'taught', catched: 'caught', breaked: 'broke', choosed: 'chose',
          drived: 'drove', knowed: 'knew', sayed: 'said',
        };
        return preserveLeadingCase(m[0], irregularMap[m[1].toLowerCase()] ?? m[1].toLowerCase());
      },
      reason: 'Use the standard irregular past tense form instead of adding "-ed".',
      priority: 95,
    },
    // Subject-verb agreement
    {
      regex: /\b(he|she|it)\s+(don't|do\s+not)\b/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => `${m[1]} doesn't`,
      reason: 'Use "doesn\'t" with singular 3rd-person subjects.',
    },
    {
      regex: /\b(he|she|it)\s+(have)\b/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => `${m[1]} has`,
      reason: 'Use "has" with singular 3rd-person subjects.',
    },
    {
      regex: /\b(he|she|it)\s+(are|were)\b/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => `${m[1]} ${m[2].toLowerCase() === 'are' ? 'is' : 'was'}`,
      reason: 'Use singular "is/was" with "he/she/it".',
    },
    {
      regex: new RegExp(`\\b(he|she|it)\\s+(${presentVerbList})\\b`, 'gi'),
      category: 'subject_verb_agreement_error',
      correction: (m) => `${m[1]} ${conjugate3rdPersonSingular(m[2])}`,
      reason: 'Add -s/-es to 3rd-person singular present verbs.',
    },
    {
      regex: new RegExp(
        `\\b(my\\s+(?:friend|sister|brother|mother|father|mom|dad|teacher|partner|teammate|classmate|boss|manager)|the\\s+(?:teacher|student|barista|customer|project|filter|system|school|company|bus|train|weather|coffee|food)|this\\s+(?:book|cafe|café|place|idea|project|app)|that\\s+(?:place|guy|girl)|everyone|everybody|someone|somebody|anyone|anybody|no\\s+one|nobody|everything|nothing)\\s+(don't|have|are|were|${presentVerbList})\\b`,
        'gi'
      ),
      category: 'subject_verb_agreement_error',
      correction: (m) => {
        const v = m[2].toLowerCase();
        if (v === "don't") return `${m[1]} doesn't`;
        if (v === 'are') return `${m[1]} is`;
        if (v === 'were') return `${m[1]} was`;
        return `${m[1]} ${conjugate3rdPersonSingular(m[2])}`;
      },
      reason: 'Singular subject requires singular verb form (-s/-es, is, has, doesn\'t).',
      priority: 91,
    },
    {
      regex: /\b(they|we|you)\s+(is|was|has|doesn't|does\s+not)\b/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => {
        const v = m[2].toLowerCase();
        const fixed = v === 'is' ? 'are' : v === 'was' ? 'were' : v === 'has' ? 'have' : "don't";
        return `${m[1]} ${fixed}`;
      },
      reason: 'Match plural/2nd-person subject with a plural verb.',
    },
    {
      regex: /\b(i)\s+(is|are|were|has|doesn't|does\s+not)\b/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => {
        const v = m[2].toLowerCase();
        const fixed = v === 'is' || v === 'are' ? 'am' : v === 'were' ? 'was' : v === 'has' ? 'have' : "don't";
        return `${m[1]} ${fixed}`;
      },
      reason: 'Use "am", "was", "have", or "don\'t" with "I".',
    },
    {
      regex: /\bthere\s+(have|has)\s+(?!been\b|to\b|had\b)((?:\d+|a|an|one|many|much|lots?\s+of|a\s+lot\s+of|plenty\s+of|several|some|few|a\s+few|two|three|four|five|six|seven|eight|nine|ten|no|good|nice|many\s+more)\b)/gi,
      category: 'subject_verb_agreement_error',
      correction: (m) => {
        const quantifier = m[2].toLowerCase();
        const isSingular = /^(?:a|an|one|1|much)$/.test(quantifier);
        return `${preserveLeadingCase(m[0], isSingular ? 'there is' : 'there are')} ${m[2]}`;
      },
      reason: 'Use "there is / there are" instead of "there have / there has".',
      priority: 94,
    },
    // Wrong continuous vs simple aspect (stative verbs)
    {
      regex: /\b(am|is|are|was|were|'m|'re|'s)\s+(knowing|wanting|liking|loving|needing|understanding|belonging|preferring|agreeing)\b/gi,
      category: 'wrong_continuous_vs_simple_aspect',
      correction: (m) => {
        const baseMap: Record<string, string> = {
          knowing: 'know', wanting: 'want', liking: 'like', loving: 'love',
          needing: 'need', understanding: 'understand', belonging: 'belong',
          preferring: 'prefer', agreeing: 'agree',
        };
        return baseMap[m[2].toLowerCase()] ?? m[2];
      },
      reason: 'Stative verbs like "know", "want", "like", "need", and "understand" do not normally take "-ing".',
      priority: 93,
    },
    {
      regex: /\b(i|we|you|they|he|she|it)\s+(am|is|are)\s+(agree|disagree|understand|know|like|love|want|need|hate|prefer|depend|belong|seem)\b/gi,
      category: 'wrong_continuous_vs_simple_aspect',
      correction: (m) => {
        const subj = m[1].toLowerCase();
        const verb = subj === 'he' || subj === 'she' || subj === 'it' ? conjugate3rdPersonSingular(m[3]) : m[3].toLowerCase();
        return `${m[1]} ${verb}`;
      },
      reason: 'Do not use "am/is/are" before stative verbs like "agree" or "know".',
      priority: 94,
    },
    // Missing auxiliary / helping verb
    {
      regex: /\b(where|why|when)\s+(you|they|we|he|she)\s+([a-z]+ing)\b/gi,
      category: 'missing_auxiliary_or_helping_verb',
      correction: (m) => `${m[1]} ${m[2].toLowerCase() === 'he' || m[2].toLowerCase() === 'she' ? 'is' : 'are'} ${m[2]} ${m[3]}`,
      reason: 'Include the auxiliary "is/are" in continuous questions.',
      priority: 92,
    },
    {
      regex: /\b(what|where|why|when)\s+(you|they|we)\s+(go|went|do|want|like|think|live|work|study|come|buy|eat|drink)\b/gi,
      category: 'missing_auxiliary_or_helping_verb',
      correction: (m) => {
        const isPast = m[3].toLowerCase() === 'went';
        return `${m[1]} ${isPast ? 'did' : 'do'} ${m[2]} ${isPast ? 'go' : m[3].toLowerCase()}`;
      },
      reason: 'Include the auxiliary "do/did" in wh-questions.',
      priority: 91,
    },
    {
      regex: /\b(i|we|you|they|he|she)\s+(been\s+[a-z]+ing)\b/gi,
      category: 'missing_auxiliary_or_helping_verb',
      correction: (m) => `${m[1]} ${m[1].toLowerCase() === 'he' || m[1].toLowerCase() === 'she' ? 'has' : 'have'} ${m[2]}`,
      reason: 'Include "have/has" before "been + -ing".',
      priority: 92,
    },
    // Gerund vs infinitive
    {
      regex: /\b(want|would\s+like|need|hope|decide|decided|plan|planned|try|tried|forget|forgot|remember|remembered)\s+(order|buy|eat|drink|go|see|try|have|get|make|visit|study|learn|speak|practice|read|write|check|find|take|help|ask|stay|work|meet|play|watch)\b/gi,
      category: 'gerund_vs_infinitive_error',
      correction: (m) => `${m[1]} to ${m[2].toLowerCase()}`,
      reason: 'Add "to" before the second verb ("want to order").',
      priority: 93,
    },
    {
      regex: /\b(?:enjoy|enjoyed|finish|finished|avoid|avoided|mind|suggest|suggested|practice|practiced|keep|kept|consider|considered)\s+(to\s+([a-z]+))\b/gi,
      category: 'gerund_vs_infinitive_error',
      correction: (m) => {
        const v = m[2].toLowerCase();
        return v.endsWith('e') && !v.endsWith('ee') ? `${v.slice(0, -1)}ing` : `${v}ing`;
      },
      reason: 'Use the "-ing" gerund form after "enjoy", "finish", "suggest", "practice".',
      priority: 92,
      spanGroup: 1,
    },
    {
      regex: /\b(thank\s+you\s+for|thanks\s+for|good\s+at|bad\s+at|interested\s+in|afraid\s+of|tired\s+of|before|after|without|instead\s+of)\s+(help|speak|learn|study|read|write|work|order|drink|eat|go|come|make|take|buy|play|watch|listen|wait|ask|say|tell)\b/gi,
      category: 'gerund_vs_infinitive_error',
      correction: (m) => {
        const v = m[2].toLowerCase();
        const gerund = v.endsWith('e') && !v.endsWith('ee') ? `${v.slice(0, -1)}ing` : `${v}ing`;
        return `${m[1]} ${gerund}`;
      },
      reason: 'Use the "-ing" verb form after a preposition.',
      priority: 91,
    },
    // Passive vs active voice
    {
      regex: /\b(was|were|is|are)\s+(wrote|make|build|ate|speak|took|check)\b/gi,
      category: 'passive_vs_active_voice_error',
      correction: (m) => {
        const pp: Record<string, string> = {
          wrote: 'written', make: 'made', build: 'built', ate: 'eaten',
          speak: 'spoken', took: 'taken', check: 'checked',
        };
        return `${m[1]} ${pp[m[2].toLowerCase()] ?? m[2]}`;
      },
      reason: 'Use the past participle (V3) in passive voice ("was written / was made").',
      priority: 93,
    },
    // Modal politeness / combination errors
    {
      regex: /\byou\s+must\s+give\s+me\b/gi,
      category: 'modal_verb_meaning_or_politeness_error',
      correction: (m) => preserveLeadingCase(m[0], 'Could you give me'),
      reason: '"You must give me" is too demanding; use "Could I have..." or "Could you give me...".',
      priority: 92,
    },
    {
      regex: /\b(would\s+can|can\s+must)\b/gi,
      category: 'modal_verb_meaning_or_politeness_error',
      correction: (m) => preserveLeadingCase(m[0], 'could'),
      reason: 'Do not stack two modal verbs together ("would can" → "could").',
      priority: 93,
    },
    // Conditionals
    {
      regex: /\bif\s+(i|you|he|she|we|they|it)\s+will\s+([a-z]+)\b/gi,
      category: 'conditional_or_hypothetical_error',
      correction: (m) => `if ${m[1]} ${m[2]}`,
      reason: 'Do not use "will" in the "if"-clause of a conditional sentence.',
      priority: 92,
    },
    {
      regex: /\bif\s+i\s+was\s+you\b/gi,
      category: 'conditional_or_hypothetical_error',
      correction: (m) => preserveLeadingCase(m[0], 'if I were you'),
      reason: 'Use "If I were you" for hypothetical advice.',
      priority: 92,
    },
  ];

  for (const rule of rules) {
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      if (rule.category === 'subject_verb_agreement_error') {
        const prefixText = text.slice(Math.max(0, match.index - 24), match.index);
        if (
          /\b(?:does|doesn't|did|didn't|can|can't|could|couldn't|will|won't|would|wouldn't|should|shouldn't|may|might|must)\s+$/i.test(
            prefixText
          )
        ) {
          continue;
        }
        if (
          /\bwere\b/i.test(match[0]) &&
          /\b(?:if|wish|wishes|wished|as\s+if|as\s+though|suppose)\s+$/i.test(prefixText)
        ) {
          continue;
        }
        // In past-time sentences ("Last week she go..."), let missing_past_tense_marker fix go->went instead of go->goes
        if (
          PAST_TIME_MARKER_REGEX.test(text) &&
          match[2] &&
          PAST_TENSE_VERB_MAP.has(match[2].toLowerCase()) &&
          !/\bthere\s+(?:have|has)\b/i.test(match[0])
        ) {
          continue;
        }
      }
      const targetSpan = rule.spanGroup ? match[rule.spanGroup] : match[0];
      const offset = rule.spanGroup ? match[0].indexOf(targetSpan) : 0;
      const start = match.index + Math.max(0, offset);
      candidates.push({
        category: rule.category,
        span: targetSpan,
        correction: rule.correction(match),
        reasonShort: rule.reason,
        start,
        end: start + targetSpan.length,
        priority: rule.priority ?? 91,
      });
    }
  }

  // Wrong tense: past verb in future/habitual sentence ("Every day she went", "She went tomorrow")
  if (FUTURE_TIME_MARKER_REGEX.test(text) || /\bevery\s+(?:day|morning|week)\b/i.test(text)) {
    const isFuture = FUTURE_TIME_MARKER_REGEX.test(text);
    const pastInNonPast = /\b(i|we|you|they|he|she)\s+(went|came|saw|ate|bought|studied|worked|walked|visited|ordered|drank)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = pastInNonPast.exec(text)) !== null) {
      const base = PAST_TO_BASE_MAP[m[2].toLowerCase()] ?? m[2];
      const subj = m[1].toLowerCase();
      const fixedVerb = isFuture
        ? `will ${base}`
        : subj === 'he' || subj === 'she'
          ? conjugate3rdPersonSingular(base)
          : base;
      candidates.push({
        category: 'wrong_tense_past_vs_present',
        span: m[0],
        correction: `${m[1]} ${fixedVerb}`,
        reasonShort: isFuture ? 'Use future "will" with tomorrow/next week.' : 'Use simple present for daily habits.',
        start: m.index,
        end: m.index + m[0].length,
        priority: 91,
      });
    }
  }

  // Missing past tense marker in past-time context ("Yesterday I walk to school")
  if (PAST_TIME_MARKER_REGEX.test(text)) {
    const negPastRegex = /\b(don't|doesn't|do\s+not|does\s+not)\b/gi;
    let negMatch: RegExpExecArray | null;
    while ((negMatch = negPastRegex.exec(text)) !== null) {
      candidates.push({
        category: 'missing_past_tense_marker',
        span: negMatch[0],
        correction: preserveLeadingCase(negMatch[0], "didn't"),
        reasonShort: 'Use "didn\'t" for negative past-tense statements.',
        start: negMatch.index,
        end: negMatch.index + negMatch[0].length,
        priority: 93,
      });
    }

    const clauseSubjectPrev = new Set([
      'i', 'we', 'you', 'they', 'he', 'she', 'it', 'yesterday', 'then', 'and', 'also', 'so', 'but',
      'friend', 'friends', 'family', 'sister', 'brother', 'mother', 'father', 'teacher', 'student', 'students',
    ]);
    const preVerbalAdverbs = new Set(['still', 'also', 'just', 'always', 'never', 'often', 'almost', 'really']);
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const pastForm = PAST_TENSE_VERB_MAP.get(tok.lower);
      if (!pastForm) continue;
      if ((tok.lower === 'want' || tok.lower === 'need') && tokens[i + 1]?.lower === 'to') {
        if (/\b(now|today|right\s+now)\b/i.test(text.slice(tok.start))) continue;
      }
      const prev = i > 0 ? tokens[i - 1].lower : '';
      if (MODAL_OR_AUX_BEFORE_VERB.has(prev)) continue;
      const prev2 = i > 1 ? tokens[i - 2].lower : '';
      const looksLikePredicate =
        i > 0 &&
        (clauseSubjectPrev.has(prev) ||
          DETERMINERS.has(prev2) ||
          (preVerbalAdverbs.has(prev) && clauseSubjectPrev.has(prev2)));
      if (!looksLikePredicate) continue;

      candidates.push({
        category: 'missing_past_tense_marker',
        span: tok.word,
        correction: preserveLeadingCase(tok.word, pastForm),
        reasonShort: `Use past tense "${pastForm}" with past-time context.`,
        start: tok.start,
        end: tok.end,
        priority: 89,
      });
    }
  }
}

// --------------------------------------------------------------------------- //
// E. Nouns, Articles, Pronouns & Determiners
// --------------------------------------------------------------------------- //
function detectNounArticlePronounErrors(
  text: string,
  candidates: SpanCandidate[]
): void {
  // 1. a vs an
  const articleRegex = /\b(a|an)\s+([a-z]+)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = articleRegex.exec(text)) !== null) {
    const article = match[1];
    const noun = match[2];
    const nounLower = noun.toLowerCase();
    if (
      CORE_ENGLISH_WORDS.has(nounLower) &&
      nounLower.length <= 3 &&
      !['hour', 'egg', 'ant', 'arm', 'ear', 'eye', 'ice', 'owl'].includes(nounLower)
    ) {
      continue;
    }
    const expected = chooseIndefiniteArticle(nounLower);
    if (article.toLowerCase() !== expected) {
      candidates.push({
        category: 'superfluous_or_wrong_article',
        span: match[0],
        correction: `${preserveLeadingCase(article, expected)} ${noun}`,
        reasonShort: expected === 'an' ? `Use "an" before the vowel sound in "${noun}".` : `Use "a" before the consonant sound in "${noun}".`,
        start: match.index,
        end: match.index + match[0].length,
        priority: 90,
      });
    }
  }

  // Superfluous "a/an" before uncountable or "the" before countries/meals
  const badArticleRules: Array<{ regex: RegExp; corr: (m: RegExpExecArray) => string; reason: string }> = [
    {
      regex: /\b(a|an)\s+(advice|information|homework|furniture|equipment|luggage|research)\b/gi,
      corr: (m) => `some ${m[2]}`,
      reason: 'Uncountable nouns cannot take "a/an" (use "some").',
    },
    {
      regex: /\bthe\s+(Vietnam|Hanoi|breakfast|lunch|dinner)\b/g,
      corr: (m) => m[1],
      reason: 'Do not use "the" before country/city names or everyday meals here.',
    },
  ];
  for (const rule of badArticleRules) {
    while ((match = rule.regex.exec(text)) !== null) {
      candidates.push({
        category: 'superfluous_or_wrong_article',
        span: match[0],
        correction: rule.corr(match),
        reasonShort: rule.reason,
        start: match.index,
        end: match.index + match[0].length,
        priority: 91,
      });
    }
  }

  // 2. Missing a/an/the
  const copulaMissingArticleRegex =
    /\b(i\s+am|i'm|he\s+is|he's|she\s+is|she's|it\s+is|it's|this\s+is|that\s+is|there\s+is)\s+(?:(very|really|so|quite)\s+)?(?:(good|great|nice|big|small|new|old|important|interesting|easy|hard|difficult|popular|helpful|useful|amazing|terrible|bad|friendly|warm|cold|hot|iced)\s+)?([a-z]+)\b/gi;
  while ((match = copulaMissingArticleRegex.exec(text)) !== null) {
    const noun = match[4];
    if (!SINGULAR_COUNTABLE_NOUNS.has(noun.toLowerCase())) continue;
    const adv = match[2];
    const adj = match[3];
    const art = chooseIndefiniteArticle(adv ?? adj ?? noun);
    const body = [adv, adj, noun].filter(Boolean).join(' ');
    candidates.push({
      category: 'missing_article_a_an_the',
      span: match[0],
      correction: `${match[1]} ${art} ${body}`,
      reasonShort: `Add "${art}" before the singular countable noun "${noun}".`,
      start: match.index,
      end: match.index + match[0].length,
      priority: 87,
    });
  }

  const verbMissingArticleRegex =
    /\b(want\s+to\s+order|want\s+to\s+buy|want\s+to\s+get|would\s+like|ordered?|buy|bought|want|need|have|has|had|got|make|made|see|saw|find|found|use|read|wrote|write|take)\s+(?:(hot|iced|cold|warm|small|medium|large|tall|grande|venti|big|new|old|good|great|nice|interesting|short|long|simple|cheap|expensive|oat|soy)\s+)?([a-z]+)\b/gi;
  while ((match = verbMissingArticleRegex.exec(text)) !== null) {
    const noun = match[3];
    const nounLower = noun.toLowerCase();
    if (!SINGULAR_COUNTABLE_NOUNS.has(nounLower)) continue;
    if (['care', 'sense', 'fun', 'time', 'place', 'part', 'milk', 'coffee', 'tea', 'water', 'breakfast', 'lunch', 'dinner'].includes(nounLower)) {
      continue;
    }
    const adj = match[2];
    const art = chooseIndefiniteArticle(adj ?? noun);
    const body = adj ? `${adj} ${noun}` : noun;
    candidates.push({
      category: 'missing_article_a_an_the',
      span: match[0],
      correction: `${match[1]} ${art} ${body}`,
      reasonShort: `Add "${art}" before the singular countable noun "${noun}".`,
      start: match.index,
      end: match.index + match[0].length,
      priority: 86,
    });
  }

  const fixedThePatterns: Array<{ regex: RegExp; correction: (m: RegExpExecArray) => string; reason: string; spanGroup?: number }> = [
    { regex: /\bin\s+(morning|afternoon|evening)\b/gi, correction: (m) => `${preserveLeadingCase(m[0], 'in')} the ${m[1].toLowerCase()}`, reason: 'Use "in the morning / afternoon / evening".' },
    { regex: /\b(at|on)\s+weekend\b/gi, correction: (m) => `${m[1]} the weekend`, reason: 'Use "on the weekend" or "at the weekend".' },
    { regex: /\b(go|went|walk|walked|come|came|drive|drove)\s+(to\s+(?:library|museum|station|subway|bank|hospital|airport|park|cinema|post\s+office|supermarket|cafe|café|restaurant))\b/gi, correction: (m) => m[2].replace(/^to\s+/i, 'to the '), reason: 'Add "the" before a specific public place.', spanGroup: 2 },
    { regex: /\bon\s+(left|right)\b/gi, correction: (m) => `${preserveLeadingCase(m[0], 'on')} the ${m[1].toLowerCase()}`, reason: 'Use "on the left" / "on the right".' },
    { regex: /\bat\s+(traffic\s+light|corner|counter|moment)\b/gi, correction: (m) => `${preserveLeadingCase(m[0], 'at')} the ${m[1].toLowerCase()}`, reason: 'Add "the" in "at the traffic light / corner / counter / moment".' },
  ];
  for (const rule of fixedThePatterns) {
    while ((match = rule.regex.exec(text)) !== null) {
      const targetSpan = rule.spanGroup ? match[rule.spanGroup] : match[0];
      const offset = rule.spanGroup ? match[0].indexOf(targetSpan) : 0;
      const start = match.index + Math.max(0, offset);
      candidates.push({
        category: 'missing_article_a_an_the',
        span: targetSpan,
        correction: rule.correction(match),
        reasonShort: rule.reason,
        start,
        end: start + targetSpan.length,
        priority: 88,
      });
    }
  }

  // 3. Plural -s omission on countable noun & uncountable pluralized
  const pluralRegex =
    /\b(two|three|four|five|six|seven|eight|nine|ten|many|several|few|a\s+few|both|multiple|various)\s+(student|friend|book|cup|coffee|latte|croissant|sandwich|apple|banana|orange|cake|cookie|egg|bottle|glass|day|week|month|year|hour|minute|block|street|question|reason|example|idea|thing|way|step|problem|project|skill|option|item|person|drink|teacher|classmate|mistake|error|word|sentence|topic|place|city|country|time|ticket|photo|picture|page|letter|bag|chair|table|room|car|bike)\b/gi;
  while ((match = pluralRegex.exec(text)) !== null) {
    candidates.push({
      category: 'plural_s_omission_on_countable_noun',
      span: match[0],
      correction: `${match[1]} ${pluralizeNoun(match[2])}`,
      reasonShort: 'Use the plural noun form after numbers and plural quantifiers.',
      start: match.index,
      end: match.index + match[0].length,
      priority: 89,
    });
  }

  const uncountRegex =
    /\b(informations|advices|homeworks|furnitures|equipments|knowledges|traffics|luggages|baggages|researches|moneys|vocabularies)\b/gi;
  while ((match = uncountRegex.exec(text)) !== null) {
    candidates.push({
      category: 'uncountable_noun_pluralized_or_counted',
      span: match[0],
      correction: preserveLeadingCase(match[1], match[1].toLowerCase().replace(/ies$/, 'y').replace(/s$/, '')),
      reasonShort: 'This noun is uncountable in English and does not take "-s".',
      start: match.index,
      end: match.index + match[0].length,
      priority: 93,
    });
  }

  // 4. Pronoun case, possessive, reflexive, demonstrative, relative
  const pronounRules: Array<{ regex: RegExp; category: AgentA2Category; corr: (m: RegExpExecArray) => string; reason: string; priority?: number; spanGroup?: number }> = [
    {
      regex: /(?:^|[.!?]\s+|\b(?:and|but|so|because|yesterday|today|this\s+morning|last\s+week)\s+|,\s+)(me)(?=\s+(?:want|like|need|have|had|am|was|went|can|will|would|don't|didn't|think|know|feel|see|work|study|live|order|ordered|buy|bought)\b)/gi,
      category: 'pronoun_case_or_form_error',
      corr: () => 'I',
      reason: 'Use the subject pronoun "I" before a verb, not "me".',
      priority: 96,
      spanGroup: 1,
    },
    {
      regex: /(?:^|[.!?]\s+|\b(?:and|but|so|because)\s+)((me)\s+(wants|likes|needs|has|is|are))\b/gi,
      category: 'pronoun_case_or_form_error',
      corr: (m) => {
        const v = m[3].toLowerCase();
        const fixedVerb =
          v === 'wants' ? 'want'
          : v === 'likes' ? 'like'
          : v === 'needs' ? 'need'
          : v === 'has' ? 'have'
          : 'am';
        return `I ${fixedVerb}`;
      },
      reason: 'Use the subject pronoun "I" with the matching verb form ("I want / I am"), not "me wants / me is".',
      priority: 96,
      spanGroup: 1,
    },
    { regex: /\bMe\s+and\s+([A-Z][a-z]+)\b/g, category: 'pronoun_case_or_form_error', corr: (m) => `${m[1]} and I`, reason: 'Use subject pronoun "I" ("... and I"), not "Me and ...".' },
    { regex: /(?:^|[.!?]\s+)((him|her|them)(?=\s+(?:is|are|was|were|went|ordered|bought|likes|wants|needs|has|have|can|will)\b))/gi, category: 'pronoun_case_or_form_error', corr: (m) => (m[2].toLowerCase() === 'him' ? 'He' : m[2].toLowerCase() === 'her' ? 'She' : 'They'), reason: 'Use subject pronoun (He/She/They) before a verb.', priority: 95, spanGroup: 1 },
    { regex: /\b(to|for|with|give|tell|ask)\s+(I)\b/g, category: 'pronoun_case_or_form_error', corr: (m) => `${m[1]} me`, reason: 'Use object pronoun "me" after a verb or preposition.' },
    { regex: /\b(friend|friends|sister|brother|mother|father|teacher|teammate|classmate|partner|neighbour|neighbor|name|idea|phone|house|room|car|laptop|book|notebook)\s+of\s+(me|him|her|them|us)\b/gi, category: 'possessive_structure_error', corr: (m) => { const p: Record<string, string> = { me: 'my', him: 'his', her: 'her', them: 'their', us: 'our' }; return `${p[m[2].toLowerCase()] ?? 'my'} ${m[1].toLowerCase()}`; }, reason: 'Use a possessive determiner (my/his/her/their) instead of "of me/him/her".' },
    { regex: /\ba\s+student\b[^.!?]{2,40}?\b(its)\b/gi, category: 'pronoun_reference_or_antecedent_unclear', corr: (m) => m[0].replace(/\bits\b/i, 'their'), reason: 'Use "their" (or "his/her") to refer to a person, not "its".' },
    { regex: /\b(this|that)\s+(books|cups|lattes|drinks|friends|students|options|questions|ideas|pens|notebooks)\b/gi, category: 'demonstrative_or_determiner_error', corr: (m) => `${m[1].toLowerCase() === 'this' ? 'these' : 'those'} ${m[2]}`, reason: 'Use plural "these/those" with plural nouns.' },
    { regex: /\b(these|those)\s+(book|cup|latte|drink|friend|student|option|question|idea|pen|notebook)\b/gi, category: 'demonstrative_or_determiner_error', corr: (m) => `${m[1].toLowerCase() === 'these' ? 'this' : 'that'} ${m[2]}`, reason: 'Use singular "this/that" with singular nouns.' },
    { regex: /\b(don't|doesn't)\s+have\s+(some)\b/gi, category: 'demonstrative_or_determiner_error', corr: (m) => `${m[1]} have any`, reason: 'Use "any" instead of "some" in negative sentences.' },
    { regex: /\b(hisself|theirselves)\b/gi, category: 'reflexive_pronoun_error', corr: (m) => (m[1].toLowerCase() === 'hisself' ? 'himself' : 'themselves'), reason: 'Standard reflexive forms are "himself" and "themselves".' },
    { regex: /\b(i)\s+(hurt|taught|introduced|prepared)\s+(me)\b/gi, category: 'reflexive_pronoun_error', corr: (m) => `${m[1]} ${m[2]} myself`, reason: 'Use reflexive pronoun "myself" when subject and object are the same person.' },
    { regex: /\bthe\s+(person|student|teacher|friend|barista|girl|boy|man|woman)\s+(which)\b/gi, category: 'relative_pronoun_error', corr: (m) => `the ${m[1]} who`, reason: 'Use "who" (or "that") for people, not "which".' },
    { regex: /\bthe\s+(book|latte|coffee|laptop|notebook|project|filter|cup|phone|ticket)\s+(who)\b/gi, category: 'relative_pronoun_error', corr: (m) => `the ${m[1]} which`, reason: 'Use "which" (or "that") for things, not "who".' },
  ];
  for (const rule of pronounRules) {
    while ((match = rule.regex.exec(text)) !== null) {
      const span = rule.spanGroup ? match[rule.spanGroup] : match[0];
      const start = rule.spanGroup ? match.index + match[0].indexOf(span) : match.index;
      candidates.push({
        category: rule.category,
        span,
        correction: rule.corr(match),
        reasonShort: rule.reason,
        start,
        end: start + span.length,
        priority: rule.priority ?? 91,
      });
    }
  }
}

// --------------------------------------------------------------------------- //
// F. Prepositions, Word Order, Clauses, Negation, Comparatives, Tags, Syntax
// --------------------------------------------------------------------------- //
function detectPrepositionClauseAndSyntaxErrors(
  text: string,
  candidates: SpanCandidate[]
): void {
  const rules: Array<{
    regex: RegExp;
    category: AgentA2Category;
    corr: (m: RegExpExecArray) => string;
    reason: string;
    priority?: number;
    spanGroup?: number;
  }> = [
    // Time/place prepositions
    { regex: /\bin\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'on')} ${capitalizeWord(m[1])}`, reason: 'Use "on" with days of the week.' },
    { regex: /\b(at|on)\s+(the\s+)?(morning|afternoon|evening)\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'in')} the ${m[3].toLowerCase()}`, reason: 'Use "in the morning / afternoon / evening".' },
    { regex: /\b(in|on)\s+night\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'at')} night`, reason: 'Use "at night".' },
    { regex: /\bin\s+(?:the\s+)?weekend\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'on')} the weekend`, reason: 'Use "on the weekend" or "at the weekend".' },
    { regex: /\b(in|on)\s+(\d{1,2}\s*o'clock|\d{1,2}:\d{2})\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'at')} ${m[2]}`, reason: 'Use "at" with clock times.' },
    { regex: /\bin\s+the\s+(left|right)\b/gi, category: 'wrong_preposition_in_on_at_time_place', corr: (m) => `${preserveLeadingCase(m[0], 'on')} the ${m[1].toLowerCase()}`, reason: 'Use "on the left" / "on the right".' },

    // Verb/adj/noun + preposition
    { regex: /\bbad\s+in\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'bad at'), reason: 'Use "bad at" instead of "bad in".' },
    { regex: /\bdifferent\s+with\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'different from'), reason: 'Use "different from" instead of "different with".' },
    { regex: /\bsame\s+with\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'same as'), reason: 'Use "same as" instead of "same with".' },
    { regex: /\bmarried\s+with\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'married to'), reason: 'Use "married to" instead of "married with".' },
    { regex: /\bproud\s+about\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'proud of'), reason: 'Use "proud of" instead of "proud about".' },
    { regex: /\bfamous\s+(of|with)\b/gi, category: 'wrong_preposition_with_verb_adj_noun', corr: (m) => preserveLeadingCase(m[0], 'famous for'), reason: 'Use "famous for".' },

    // Missing or extra prepositions
    { regex: /\b(go|went|come|came|arrive|arrived|get|got|back)\s+to\s+home\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${m[1]} home`, reason: 'Do not use "to" before "home".' },
    { regex: /\bturn\s+to\s+(left|right)\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${preserveLeadingCase(m[0], 'turn')} ${m[1].toLowerCase()}`, reason: 'Say "turn left" or "turn right" without "to".' },
    { regex: /\b(explain)\s+(me|him|her|us|them)\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${m[1]} to ${m[2]}`, reason: 'Use "explain ... to me", not "explain me".' },
    { regex: /\b(tell|told|ask|asked)\s+to\s+(me|him|her|us|them|you)\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${m[1]} ${m[2]}`, reason: 'Do not use "to" after "tell" or "ask".' },
    { regex: /\blisten\s+(music|the\s+music|songs|podcast|podcasts|teacher|me|him|her)\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${preserveLeadingCase(m[0], 'listen')} to ${m[1]}`, reason: 'Use "listen to".' },
    { regex: /\b(wait|waiting|waited)\s+(me|you|him|her|us|them|the\s+bus|the\s+train|the\s+barista)\b/gi, category: 'missing_or_extra_preposition', corr: (m) => `${m[1]} for ${m[2]}`, reason: 'Use "wait for".' },

    // Question inversion & indirect question word order
    { regex: /\b(where|what|when|how)\s+(is|are|was|were)\s+(the\s+[a-z]+)\b/gi, category: 'word_order_question_inversion_error', corr: (m) => {
      // Only flag inside embedded/indirect questions ("tell me where is the station")
      return `${m[1]} ${m[3]} ${m[2]}`;
    }, reason: 'In indirect questions ("Could you tell me where..."), place the verb after the subject.' },
    { regex: /\bhow\s+much\s+(this|that)\s+([a-z]+)\s+costs\b/gi, category: 'word_order_question_inversion_error', corr: (m) => `how much does ${m[1]} ${m[2]} cost`, reason: 'Use "How much does this ... cost?" with "does" before the subject.' },

    // Adverb / modifier placement
    { regex: /\b(i|he|she|we|they|you)\s+(yesterday|last\s+week)\s+([a-z]+)\b/gi, category: 'word_order_adverb_or_modifier_placement', corr: (m) => `${m[1]} ${m[3]} ${m[2]}`, reason: 'Place time adverbs like "yesterday" at the beginning or end of the sentence.' },
    { regex: /\bspeak\s+(very\s+well)\s+(english)\b/gi, category: 'word_order_adverb_or_modifier_placement', corr: () => 'speak English very well', reason: 'Place the object ("English") before the manner adverb ("very well").' },

    // Negation errors
    { regex: /\b(i|we|you|they|he|she)\s+(no|not)\s+(have|want|like|know|need|go|eat|drink|agree|understand|think|remember)\b/gi, category: 'negation_error_double_or_wrong_do', corr: (m) => `${m[1]} ${m[1].toLowerCase() === 'he' || m[1].toLowerCase() === 'she' ? "doesn't" : "don't"} ${m[3]}`, reason: 'Use "don\'t/doesn\'t" to negate English verbs.', priority: 94 },
    { regex: /\b(don't|doesn't|didn't)\s+have\s+(no)\b/gi, category: 'negation_error_double_or_wrong_do', corr: (m) => `${m[1]} have any`, reason: 'Avoid double negatives ("don\'t have any", not "don\'t have no").', priority: 93 },

    // Conjunction / connector errors
    { regex: /\bbecause\b[^.!?]{2,80}?\b(so\s+([A-Za-z]+))/gi, category: 'conjunction_or_connector_error', corr: (m) => m[2], reason: 'Avoid using both "because" and "so" together.', spanGroup: 1 },
    { regex: /\b(although|even though|though)\b[^.!?]{2,80}?\b(but\s+([A-Za-z]+))/gi, category: 'conjunction_or_connector_error', corr: (m) => m[3], reason: 'Avoid using both "although/though" and "but" together.', spanGroup: 2 },
    { regex: /\bdespite\s+of\b/gi, category: 'conjunction_or_connector_error', corr: (m) => preserveLeadingCase(m[0], 'despite'), reason: 'Use "despite" (without "of") or "in spite of".' },
    { regex: /\bin\s+spite\s+(the|this|that|my|our)\b/gi, category: 'conjunction_or_connector_error', corr: (m) => `in spite of ${m[1]}`, reason: 'Include "of" in "in spite of".' },

    // Comparative / superlative errors
    { regex: /\bmore\s+(better|worse|faster|cheaper|easier|bigger|colder|hotter|taller)\b/gi, category: 'comparative_or_superlative_error', corr: (m) => m[1], reason: 'Do not combine "more" with a comparative adjective (e.g. "better", "faster").', priority: 93 },
    { regex: /\bmore\s+(good|bad|big|small|fast|cheap|easy|hard|tall|short|young|old|nice|high|low|long|hot|cold)\b/gi, category: 'comparative_or_superlative_error', corr: (m) => { const irr: Record<string, string> = { good: 'better', bad: 'worse', big: 'bigger', hot: 'hotter' }; const a = m[1].toLowerCase(); return irr[a] ?? (a.endsWith('e') ? `${a}r` : a.endsWith('y') ? `${a.slice(0, -1)}ier` : `${a}er`); }, reason: 'Use the comparative form (-er / better / worse) instead of "more".' },
    { regex: /\b(the\s+)?most\s+(best|worst|fastest|cheapest|easiest|biggest|good|bad)\b/gi, category: 'comparative_or_superlative_error', corr: (m) => { const irr: Record<string, string> = { good: 'best', bad: 'worst' }; const a = m[2].toLowerCase(); return `the ${irr[a] ?? a}`; }, reason: 'Use the superlative (-est / best / worst) without "most".' },

    // Reported speech
    { regex: /\b(asked|ask)\s+(?:me\s+)?(where|what|when)\s+(do|does|did|is|are|was|were)\s+(i|you|he|she|we|they|the\s+[a-z]+)\b/gi, category: 'reported_speech_backshift_or_order_error', corr: (m) => `${m[1]} ${m[2]} ${m[4]}`, reason: 'In reported questions, do not invert "do/did/is/was" before the subject.' },

    // Phrasal verb particle errors
    { regex: /\b(turn\s+off|turn\s+on|pick\s+up|put\s+on|take\s+off)\s+(it|him|her|them)\b/gi, category: 'phrasal_verb_particle_error', corr: (m) => { const parts = m[1].split(/\s+/); return `${parts[0]} ${m[2]} ${parts[1]}`; }, reason: 'Place object pronouns ("it/him/them") between the verb and particle ("turn it off").' },
    { regex: /\bfill\s+out\s+in\b/gi, category: 'phrasal_verb_particle_error', corr: (m) => preserveLeadingCase(m[0], 'fill out'), reason: 'Use "fill out" without extra "in".' },
    { regex: /\blook\s+after\s+for\b/gi, category: 'phrasal_verb_particle_error', corr: (m) => preserveLeadingCase(m[0], 'look after'), reason: 'Use "look after" without extra "for".' },

    // Tag questions
    { regex: /\b(you\s+like|you\s+want|she\s+is|he\s+went|let's\s+[a-z]+)[^.?!]{0,40},\s*(isn't\s+it|doesn't\s+she|didn't\s+it)\?/gi, category: 'tag_question_error', corr: (m) => m[0].replace(/(isn't\s+it|doesn't\s+she|didn't\s+it)\?$/i, m[1].toLowerCase().startsWith("let's") ? 'shall we?' : "don't you?"), reason: 'Match the question tag auxiliary and pronoun to the main clause.', spanGroup: 2 },

    // Comma splice / run-on
    { regex: /\b[a-z]+\s*,\s+(it\s+is|she\s+is|he\s+is|they\s+are|we\s+are|i\s+am)\s+(?:very|really|so)?\s*(delicious|refreshing|good|great|nice|popular|warm|cold|helpful)\b/gi, category: 'run_on_or_comma_splice', corr: (m) => m[0].replace(/,\s+/, ' because '), reason: 'Connect two complete clauses with a conjunction (e.g., "because" / "and") or semicolon, not just a comma.' },
  ];

  let match: RegExpExecArray | null;
  for (const rule of rules) {
    // Only trigger the embedded question-inversion check when preceded by "tell me / know / wonder / ask"
    const isEmbeddedQuestionRule = rule.category === 'word_order_question_inversion_error' && rule.regex.source.startsWith('\\b(where|what|when|how)');
    while ((match = rule.regex.exec(text)) !== null) {
      if (isEmbeddedQuestionRule) {
        const prefix = text.slice(0, match.index).toLowerCase();
        if (!/\b(tell\s+me|know|wonder|ask|asked|remember|explain)\s*$/.test(prefix)) {
          continue;
        }
      }
      const targetSpan = rule.spanGroup ? match[rule.spanGroup] : match[0];
      const offset = rule.spanGroup ? match[0].indexOf(targetSpan) : 0;
      const start = match.index + Math.max(0, offset);
      candidates.push({
        category: rule.category,
        span: targetSpan,
        correction: rule.corr(match),
        reasonShort: rule.reason,
        start,
        end: start + targetSpan.length,
        priority: rule.priority ?? 90,
      });
    }
  }

  // Standalone sentence fragment ("Because I wanted a coffee.")
  if (/^(because|although|when|which)\s+[^,;.]+[.?!]?$/i.test(text.trim()) && !text.includes(',')) {
    candidates.push({
      category: 'sentence_fragment_or_incomplete_thought',
      span: text,
      correction: text.replace(/^(because|although|when|which)\s+/i, ''),
      reasonShort: 'Complete the sentence with a main clause rather than leaving a dependent clause alone.',
      start: 0,
      end: text.length,
      priority: 82,
    });
  }
}

function detectClauseAndSentenceStructureErrors(
  text: string,
  candidates: SpanCandidate[]
): void {
  let match: RegExpExecArray | null;

  // 1. Missing copula "be" before predicative adjectives or origin/location prepositions
  //    e.g., "I very tired today", "She very happy", "The coffee very hot", "They from Vietnam"
  const isPastText = PAST_TIME_MARKER_REGEX.test(text);
  const missingCopulaPronounAdjRegex =
    /(?:^|[.!?]\s+|\b(?:and|but|so|because|yesterday|today|this\s+morning|last\s+week)\s+|,\s+)((i|me|he|she|it|we|they|you)\s+(?:(very|really|so|quite|too|a\s+bit)\s+)?(tired|happy|sad|busy|hungry|thirsty|cold|hot|sick|ready|late|early|sorry|afraid|excited|nervous|interested|worried|confused|good|great|fine|ok|okay|nice|kind|friendly|helpful|tall|short|young|old|free|full|sure|right|wrong))\b/gi;
  while ((match = missingCopulaPronounAdjRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const subj = match[2];
    const subjLow = subj.toLowerCase();
    const isMe = subjLow === 'me';
    const copula =
      subjLow === 'i' || isMe
        ? isPastText ? 'was' : 'am'
        : subjLow === 'he' || subjLow === 'she' || subjLow === 'it'
          ? isPastText ? 'was' : 'is'
          : isPastText ? 'were' : 'are';
    const fixedSubj = subjLow === 'i' || isMe ? 'I' : subj;
    const rest = fullSpan.slice(subj.length).trim();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: isMe ? 'pronoun_case_or_form_error' : 'missing_auxiliary_or_helping_verb',
      span: fullSpan,
      correction: `${fixedSubj} ${copula} ${rest}`,
      reasonShort: isMe
        ? `Use subject pronoun "I" + "${copula}" ("I ${copula} ...") instead of "me".`
        : `Add the linking verb "${copula}" between "${fixedSubj}" and the adjective.`,
      start,
      end: start + fullSpan.length,
      priority: 95,
    });
  }

  const missingCopulaNounAdjRegex =
    /(?:^|[.!?]\s+|\b(?:and|but|so|because)\s+)(((?:the|this|that|my|our|your)\s+(?:coffee|latte|tea|drink|drinks|food|weather|place|cafe|café|order|barista|friend|friends|people|project|room|bus|train|street))\s+(?:(very|really|so|quite|too)\s+)?(hot|cold|warm|cool|good|great|nice|delicious|tasty|refreshing|expensive|cheap|busy|crowded|quiet|far|near|helpful|friendly|ready|late|important|hard|easy))\b/gi;
  while ((match = missingCopulaNounAdjRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const subjPhrase = match[2];
    const isPlural = /\b(drinks|friends|people)\b/i.test(subjPhrase);
    const copula = isPlural ? 'are' : 'is';
    const rest = fullSpan.slice(subjPhrase.length).trim();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'missing_auxiliary_or_helping_verb',
      span: fullSpan,
      correction: `${subjPhrase} ${copula} ${rest}`,
      reasonShort: `Include "${copula}" before the adjective.`,
      start,
      end: start + fullSpan.length,
      priority: 94,
    });
  }

  const missingCopulaPrepRegex =
    /(?:^|[.!?]\s+|\b(?:and|but|so|because)\s+)((i|he|she|we|they|you)\s+(?:from\s+(?:vietnam|hanoi|saigon|ho\s+chi\s+minh|hue|da\s+nang|[A-Z][a-z]+)|at\s+(?:home|work|school|the\s+cafe|the\s+office|the\s+library)|in\s+(?:class|bed|town|hanoi|vietnam|the\s+cafe|the\s+library)))\b/gi;
  while ((match = missingCopulaPrepRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const subj = match[2];
    const subjLow = subj.toLowerCase();
    const copula = subjLow === 'i' ? 'am' : subjLow === 'he' || subjLow === 'she' ? 'is' : 'are';
    const fixedSubj = subjLow === 'i' ? 'I' : subj;
    const rest = fullSpan.slice(subj.length).trim();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'missing_auxiliary_or_helping_verb',
      span: fullSpan,
      correction: `${fixedSubj} ${copula} ${rest}`,
      reasonShort: `Add "${copula}" ("${fixedSubj} ${copula} ...") before location or origin phrases.`,
      start,
      end: start + fullSpan.length,
      priority: 94,
    });
  }

  // 2. Standalone "How to + verb..." direct question (L1 Vietnamese calque)
  //    Avoid matching statements with a main verb later ("How to solve it is easy").
  const standaloneHowToRegex =
    /(?:^|[.!?]\s+)(how\s+to\s+([a-z]+)\b)/gi;
  while ((match = standaloneHowToRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const verb = match[2].toLowerCase();
    const restOfSentence = text.slice(match.index + match[0].length);
    if (/\b(?:is|are|was|were|can\s+be|helps)\b/i.test(restOfSentence) && !text.trim().endsWith('?')) {
      continue;
    }
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'word_order_question_inversion_error',
      span: fullSpan,
      correction: `${preserveLeadingCase(fullSpan, 'how')} do I ${verb}`,
      reasonShort: 'In direct questions, use "How do I..." or "How can I..." instead of "How to...".',
      start,
      end: start + fullSpan.length,
      priority: 93,
    });
  }

  // 3. Direct wh-question missing auxiliary or using "no/not" ("Why you no come?", "Why you don't go?", "Where she live?")
  const whNoNegRegex =
    /(?:^|[.!?]\s+)((why|where|what|when)\s+(you|they|we|he|she|i)\s+(no|not)\s+([a-z]+))\b/gi;
  while ((match = whNoNegRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const wh = match[2];
    const subj = match[3];
    const verb = match[5].toLowerCase();
    const subjLow = subj.toLowerCase();
    const fixedSubj = subjLow === 'i' ? 'I' : subjLow;
    const isPast = PAST_TIME_MARKER_REGEX.test(text);
    const negAux = isPast
      ? "didn't"
      : subjLow === 'he' || subjLow === 'she'
        ? "doesn't"
        : "don't";
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'negation_error_double_or_wrong_do',
      span: fullSpan,
      correction: `${preserveLeadingCase(wh, wh.toLowerCase())} ${negAux} ${fixedSubj} ${verb}`,
      reasonShort: `Use "${negAux} ${fixedSubj} ${verb}" in negative questions instead of "${subj} ${match[4]} ${verb}".`,
      start,
      end: start + fullSpan.length,
      priority: 96,
    });
  }

  const whInvertedNegAuxRegex =
    /(?:^|[.!?]\s+)((why|where|what|when)\s+(you|they|we|he|she)\s+(don't|doesn't|didn't|can't|won't|aren't|isn't)\s+([a-z]+))\b/gi;
  while ((match = whInvertedNegAuxRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const wh = match[2];
    const subj = match[3].toLowerCase();
    const aux = match[4].toLowerCase();
    const verb = match[5].toLowerCase();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'word_order_question_inversion_error',
      span: fullSpan,
      correction: `${preserveLeadingCase(wh, wh.toLowerCase())} ${aux} ${subj} ${verb}`,
      reasonShort: `Invert the auxiliary before the subject ("${wh} ${aux} ${subj}...").`,
      start,
      end: start + fullSpan.length,
      priority: 95,
    });
  }

  const whHeSheMissingDoesRegex =
    /(?:^|[.!?]\s+)((what|where|why|when)\s+(he|she)\s+(go|want|like|think|live|work|study|come|buy|eat|drink|need))\b/gi;
  while ((match = whHeSheMissingDoesRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const wh = match[2];
    const subj = match[3].toLowerCase();
    const verb = match[4].toLowerCase();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'missing_auxiliary_or_helping_verb',
      span: fullSpan,
      correction: `${preserveLeadingCase(wh, wh.toLowerCase())} does ${subj} ${verb}`,
      reasonShort: `Include "does" before "${subj}" in wh-questions.`,
      start,
      end: start + fullSpan.length,
      priority: 92,
    });
  }

  // 4. Missing dummy subject "It" before sentence-initial copula ("Is very delicious.", "Is very good today.")
  const missingDummyItRegex =
    /(?:^|[.!?]\s+)((is|was)\s+(?:(?:very|really|so|too|quite)\s+)?(good|great|nice|delicious|tasty|refreshing|hot|cold|warm|cool|expensive|cheap|important|helpful|interesting|easy|hard|difficult|busy|crowded|fine|ok|okay|true|possible|ready|rainy|sunny|amazing|terrible|bad|wonderful))\b(?=\s+(?:today|now|here|there)\b|\s*[.!]|$)/gi;
  while ((match = missingDummyItRegex.exec(text)) !== null) {
    const fullSpan = match[1];
    const copula = match[2].toLowerCase();
    const rest = fullSpan.slice(match[2].length).trim();
    const start = match.index + match[0].indexOf(fullSpan);
    candidates.push({
      category: 'missing_key_content_word',
      span: fullSpan,
      correction: `${preserveLeadingCase(match[2], 'it')} ${copula} ${rest}`,
      reasonShort: `Include the subject "It" before "${copula}" ("It ${copula}...").`,
      start,
      end: start + fullSpan.length,
      priority: 92,
    });
  }
}

// --------------------------------------------------------------------------- //
// Resolution & Scoring
// --------------------------------------------------------------------------- //
function resolveNonOverlappingSpans(candidates: SpanCandidate[]): SpanCandidate[] {
  const sorted = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.end - a.start - (b.end - b.start); // prefer tight minimal spans when priority ties
  });

  const accepted: SpanCandidate[] = [];
  for (const cand of sorted) {
    if (cand.span.trim() === cand.correction.trim()) continue;
    if (
      cand.category !== 'capitalization_error' &&
      cand.span.trim().toLowerCase() === cand.correction.trim().toLowerCase()
    ) {
      continue;
    }
    const overlaps = accepted.some((acc) => cand.start < acc.end && cand.end > acc.start);
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

function applySpansByIndex(text: string, spans: SpanCandidate[]): string {
  if (spans.length === 0) return text;
  let result = '';
  let cursor = 0;
  for (const s of spans) {
    if (s.start < cursor) continue;
    result += text.slice(cursor, s.start) + s.correction;
    cursor = s.end;
  }
  result += text.slice(cursor);
  return result.replace(/\s{2,}/g, ' ').replace(/\s+([.,?!])/g, '$1').trim();
}

function computeSeverity(
  errors: AgentA2InlineError[],
  errorTypes: string[],
  repeatedPattern: boolean
): AgentA2Severity {
  if (errors.length === 0) return 'none';
  if (errorTypes.every((t) => NON_BLOCKING_STYLE_CATEGORIES.has(t))) {
    return 'low';
  }
  if (
    errors.length >= 2 ||
    repeatedPattern ||
    errorTypes.some((t) => SEVERITY_MAP[t] === 'major')
  ) {
    return 'high';
  }
  if (errorTypes.some((t) => SEVERITY_MAP[t] === 'moderate')) {
    return 'medium';
  }
  return 'medium';
}

function formatCategoryLabel(category: string): string {
  return category.replace(/_/g, ' ');
}

function evaluatePauseDecision(
  severity: AgentA2Severity,
  errorTypes: string[],
  repeatedPattern: boolean,
  state: AgentA2SessionState
): { shouldPause: boolean; pauseReason: string } {
  if (severity === 'none' || errorTypes.length === 0) {
    return { shouldPause: false, pauseReason: '' };
  }

  // grammatically_valid_but_formal_or_stiff is a gentle style note (pause_map = 0), never blocks turn
  const hasBlockingError = errorTypes.some(
    (cat) => !NON_BLOCKING_STYLE_CATEGORIES.has(cat) && (PAUSE_MAP[cat] ?? 1) === 1
  );
  if (!hasBlockingError) {
    return {
      shouldPause: false,
      pauseReason: 'Style suggestion: phrasing is valid but could sound more natural.',
    };
  }

  state.lastPauseTurn = state.turnCount;
  const primaryType = formatCategoryLabel(errorTypes[0] ?? 'language');
  const pauseReason =
    severity === 'high'
      ? `Strict review: ${errorTypes.map(formatCategoryLabel).join(', ')} detected.`
      : repeatedPattern
        ? `Repeated ${primaryType} pattern detected.`
        : `Grammar/vocabulary check: ${primaryType} needs correction.`;

  return { shouldPause: true, pauseReason };
}

export function createAgentA2State(): AgentA2SessionState {
  return {
    turnCount: 0,
    lastPauseTurn: null,
    recentErrorTypes: [],
  };
}

let defaultSessionState: AgentA2SessionState = createAgentA2State();

export function resetAgentA2Session(): void {
  defaultSessionState = createAgentA2State();
}

/**
 * Analyzes a Vietnamese learner's English utterance across all 56 fine-grained
 * error/status labels. Runs 100% locally with zero external LLM API calls.
 */
export function analyzeAgentA2(
  input: AgentA2Input,
  options?: AgentA2AnalyzeOptions
): AgentA2Output {
  const state = options?.state ?? defaultSessionState;
  const transcript = (input.userTranscript ?? '').trim();

  if (!transcript) {
    return {
      errorsInline: [],
      correctedSentence: '',
      toA3: {
        errorCount: 0,
        errorTypes: [],
        severity: 'none',
        repeatedPattern: false,
        shouldPause: false,
        pauseReason: '',
      },
    };
  }

  state.turnCount += 1;

  const alternatives = normalizeAlternativeStrings(input.speechRecognitionAlternatives);
  const targetVocab = extractTargetVocabulary(input.scenarioContext);
  const scenarioId = extractScenarioId(input.scenarioContext);
  const tokens = tokenizeWithSpans(transcript);

  const candidates: SpanCandidate[] = [];
  const blockedWholeTurn = detectCodeSwitchingAndGibberish(transcript, tokens, targetVocab, candidates);

  if (!blockedWholeTurn) {
    detectSpellingAndOrthography(transcript, tokens, targetVocab, candidates);
    detectExportedModelPatterns(transcript, candidates);
    detectFinalConsonantSlips(transcript, tokens, alternatives, targetVocab, candidates);
    detectVocabularyCollocationsAndRegister(transcript, scenarioId, candidates);
    detectVerbAndTenseErrors(transcript, tokens, candidates);
    detectNounArticlePronounErrors(transcript, candidates);
    detectPrepositionClauseAndSyntaxErrors(transcript, candidates);
    detectClauseAndSentenceStructureErrors(transcript, candidates);
  }

  const acceptedSpans = resolveNonOverlappingSpans(candidates);
  let correctedSentence = applySpansByIndex(transcript, acceptedSpans);

  // If awkward request ordering was detected without trailing politeness, append ", please."
  if (
    acceptedSpans.some((s) => s.category === 'awkward_request_or_ordering_phrasing') &&
    !/\bplease\b/i.test(correctedSentence)
  ) {
    const endPunct = /[.?!]$/.test(correctedSentence) ? correctedSentence.slice(-1) : '.';
    const base = /[.?!]$/.test(correctedSentence) ? correctedSentence.slice(0, -1) : correctedSentence;
    correctedSentence = `${base}, please${endPunct}`;
  }

  const errorsInline: AgentA2InlineError[] = acceptedSpans.map(
    ({ category, span, correction, reasonShort }) => ({
      category,
      span,
      correction,
      reasonShort,
    })
  );
  const errorTypes = Array.from(new Set(errorsInline.map((e) => e.category)));

  const priorTypes = new Set(state.recentErrorTypes.flat());
  const hasWithinTurnRepeat = errorTypes.some(
    (cat) => errorsInline.filter((e) => e.category === cat).length >= 2
  );
  const repeatedPattern =
    hasWithinTurnRepeat || errorTypes.some((cat) => priorTypes.has(cat));

  state.recentErrorTypes.push(errorTypes);
  if (state.recentErrorTypes.length > RECENT_HISTORY_WINDOW) {
    state.recentErrorTypes.shift();
  }

  const severity = computeSeverity(errorsInline, errorTypes, repeatedPattern);
  const { shouldPause, pauseReason } = evaluatePauseDecision(
    severity,
    errorTypes,
    repeatedPattern,
    state
  );

  return {
    errorsInline,
    correctedSentence,
    toA3: {
      errorCount: errorsInline.length,
      errorTypes,
      severity,
      repeatedPattern,
      shouldPause,
      pauseReason,
    },
  };
}

export function createAgentA2Analyzer(initialState?: AgentA2SessionState) {
  const state = initialState ?? createAgentA2State();
  return {
    analyze: (input: AgentA2Input): AgentA2Output => analyzeAgentA2(input, { state }),
    getState: (): AgentA2SessionState => ({
      turnCount: state.turnCount,
      lastPauseTurn: state.lastPauseTurn,
      recentErrorTypes: state.recentErrorTypes.map((arr) => [...arr]),
    }),
    reset: () => {
      state.turnCount = 0;
      state.lastPauseTurn = null;
      state.recentErrorTypes = [];
    },
  };
}
