export interface GrammarSuggestion {
  type: 'grammar' | 'politeness' | 'vocabulary'
  message: string
  corrected?: string
}

export function analyzeGrammar(text: string): GrammarSuggestion | null {
  const lower = text.toLowerCase().trim()

  // Subject-verb agreement errors
  if (lower.includes('i wants') || lower.includes('he want') || lower.includes('she want')) {
    return {
      type: 'grammar',
      message: "Grammar Tip: Remember subject-verb agreement! Use 'I want' instead of 'I wants'.",
      corrected: text.replace(/i wants/gi, 'I want').replace(/he want/gi, 'he wants').replace(/she want/gi, 'she wants')
    }
  }

  if (lower.includes('i am agree') || lower.includes('he is agree')) {
    return {
      type: 'grammar',
      message: "Grammar Tip: Say 'I agree' instead of 'I am agree'.",
      corrected: text.replace(/i am agree/gi, 'I agree').replace(/he is agree/gi, 'he agrees')
    }
  }

  if (lower.includes('they is') || lower.includes('we is')) {
    return {
      type: 'grammar',
      message: "Grammar Tip: Use 'are' for plural subjects. Say 'They are' instead of 'They is'.",
      corrected: text.replace(/they is/gi, 'they are').replace(/we is/gi, 'we are')
    }
  }

  // Politeness suggestions
  if (lower.includes('give me a') || lower.includes('i want a')) {
    return {
      type: 'politeness',
      message: "Politeness Tip: Using 'Could I please have' or 'May I have' sounds more natural and polite!",
      corrected: text.replace(/give me a/gi, 'Could I please have a').replace(/i want a/gi, 'I would like a')
    }
  }

  if (lower.startsWith('can you') && !lower.includes('please')) {
    return {
      type: 'politeness',
      message: "Politeness Tip: Adding 'please' makes requests more polite.",
      corrected: text.replace(/can you/gi, 'Could you please')
    }
  }

  if (lower.includes('no problem') && !lower.includes('no problem at all')) {
    return {
      type: 'vocabulary',
      message: "Vocabulary Tip: 'You're welcome' or 'My pleasure' are more formal alternatives.",
      corrected: text.replace(/no problem/gi, "You're welcome")
    }
  }

  // Common mistakes
  if (lower.includes('should of') || lower.includes('could of') || lower.includes('would of')) {
    return {
      type: 'grammar',
      message: "Grammar Tip: Use 'have' instead of 'of' with modals. Say 'should have' not 'should of'.",
      corrected: text.replace(/should of/gi, 'should have').replace(/could of/gi, 'could have').replace(/would of/gi, 'would have')
    }
  }

  if (lower.includes('alot') || lower.includes('a lot of')) {
    return {
      type: 'grammar',
      message: "Grammar Tip: 'A lot' should be two words.",
      corrected: text.replace(/alot/gi, 'a lot')
    }
  }

  return null
}
