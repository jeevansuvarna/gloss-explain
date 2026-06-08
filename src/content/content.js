const TextExplainApp = {
  host: null,
  shadowRoot: null,
  fab: null,
  card: null,
  selection: null,
  currentContext: null,
  savedContext: null,
  lastAnchorRect: null,
  activeRequest: null,
  preferences: { ...TextExplainConstants.DEFAULT_PREFERENCES },

  async init() {
    if (this.host) {
      return;
    }

    this.host = document.createElement('div');
    this.host.id = 'text-explain-root';
    this.host.style.cssText = [
      'position: absolute',
      'top: 0',
      'left: 0',
      'width: 0',
      'height: 0',
      'overflow: visible',
      'z-index: 2147483647',
      'pointer-events: none'
    ].join(';');

    document.documentElement.appendChild(this.host);
    this.shadowRoot = this.host.attachShadow({ mode: 'closed' });

    await this.loadStyles();
    await this.loadPreferences();
    TextExplainAI.injectBridge();

    this.fab = TextExplainFAB.create(this.shadowRoot, () => this.onFabClick());
    this.card = TextExplainCard.create(this.shadowRoot, () => this.onCardClose());
    this.selection = TextExplainSelection.create(this.shadowRoot, (data) => this.onSelectionChange(data));

    document.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('mousedown', (event) => this.onMouseDown(event));
    window.addEventListener('resize', () => this.onViewportChange());
    window.addEventListener('scroll', () => this.onViewportChange(), true);

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === TextExplainConstants.MESSAGE_TYPES.EXPLAIN_SELECTION) {
        this.triggerExplain();
      }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') {
        return;
      }

      for (const key of Object.keys(changes)) {
        if (key in TextExplainConstants.DEFAULT_PREFERENCES) {
          this.preferences[key] = changes[key].newValue;
        }
      }
    });
  },

  async loadStyles() {
    const url = chrome.runtime.getURL('src/content/ui/styles.css');
    const response = await fetch(url);
    const css = await response.text();
    const style = document.createElement('style');
    style.textContent = css;
    this.shadowRoot.appendChild(style);
  },

  async loadPreferences() {
    this.preferences = await TextExplainStorage.getPreferences();
  },

  onSelectionChange(data) {
    if (!data) {
      if (!this.card.isOpen()) {
        this.currentContext = null;
        this.savedContext = null;
        this.fab.hide();
      }
      return;
    }

    this.currentContext = data;

    if (!this.card.isOpen() && this.preferences.showFloatingButton !== false) {
      this.fab.show({
        rect: data.rect,
        cursor: data.cursor
      });
    }
  },

  onFabClick() {
    this.openCard(this.fab.getRect());
  },

  openCard(anchorRect, { autoExplain = false } = {}) {
    if (!this.currentContext) {
      return;
    }

    this.savedContext = this.currentContext.context;
    this.lastAnchorRect = anchorRect;
    this.fab.hide();
    this.card.open(this.savedContext, this.lastAnchorRect, {
      initialMode: this.preferences.defaultMode,
      onExplain: () => this.requestExplanation(),
      onFollowUp: (question) => this.requestFollowUp(question)
    });

    if (autoExplain) {
      this.requestExplanation();
    }
  },

  refreshSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return false;
    }

    const selectedText = selection.toString().trim();
    if (selectedText.length < TextExplainConstants.MIN_SELECTION_LENGTH) {
      return false;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return false;
    }

    const context = TextExplainContext.extract(selection);
    if (!context) {
      return false;
    }

    this.currentContext = { context, rect, cursor: { x: rect.right, y: rect.bottom } };
    return true;
  },

  triggerExplain() {
    if (!this.refreshSelection()) {
      return;
    }

    if (this.card.isOpen()) {
      this.savedContext = this.currentContext.context;
      this.card.updateContext(this.savedContext);
      this.requestExplanation();
      return;
    }

    this.openCard(this.currentContext.rect, { autoExplain: true });
  },

  abortActiveRequest() {
    if (this.activeRequest) {
      this.activeRequest.aborted = true;
      this.activeRequest = null;
    }
    TextExplainAI.abort();
  },

  async requestExplanation(overrides = {}) {
    const context = this.savedContext;
    if (!context) {
      return;
    }

    this.abortActiveRequest();
    this.card.showLoading();

    const request = { aborted: false };
    this.activeRequest = request;

    const mode = overrides.mode ?? this.card.getMode();
    const detailLevel = overrides.detailLevel ?? this.preferences.detailLevel;
    const includeContext = overrides.includeContext ?? this.preferences.includeContext;

    try {
      const fullText = await TextExplainAI.explain(
        {
          context,
          mode,
          detailLevel,
          includeContext
        },
        (chunk) => {
          if (!request.aborted) {
            this.card.appendChunk(chunk);
          }
        }
      );

      if (!request.aborted) {
        this.card.showComplete(fullText);
        await this.saveToHistory(context, mode, fullText);
      }
    } catch (error) {
      if (!request.aborted) {
        this.card.showError(error.message || 'Something went wrong. Please try again.');
      }
    } finally {
      if (this.activeRequest === request) {
        this.activeRequest = null;
      }
    }
  },

  async requestFollowUp(question) {
    const context = this.savedContext;
    const explanation = this.card.getFullExplanation();

    if (!context || !explanation) {
      return;
    }

    this.abortActiveRequest();
    this.card.startFollowUp(question);

    const request = { aborted: false };
    this.activeRequest = request;

    try {
      const fullText = await TextExplainAI.askFollowUp(
        {
          context,
          explanation,
          history: this.card.getFollowUpHistory(),
          question
        },
        (chunk) => {
          if (!request.aborted) {
            this.card.appendFollowUpChunk(chunk);
          }
        }
      );

      if (!request.aborted) {
        this.card.completeFollowUp(fullText);
      }
    } catch (error) {
      if (!request.aborted) {
        this.card.showFollowUpError(error.message || 'Something went wrong. Please try again.');
      }
    } finally {
      if (this.activeRequest === request) {
        this.activeRequest = null;
      }
    }
  },

  async saveToHistory(context, mode, explanation) {
    try {
      await TextExplainStorage.addHistoryEntry({
        selectedText: context.selectedText,
        explanation,
        mode,
        pageUrl: context.pageMeta?.url || '',
        pageTitle: context.pageMeta?.title || ''
      });
    } catch {
      // History is optional — don't block the explain flow
    }
  },

  onCardClose() {
    this.abortActiveRequest();
    this.savedContext = null;
    this.card.close();
    if (this.currentContext && this.preferences.showFloatingButton !== false) {
      this.fab.show({
        rect: this.currentContext.rect,
        cursor: this.currentContext.cursor
      });
    }
  },

  onKeyDown(event) {
    if (event.key === 'Escape' && this.card.isOpen()) {
      event.preventDefault();
      this.onCardClose();
      return;
    }

    const isShortcut = (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'e';
    if (isShortcut) {
      event.preventDefault();
      this.triggerExplain();
    }
  },

  onMouseDown(event) {
    if (!this.card.isOpen()) {
      return;
    }

    const path = event.composedPath();
    if (path.includes(this.host) || path.includes(this.card.element)) {
      return;
    }

    this.onCardClose();
  },

  onViewportChange() {
    if (this.card.isOpen() && this.lastAnchorRect) {
      this.card.position(this.lastAnchorRect);
      return;
    }

    if (this.currentContext && !this.card.isOpen() && this.preferences.showFloatingButton !== false) {
      this.fab.show({
        rect: this.currentContext.rect,
        cursor: this.currentContext.cursor
      });
    }
  }
};

TextExplainApp.init();
