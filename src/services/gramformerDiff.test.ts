import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  combineNeuralAndLocalA2,
  computePlatformAnalytics,
  extractGramformerEdits,
  highlightGramformer,
  splitSentencesForGec,
} from './gramformerDiff';
import { analyzeAgentA2, createAgentA2State } from './agentA2';

describe('Gramformer ERRANT edit extractor and highlighter', () => {
  it('classifies subject-verb agreement, past tense, articles, and plural nouns cleanly', () => {
    const edits1 = extractGramformerEdits('He are moving here.', 'He is moving here.');
    assert.equal(edits1.length, 1);
    assert.equal(edits1[0].errantType, 'VERB:SVA');
    assert.equal(edits1[0].category, 'subject_verb_agreement_error');
    assert.equal(edits1[0].origText, 'are');
    assert.equal(edits1[0].corrText, 'is');

    const edits2 = extractGramformerEdits(
      'Yesterday I go to cafe and buyed two cup of coffee.',
      'Yesterday I went to a cafe and bought two cups of coffee.'
    );
    const cats = edits2.map((e) => e.category);
    assert.ok(cats.includes('wrong_tense_past_vs_present'), `Got categories: ${cats}`);
    assert.ok(cats.includes('missing_article_a_an_the'), `Got categories: ${cats}`);
    assert.ok(cats.includes('plural_s_omission_on_countable_noun'), `Got categories: ${cats}`);
  });

  it('produces Gramformer-style inline highlight tags <c> and <a>', () => {
    const edits = extractGramformerEdits(
      'Yesterday I go to cafe.',
      'Yesterday I went to a cafe.'
    );
    const highlighted = highlightGramformer('Yesterday I go to cafe.', edits);
    assert.match(highlighted, /<c type='VERB:TENSE' edit='went'>go<\/c>/);
    assert.match(highlighted, /<a type='DET' edit='to a'>to<\/a>/);
  });

  it('ignores trivial trailing punctuation-only additions', () => {
    const edits = extractGramformerEdits(
      'I would like a hot coffee',
      'I would like a hot coffee.'
    );
    assert.equal(edits.length, 0);
  });
});

describe('AI-Grammar-Analysis-Platform analytics & sentence splitting', () => {
  it('computes readability, grammarScore, clarityScore, and sentenceComparisons', () => {
    const text = 'He are moving here. She like coffee.';
    const sents = splitSentencesForGec(text);
    assert.deepEqual(sents, ['He are moving here.', 'She like coffee.']);

    const analytics = computePlatformAnalytics(
      text,
      [
        { original: 'He are moving here.', corrected: 'He is moving here.' },
        { original: 'She like coffee.', corrected: 'She likes coffee.' },
      ],
      2
    );
    assert.ok(analytics.grammarScore < 100);
    assert.ok(analytics.readabilityScore > 0 && analytics.readabilityScore <= 100);
    assert.equal(analytics.sentenceComparisons[0].changeType, 'Minor Fix');
    assert.equal(analytics.sentenceComparisons[1].changeType, 'Minor Fix');
  });
});

describe('combineNeuralAndLocalA2 hybrid gating', () => {
  it('prefers neural GEC correction over noisy local mismatches while keeping polite cafe request', () => {
    const localCafe = analyzeAgentA2(
      { userTranscript: 'me want a hot coffee' },
      { state: createAgentA2State() }
    );
    const combinedCafe = combineNeuralAndLocalA2(
      localCafe,
      {
        engine: 'gramformer-t5-base-onnx-int8',
        correctedSentence: 'Me want a hot coffee',
        errorsInline: [],
      },
      'me want a hot coffee'
    );
    assert.equal(combinedCafe.correctedSentence, 'I would like a hot coffee, please.');
    assert.equal(combinedCafe.toA3.shouldPause, true);

    const localClean = analyzeAgentA2(
      { userTranscript: 'He are moving here.' },
      { state: createAgentA2State() }
    );
    const combinedGec = combineNeuralAndLocalA2(
      localClean,
      {
        engine: 'gramformer-t5-base-onnx-int8',
        correctedSentence: 'He is moving here.',
        errorsInline: [
          {
            category: 'subject_verb_agreement_error',
            span: 'are',
            correction: 'is',
            reasonShort: 'Replace "are" with "is" (VERB:SVA).',
          },
        ],
      },
      'He are moving here.'
    );
    assert.equal(combinedGec.correctedSentence, 'He is moving here.');
    assert.equal(combinedGec.toA3.shouldPause, true);
    assert.ok(combinedGec.toA3.errorTypes.includes('subject_verb_agreement_error'));
  });

  it('returns zero errors on clean sentences confirmed by neural GEC', () => {
    const clean = 'I am very tired today, so I need a strong coffee.';
    const local = analyzeAgentA2(
      { userTranscript: clean },
      { state: createAgentA2State() }
    );
    const combined = combineNeuralAndLocalA2(
      local,
      {
        engine: 'gramformer-t5-base-onnx-int8',
        correctedSentence: clean,
        errorsInline: [],
      },
      clean
    );
    assert.equal(combined.errorsInline.length, 0);
    assert.equal(combined.toA3.shouldPause, false);
  });
});
