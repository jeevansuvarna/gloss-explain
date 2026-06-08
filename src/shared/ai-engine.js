const TextExplainAI = {
  bridgeInjected: false,
  activeRequestId: null,
  activeListener: null,

  injectBridge() {
    if (this.bridgeInjected || document.getElementById('text-explain-ai-bridge')) {
      this.bridgeInjected = true;
      return;
    }

    const script = document.createElement('script');
    script.id = 'text-explain-ai-bridge';
    script.src = chrome.runtime.getURL('src/content/page-ai-runner.js');
    script.onload = () => {
      script.remove();
    };
    (document.head || document.documentElement).appendChild(script);
    this.bridgeInjected = true;
  },

  isSupported() {
    return true;
  },

  async getAvailability() {
    this.injectBridge();

    return new Promise((resolve) => {
      const requestId = crypto.randomUUID();
      const timeout = setTimeout(() => {
        cleanup();
        resolve('unsupported');
      }, 5000);

      const cleanup = () => {
        clearTimeout(timeout);
        window.removeEventListener('message', onMessage);
      };

      const onMessage = (event) => {
        if (event.source !== window || event.data?.source !== 'text-explain-page') {
          return;
        }
        if (event.data.requestId !== requestId) {
          return;
        }
        if (event.data.type !== 'availability') {
          return;
        }

        cleanup();
        resolve(event.data.status);
      };

      window.addEventListener('message', onMessage);
      window.postMessage({
        source: 'text-explain-content',
        type: 'availability',
        requestId
      }, '*');
    });
  },

  abort() {
    if (this.activeRequestId && this.activeListener) {
      window.removeEventListener('message', this.activeListener);
      this.activeListener = null;
      this.activeRequestId = null;
    }
  },

  async getPreferences() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(TextExplainConstants.DEFAULT_PREFERENCES, resolve);
    });
  },

  async explain(payload, onChunk) {
    const { context, mode, detailLevel, includeContext } = payload;
    const preferences = await this.getPreferences();

    if (!context?.selectedText?.trim()) {
      throw new Error('Please select at least 2 characters to explain.');
    }

    const resolvedMode = mode || preferences.defaultMode;
    const resolvedDetail = detailLevel || preferences.detailLevel;
    const resolvedIncludeContext = includeContext ?? preferences.includeContext;

    const systemPrompt = TextExplainPrompts.getSystemPrompt(resolvedMode);
    const userPrompt = TextExplainPrompts.buildUserPrompt({
      selectedText: context.selectedText,
      surroundingText: context.surroundingText,
      pageMeta: context.pageMeta,
      mode: resolvedMode,
      detailLevel: resolvedDetail,
      includeContext: resolvedIncludeContext
    });

    this.injectBridge();
    this.abort();

    return new Promise((resolve, reject) => {
      const requestId = crypto.randomUUID();
      this.activeRequestId = requestId;

      const onMessage = (event) => {
        if (event.source !== window || event.data?.source !== 'text-explain-page') {
          return;
        }
        if (event.data.requestId !== requestId) {
          return;
        }

        switch (event.data.type) {
          case 'chunk':
            onChunk(event.data.chunk);
            break;

          case 'done':
            this.abort();
            resolve(event.data.fullText);
            break;

          case 'error':
            this.abort();
            reject(new Error(event.data.error));
            break;

          default:
            break;
        }
      };

      this.activeListener = onMessage;
      window.addEventListener('message', onMessage);

      window.postMessage({
        source: 'text-explain-content',
        type: 'explain',
        requestId,
        systemPrompt,
        userPrompt
      }, '*');
    });
  },

  async askFollowUp(payload, onChunk) {
    const { context, explanation, history, question } = payload;

    if (!context?.selectedText?.trim()) {
      throw new Error('No text context available for follow-up.');
    }

    if (!explanation?.trim()) {
      throw new Error('Generate an explanation first, then ask a follow-up question.');
    }

    if (!question?.trim()) {
      throw new Error('Please enter a follow-up question.');
    }

    const systemPrompt = TextExplainPrompts.FOLLOWUP_SYSTEM_PROMPT;
    const userPrompt = TextExplainPrompts.buildFollowUpPrompt({
      selectedText: context.selectedText,
      surroundingText: context.surroundingText,
      explanation,
      history: history || [],
      question: question.trim()
    });

    this.injectBridge();
    this.abort();

    return new Promise((resolve, reject) => {
      const requestId = crypto.randomUUID();
      this.activeRequestId = requestId;

      const onMessage = (event) => {
        if (event.source !== window || event.data?.source !== 'text-explain-page') {
          return;
        }
        if (event.data.requestId !== requestId) {
          return;
        }

        switch (event.data.type) {
          case 'chunk':
            onChunk(event.data.chunk);
            break;

          case 'done':
            this.abort();
            resolve(event.data.fullText);
            break;

          case 'error':
            this.abort();
            reject(new Error(event.data.error));
            break;

          default:
            break;
        }
      };

      this.activeListener = onMessage;
      window.addEventListener('message', onMessage);

      window.postMessage({
        source: 'text-explain-content',
        type: 'followup',
        requestId,
        systemPrompt,
        userPrompt
      }, '*');
    });
  }
};
