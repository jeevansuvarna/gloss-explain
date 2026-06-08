(function () {
  if (window.__textExplainAIReady) {
    return;
  }
  window.__textExplainAIReady = true;

  const SOURCE = 'text-explain-page';
  const TARGET = 'text-explain-content';

  function reply(requestId, payload) {
    window.postMessage({ source: SOURCE, requestId, ...payload }, '*');
  }

  async function runPromptStream({ requestId, systemPrompt, userPrompt }) {
    let session = null;

    try {
      if (typeof LanguageModel === 'undefined') {
        throw new Error(
          'Chrome built-in AI is not available. Please update to Chrome 148 or later on a desktop device.'
        );
      }

      const availability = await LanguageModel.availability({ languages: ['en'] });

      if (availability === 'unavailable') {
        throw new Error(
          'Gemini Nano is not supported on this device. A modern desktop with at least 16 GB RAM is required.'
        );
      }

      if (availability === 'downloading') {
        throw new Error(
          'The AI model is downloading in the background. Please wait a moment and try again.'
        );
      }

      session = await LanguageModel.create({
        initialPrompts: [{ role: 'system', content: systemPrompt }]
      });

      let fullText = '';
      const stream = session.promptStreaming(userPrompt);

      for await (const chunk of stream) {
        fullText += chunk;
        reply(requestId, { type: 'chunk', chunk });
      }

      if (!fullText.trim()) {
        throw new Error('No response was generated. Try asking a different question.');
      }

      reply(requestId, { type: 'done', fullText });
    } catch (error) {
      reply(requestId, {
        type: 'error',
        error: error.message || 'Something went wrong. Please try again.'
      });
    } finally {
      if (session) {
        session.destroy();
      }
    }
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.source !== TARGET) {
      return;
    }

    const { requestId, type } = event.data;

    if (type === 'availability') {
      try {
        if (typeof LanguageModel === 'undefined') {
          reply(requestId, { type: 'availability', status: 'unsupported' });
          return;
        }
        const status = await LanguageModel.availability({ languages: ['en'] });
        reply(requestId, { type: 'availability', status });
      } catch {
        reply(requestId, { type: 'availability', status: 'unavailable' });
      }
      return;
    }

    if (type === 'explain' || type === 'followup') {
      const { systemPrompt, userPrompt } = event.data;
      await runPromptStream({ requestId, systemPrompt, userPrompt });
    }
  });
})();
