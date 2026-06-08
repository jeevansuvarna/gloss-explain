const TextExplainConstants = {
  DEBOUNCE_MS: 300,
  MIN_SELECTION_LENGTH: 2,
  MAX_SELECTION_LENGTH: 500,
  MAX_CONTEXT_LENGTH: 2000,
  MAX_HISTORY_ENTRIES: 100,
  MAX_FOLLOWUP_QUESTION_LENGTH: 300,

  STORAGE_KEYS: {
    ONBOARDING_COMPLETE: 'onboardingComplete',
    HISTORY: 'history'
  },

  AI_PROVIDER: 'chrome-gemini-nano',

  DETAIL_TOKENS: {
    brief: 150,
    medium: 300,
    detailed: 500
  },

  DEFAULT_PREFERENCES: {
    defaultMode: 'beginner',
    detailLevel: 'medium',
    includeContext: true,
    showFloatingButton: true
  },

  DETAIL_LEVEL_LABELS: {
    brief: 'Brief',
    medium: 'Medium',
    detailed: 'Detailed'
  },

  MODE_ORDER: ['beginner', 'technical', 'academic', 'summary', 'simplify', 'examples'],

  MODES: {
    BEGINNER: 'beginner',
    TECHNICAL: 'technical',
    ACADEMIC: 'academic',
    SUMMARY: 'summary',
    SIMPLIFY: 'simplify',
    EXAMPLES: 'examples'
  },

  MODE_LABELS: {
    beginner: 'Beginner / ELI5',
    technical: 'Technical',
    academic: 'Academic',
    summary: 'Short summary',
    simplify: 'Simplify language',
    examples: 'With examples'
  },

  MESSAGE_TYPES: {
    EXPLAIN_SELECTION: 'EXPLAIN_SELECTION'
  }
};
