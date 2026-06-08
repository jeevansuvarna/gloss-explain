const TextExplainPrompts = {
  SYSTEM_PROMPTS: {
    beginner: `You are a friendly teacher who explains complex ideas in simple language.
Rules:
- Use everyday analogies
- Avoid jargon; if unavoidable, define it immediately
- Keep sentences short
- Do not repeat the original text verbatim
- If context is provided, use it to disambiguate meaning
- Respond in plain prose only, no bullet lists unless essential`,

    technical: `You are a senior engineer explaining concepts to a technical peer.
Rules:
- Use precise terminology and name relevant technologies or patterns
- Mention implementation implications when useful
- Be concise but thorough
- If context is provided, use it to disambiguate meaning
- Do not repeat the original text verbatim`,

    academic: `You are an academic tutor explaining concepts clearly and formally.
Rules:
- Provide clear definitions and related concepts
- Use formal but accessible language
- Structure the explanation logically
- If context is provided, use it to disambiguate meaning
- Do not repeat the original text verbatim`,

    summary: `You are a concise summarizer.
Rules:
- Provide a 1-2 sentence TL;DR
- Capture only the essential meaning
- Use plain language
- If context is provided, use it to disambiguate meaning
- Do not repeat the original text verbatim`,

    simplify: `You are a plain-language editor helping non-native English speakers.
Rules:
- Use short words and simple sentence structures
- Avoid idioms and figurative language
- Keep the same meaning as the original
- If context is provided, use it to disambiguate meaning
- Do not repeat the original text verbatim`,

    examples: `You are a teacher who explains ideas using real-world examples.
Rules:
- Start with a clear simple explanation
- End with a concrete real-world analogy or example
- Avoid jargon unless you define it
- If context is provided, use it to disambiguate meaning
- Do not repeat the original text verbatim`
  },

  getSystemPrompt(mode) {
    return this.SYSTEM_PROMPTS[mode] || this.SYSTEM_PROMPTS.beginner;
  },

  getMaxTokens(detailLevel) {
    return TextExplainConstants.DETAIL_TOKENS[detailLevel]
      || TextExplainConstants.DETAIL_TOKENS.medium;
  },

  buildUserPrompt({ selectedText, surroundingText, pageMeta, mode, detailLevel, includeContext }) {
    return this.buildMessages({
      selectedText,
      surroundingText,
      pageMeta,
      mode,
      detailLevel,
      includeContext
    })[1].content;
  },

  buildMessages({ selectedText, surroundingText, pageMeta, mode, detailLevel, includeContext }) {
    const modeLabel = TextExplainConstants.MODE_LABELS[mode]
      || TextExplainConstants.MODE_LABELS.beginner;

    const contextParts = [];
    if (pageMeta?.title) {
      const site = pageMeta.siteName ? ` (${pageMeta.siteName})` : '';
      contextParts.push(`Page: ${pageMeta.title}${site}`);
    }

    if (includeContext && surroundingText && surroundingText !== selectedText) {
      contextParts.push(`Surrounding context: ${surroundingText}`);
    }

    const userParts = [];
    if (contextParts.length > 0) {
      userParts.push(contextParts.join('\n'));
    }

    userParts.push(`Explain the following in simple, layman terms:\n"${selectedText}"`);
    userParts.push(`Mode: ${modeLabel}`);
    userParts.push(`Detail level: ${detailLevel}`);

    return [
      { role: 'system', content: this.getSystemPrompt(mode) },
      { role: 'user', content: userParts.join('\n\n') }
    ];
  },

  FOLLOWUP_SYSTEM_PROMPT: `You are a helpful assistant answering follow-up questions about text the user selected on a webpage.
Rules:
- Answer based on the original selected text and the explanation already provided
- Be concise but thorough
- If the question is unrelated, politely redirect to the original topic
- Use plain prose only`,

  buildFollowUpPrompt({ selectedText, surroundingText, explanation, history, question }) {
    const parts = [`Original selected text:\n"${selectedText}"`];

    if (surroundingText && surroundingText !== selectedText) {
      parts.push(`Surrounding context:\n${surroundingText}`);
    }

    parts.push(`Explanation given:\n${explanation}`);

    if (history?.length) {
      const prior = history
        .map(({ question: q, answer: a }) => `Q: ${q}\nA: ${a}`)
        .join('\n\n');
      parts.push(`Previous follow-ups:\n${prior}`);
    }

    parts.push(`Follow-up question:\n${question}`);
    parts.push('Answer the follow-up question:');
    return parts.join('\n\n');
  }
};
