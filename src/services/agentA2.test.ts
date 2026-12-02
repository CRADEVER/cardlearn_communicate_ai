import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAgentA2,
  createAgentA2State,
  type AgentA2Output,
} from './agentA2';
import {
  extractDiffSpansFromPair,
  inferDiffCategory,
  mergeA2Analyses,
} from './a2Hybrid';

describe('Agent A2 structural, syntactic, and lexical error detection', () => {
  it('fixes broken pronoun + ordering phrasing in "me want a hot coffee"', () => {
    const res = analyzeAgentA2(
      { userTranscript: 'me want a hot coffee' },
      { state: createAgentA2State() }
    );
    assert.equal(res.toA3.shouldPause, true);
    assert.ok(res.toA3.errorTypes.includes('pronoun_case_or_form_error'));
    assert.ok(res.toA3.errorTypes.includes('awkward_request_or_ordering_phrasing'));
    assert.equal(res.correctedSentence, 'I would like a hot coffee, please.');
  });

  it('catches missing copula "be" before adjectives and origin phrases', () => {
    const cases: Array<[string, string]> = [
      ['I very tired today.', 'I am very tired today.'],
      ['She very happy.', 'She is very happy.'],
      ['The coffee very hot.', 'The coffee is very hot.'],
      ['They from Vietnam.', 'They are from Vietnam.'],
    ];

    for (const [input, expected] of cases) {
      const res = analyzeAgentA2(
        { userTranscript: input },
        { state: createAgentA2State() }
      );
      assert.ok(
        res.toA3.errorTypes.includes('missing_auxiliary_or_helping_verb'),
        `Expected missing_auxiliary_or_helping_verb for "${input}", got ${JSON.stringify(res.errorsInline)}`
      );
      assert.equal(res.correctedSentence, expected);
    }
  });

  it('catches "there have/has" existential agreement errors', () => {
    const res1 = analyzeAgentA2(
      { userTranscript: 'There have many people here.' },
      { state: createAgentA2State() }
    );
    assert.ok(res1.toA3.errorTypes.includes('subject_verb_agreement_error'));
    assert.equal(res1.correctedSentence, 'There are many people here.');

    const res2 = analyzeAgentA2(
      { userTranscript: 'There has lots of cups on the counter.' },
      { state: createAgentA2State() }
    );
    assert.ok(res2.toA3.errorTypes.includes('subject_verb_agreement_error'));
    assert.equal(res2.correctedSentence, 'There are lots of cups on the counter.');
  });

  it('catches standalone "How to..." and malformed wh-questions', () => {
    const howTo = analyzeAgentA2(
      { userTranscript: 'How to go to the station?' },
      { state: createAgentA2State() }
    );
    assert.ok(howTo.toA3.errorTypes.includes('word_order_question_inversion_error'));
    assert.equal(howTo.correctedSentence, 'How do I go to the station?');

    const whNo = analyzeAgentA2(
      { userTranscript: 'Why you no come?' },
      { state: createAgentA2State() }
    );
    assert.ok(whNo.toA3.errorTypes.includes('negation_error_double_or_wrong_do'));
    assert.equal(whNo.correctedSentence, "Why don't you come?");

    const whInv = analyzeAgentA2(
      { userTranscript: "Why you don't go?" },
      { state: createAgentA2State() }
    );
    assert.ok(whInv.toA3.errorTypes.includes('word_order_question_inversion_error'));
    assert.equal(whInv.correctedSentence, "Why don't you go?");

    const wh3rd = analyzeAgentA2(
      { userTranscript: 'Where she live?' },
      { state: createAgentA2State() }
    );
    assert.ok(wh3rd.toA3.errorTypes.includes('missing_auxiliary_or_helping_verb'));
    assert.equal(wh3rd.correctedSentence, 'Where does she live?');
  });

  it('catches missing dummy subject "It" before sentence-initial copula', () => {
    const res = analyzeAgentA2(
      { userTranscript: 'Is very delicious.' },
      { state: createAgentA2State() }
    );
    assert.ok(res.toA3.errorTypes.includes('missing_key_content_word'));
    assert.equal(res.correctedSentence, 'It is very delicious.');
  });

  it('catches ordering register, spelling typos, gibberish, and untranslated L1', () => {
    const order = analyzeAgentA2(
      { userTranscript: 'I want to buy a cup of coffee' },
      { state: createAgentA2State() }
    );
    assert.ok(order.toA3.errorTypes.includes('awkward_request_or_ordering_phrasing'));
    assert.equal(order.correctedSentence, 'I would like to order a cup of coffee, please.');

    const typo = analyzeAgentA2(
      { userTranscript: 'helllo' },
      { state: createAgentA2State() }
    );
    assert.ok(typo.errorsInline.length > 0);

    const gib = analyzeAgentA2(
      { userTranscript: 'dbshfvf' },
      { state: createAgentA2State() }
    );
    assert.ok(gib.toA3.errorTypes.includes('non_word_or_gibberish'));

    const l1 = analyzeAgentA2(
      { userTranscript: 'Tôi muốn một ly cà phê' },
      { state: createAgentA2State() }
    );
    assert.ok(l1.toA3.errorTypes.includes('code_switching_or_untranslated_l1'));
  });

  it('produces zero false positives on 18 clean conversational sentences', () => {
    const cleanSentences = [
      'Hi, could I get an iced latte, please?',
      'Good morning! How are you doing today?',
      'Could you tell me where the nearest subway station is?',
      'I am very tired today, so I need a strong coffee.',
      'I feel very tired after the long walk.',
      'She is very happy with our science project.',
      'They are from Vietnam and currently study in Hanoi.',
      'I know how to go to the museum from here.',
      'There have been many improvements in our filtration test.',
      'Why do you ask about the schedule?',
      'Where does she live right now?',
      'It is very delicious and refreshing!',
      'Is hot tea available today?',
      'Yesterday I went to the library with my classmate.',
      'If I were you, I would choose the medium size.',
      'Thank you for helping me find the entrance.',
      'I enjoy practicing English with my friends every afternoon.',
      'We have to finish the prototype before Friday.',
    ];

    for (const sentence of cleanSentences) {
      const res = analyzeAgentA2(
        { userTranscript: sentence },
        { state: createAgentA2State() }
      );
      assert.equal(
        res.errorsInline.length,
        0,
        `Unexpected error(s) on clean sentence "${sentence}": ${JSON.stringify(res.errorsInline)}`
      );
      assert.equal(res.toA3.shouldPause, false);
    }
  });
});

describe('Agent A2 hybrid diff extraction and merging (a2Hybrid)', () => {
  it('extracts word-level LCS diff spans and ignores trivial trailing punctuation', () => {
    const diffs = extractDiffSpansFromPair(
      'me want hot coffee',
      'I would like a hot coffee.'
    );
    assert.deepEqual(diffs, [
      { span: 'me want', correction: 'I would like a' },
    ]);

    const onlyPunct = extractDiffSpansFromPair(
      'I would like a hot coffee',
      'I would like a hot coffee.'
    );
    assert.deepEqual(onlyPunct, []);
  });

  it('infers informative categories for diff spans', () => {
    assert.equal(inferDiffCategory('me', 'I'), 'pronoun_case_or_form_error');
    assert.equal(inferDiffCategory('i', 'I'), 'capitalization_error');
    assert.equal(inferDiffCategory('I tired', 'I am tired'), 'missing_auxiliary_or_helping_verb');
    assert.equal(inferDiffCategory('There have', 'There are'), 'subject_verb_agreement_error');
  });

  it('merges local catches with novel remote Seq2Seq rewrites without dropping local precision', () => {
    const local: AgentA2Output = {
      errorsInline: [
        {
          category: 'capitalization_error',
          span: 'english',
          correction: 'English',
          reasonShort: 'Capitalize English.',
        },
      ],
      correctedSentence: 'Because I like English so I study hard.',
      toA3: {
        errorCount: 1,
        errorTypes: ['capitalization_error'],
        severity: 'medium',
        repeatedPattern: false,
        shouldPause: true,
        pauseReason: 'Capitalization check.',
      },
    };

    const merged = mergeA2Analyses(
      local,
      {
        engine: 'gec+distilbert',
        correctedSentence: 'Because I like English, I study hard.',
        classifierHint: { category: 'conjunction_or_connector_error', confidence: 0.92 },
      },
      'Because I like english so I study hard.'
    );

    assert.ok(merged.errorsInline.some((e) => e.category === 'capitalization_error'));
    assert.ok(merged.errorsInline.length >= 2);
    assert.equal(merged.correctedSentence, 'Because I like English, I study hard.');
    assert.equal(merged.toA3.severity, 'high');
    assert.equal(merged.toA3.shouldPause, true);
  });

  it('returns local result untouched when remote is null or identical', () => {
    const local = analyzeAgentA2(
      { userTranscript: 'me want a hot coffee' },
      { state: createAgentA2State() }
    );
    assert.deepEqual(mergeA2Analyses(local, null, 'me want a hot coffee'), local);
    assert.deepEqual(
      mergeA2Analyses(local, { correctedSentence: 'me want a hot coffee', errorsInline: [] }, 'me want a hot coffee'),
      local
    );
  });

  it('folds high-confidence multi-label predictedLabels into merged errorTypes and pause gating', () => {
    const local = analyzeAgentA2(
      { userTranscript: 'Although he was tired, but he still go to school yesterday' },
      { state: createAgentA2State() }
    );
    assert.ok(local.toA3.errorTypes.includes('conjunction_or_connector_error'));
    assert.ok(local.toA3.errorTypes.includes('missing_past_tense_marker'));

    const merged = mergeA2Analyses(
      local,
      {
        engine: 'gec-bart+distilbert-multilabel',
        correctedSentence: 'Although he was tired, he still went to school yesterday.',
        classifierHint: {
          category: 'conjunction_or_connector_error',
          confidence: 0.94,
          predictedLabels: [
            { category: 'conjunction_or_connector_error', confidence: 0.94 },
            { category: 'missing_past_tense_marker', confidence: 0.91 },
            { category: 'wrong_tense_past_vs_present', confidence: 0.85 },
          ],
        },
      },
      'Although he was tired, but he still go to school yesterday'
    );

    assert.ok(merged.toA3.errorTypes.includes('conjunction_or_connector_error'));
    assert.ok(merged.toA3.errorTypes.includes('missing_past_tense_marker'));
    assert.ok(merged.toA3.errorTypes.includes('wrong_tense_past_vs_present'));
    assert.equal(merged.toA3.shouldPause, true);
    assert.equal(merged.correctedSentence, 'Although he was tired, he still went to school yesterday');
  });

  it('catches stacked multi-error compound sentences in local offline fallback', () => {
    const multi1 = analyzeAgentA2(
      { userTranscript: 'Yesterday me very tired so I want buy a coffee and there have many people wait me' },
      { state: createAgentA2State() }
    );
    assert.equal(multi1.toA3.shouldPause, true);
    assert.ok(multi1.errorsInline.length >= 4);
    assert.ok(multi1.toA3.errorTypes.includes('pronoun_case_or_form_error'));
    assert.ok(multi1.toA3.errorTypes.includes('gerund_vs_infinitive_error'));
    assert.ok(multi1.toA3.errorTypes.includes('subject_verb_agreement_error'));
    assert.ok(multi1.toA3.errorTypes.includes('missing_or_extra_preposition'));
    assert.match(multi1.correctedSentence ?? '', /I was very tired/);

    const multi2 = analyzeAgentA2(
      { userTranscript: 'Last week she go to market and buyed two apple' },
      { state: createAgentA2State() }
    );
    assert.ok(multi2.toA3.errorTypes.includes('missing_past_tense_marker'));
    assert.ok(multi2.toA3.errorTypes.includes('wrong_tense_past_vs_present'));
    assert.ok(multi2.toA3.errorTypes.includes('plural_s_omission_on_countable_noun'));
    assert.equal(multi2.correctedSentence, 'Last week she went to market and bought two apples');
  });
});

