const TextExplainCard = {
  CARD_WIDTH: 380,
  GAP: 8,

  create(shadowRoot, onClose) {
    const card = document.createElement('div');
    card.className = 'te-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Text explanation');

    const modeOptions = TextExplainConstants.MODE_ORDER.map((mode) => {
      const label = TextExplainConstants.MODE_LABELS[mode];
      return `<option value="${mode}">${label}</option>`;
    }).join('');

    card.innerHTML = `
      <div class="te-card__header">
        <div class="te-card__title">
          <span class="te-card__title-icon" aria-hidden="true">✨</span>
          <span>Explanation</span>
          <select class="te-card__mode-select" aria-label="Explanation mode" title="Explanation mode">
            ${modeOptions}
          </select>
        </div>
        <div class="te-card__header-actions">
          <button class="te-card__icon-btn" data-action="fullscreen" aria-label="Toggle fullscreen" title="Fullscreen">
            <svg class="te-card__icon-expand" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>
            </svg>
            <svg class="te-card__icon-collapse" viewBox="0 0 24 24" aria-hidden="true" hidden>
              <path d="M4 14h6v6M14 4h6v6M14 20h6v-6M4 10h6V4"/>
            </svg>
          </button>
          <button class="te-card__close" aria-label="Close explanation" title="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
          </button>
        </div>
      </div>
      <div class="te-card__body">
        <p class="te-card__selected-label">Selected text</p>
        <p class="te-card__selected-text"></p>
        <div class="te-card__explanation" aria-live="polite" aria-atomic="true"></div>
        <div class="te-card__followup" hidden>
          <p class="te-card__followup-label">Ask a follow-up question</p>
          <div class="te-card__followup-thread" aria-live="polite"></div>
          <form class="te-card__followup-form">
            <input
              class="te-card__followup-input"
              type="text"
              placeholder="e.g. Can you give an example?"
              maxlength="${TextExplainConstants.MAX_FOLLOWUP_QUESTION_LENGTH}"
              aria-label="Follow-up question"
              disabled
            />
            <button
              class="te-card__followup-send te-card__action te-card__action--primary"
              type="submit"
              disabled
            >Ask</button>
          </form>
        </div>
      </div>
      <div class="te-card__footer">
        <button class="te-card__action te-card__action--primary" data-action="explain">Explain</button>
        <button class="te-card__action" data-action="copy" disabled>Copy</button>
      </div>
    `;

    shadowRoot.appendChild(card);

    const modeSelect = card.querySelector('.te-card__mode-select');
    const selectedTextEl = card.querySelector('.te-card__selected-text');
    const explanationEl = card.querySelector('.te-card__explanation');
    const closeBtn = card.querySelector('.te-card__close');
    const fullscreenBtn = card.querySelector('[data-action="fullscreen"]');
    const expandIcon = card.querySelector('.te-card__icon-expand');
    const collapseIcon = card.querySelector('.te-card__icon-collapse');
    const explainBtn = card.querySelector('[data-action="explain"]');
    const copyBtn = card.querySelector('[data-action="copy"]');
    const followUpSection = card.querySelector('.te-card__followup');
    const followUpThread = card.querySelector('.te-card__followup-thread');
    const followUpForm = card.querySelector('.te-card__followup-form');
    const followUpInput = card.querySelector('.te-card__followup-input');
    const followUpSendBtn = card.querySelector('.te-card__followup-send');

    let isOpen = false;
    let currentMode = TextExplainConstants.DEFAULT_PREFERENCES.defaultMode;
    let explanationTextEl = null;
    let cursorEl = null;
    let pendingChunks = '';
    let rafId = null;
    let fullExplanation = '';
    let onExplain = null;
    let onFollowUp = null;
    let state = 'idle';
    let lastAnchorRect = null;
    let repositionRaf = null;
    let isFullscreen = false;
    let followUpHistory = [];
    let activeFollowUpAnswerEl = null;
    let followUpPendingChunks = '';
    let followUpRafId = null;
    let activeFollowUpQuestion = '';

    const scheduleReposition = () => {
      if (!lastAnchorRect || isFullscreen) {
        return;
      }

      if (repositionRaf) {
        cancelAnimationFrame(repositionRaf);
      }

      repositionRaf = requestAnimationFrame(() => {
        repositionRaf = null;
        cardApi.position(lastAnchorRect);
      });
    };

    const flushChunks = () => {
      if (pendingChunks && explanationTextEl) {
        explanationTextEl.textContent += pendingChunks;
        pendingChunks = '';
      }
      rafId = null;
    };

    const flushFollowUpChunks = () => {
      if (followUpPendingChunks && activeFollowUpAnswerEl) {
        activeFollowUpAnswerEl.textContent += followUpPendingChunks;
        followUpPendingChunks = '';
      }
      followUpRafId = null;
    };

    const clearFollowUp = () => {
      followUpThread.innerHTML = '';
      followUpHistory = [];
      activeFollowUpAnswerEl = null;
      activeFollowUpQuestion = '';
      followUpPendingChunks = '';
      followUpSection.hidden = true;
      followUpInput.value = '';
      followUpInput.disabled = true;
      followUpSendBtn.disabled = true;

      if (followUpRafId) {
        cancelAnimationFrame(followUpRafId);
        followUpRafId = null;
      }
    };

    const setFollowUpEnabled = (enabled) => {
      followUpInput.disabled = !enabled;
      followUpSendBtn.disabled = !enabled;
    };

    const clearExplanation = () => {
      explanationEl.innerHTML = '';
      explanationTextEl = null;
      cursorEl = null;
      pendingChunks = '';
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      fullExplanation = '';
      clearFollowUp();
    };

    const setFooterState = (loading) => {
      copyBtn.disabled = loading || !fullExplanation;
      explainBtn.disabled = loading;
      modeSelect.disabled = loading;
    };

    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      onClose();
    });

    fullscreenBtn.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    fullscreenBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      cardApi.toggleFullscreen();
    });

    copyBtn.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    copyBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (!fullExplanation) {
        return;
      }

      try {
        await navigator.clipboard.writeText(fullExplanation);
        const original = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = original;
        }, 1500);
      } catch {
        copyBtn.textContent = 'Failed';
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 1500);
      }
    });

    explainBtn.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    explainBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (onExplain) {
        onExplain();
      }
    });

    modeSelect.addEventListener('change', (event) => {
      event.stopPropagation();
      currentMode = modeSelect.value;
    });

    modeSelect.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    followUpForm.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    followUpForm.addEventListener('submit', (event) => {
      event.preventDefault();
      event.stopPropagation();

      const question = followUpInput.value.trim();
      if (!question || !onFollowUp || state === 'followup') {
        return;
      }

      followUpInput.value = '';
      onFollowUp(question);
    });

    const cardApi = {
      element: card,

      isOpen() {
        return isOpen;
      },

      isLoading() {
        return state === 'loading';
      },

      isBusy() {
        return state === 'loading' || state === 'streaming' || state === 'followup';
      },

      getFullExplanation() {
        return fullExplanation;
      },

      getFollowUpHistory() {
        return followUpHistory.slice();
      },

      getMode() {
        return currentMode;
      },

      setMode(mode) {
        currentMode = mode;
        modeSelect.value = mode;
      },

      updateContext(context) {
        selectedTextEl.textContent = context.selectedText;
      },

      isFullscreen() {
        return isFullscreen;
      },

      toggleFullscreen() {
        isFullscreen = !isFullscreen;
        card.classList.toggle('te-card--fullscreen', isFullscreen);
        expandIcon.hidden = isFullscreen;
        collapseIcon.hidden = !isFullscreen;
        fullscreenBtn.setAttribute(
          'aria-label',
          isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'
        );

        if (!isFullscreen && lastAnchorRect) {
          cardApi.position(lastAnchorRect);
        }
      },

      exitFullscreen() {
        if (!isFullscreen) {
          return;
        }
        isFullscreen = false;
        card.classList.remove('te-card--fullscreen');
        expandIcon.hidden = false;
        collapseIcon.hidden = true;
        fullscreenBtn.setAttribute('aria-label', 'Toggle fullscreen');
      },

      open(context, anchorRect, handlers = {}) {
        currentMode = handlers.initialMode || TextExplainConstants.DEFAULT_PREFERENCES.defaultMode;
        modeSelect.value = currentMode;
        selectedTextEl.textContent = context.selectedText;
        onExplain = handlers.onExplain || null;
        onFollowUp = handlers.onFollowUp || null;
        lastAnchorRect = anchorRect;

        this.showIdle();

        card.classList.add('te-card--visible');
        isOpen = true;
        scheduleReposition();
        explainBtn.focus();
      },

      focusExplainButton() {
        explainBtn.focus();
      },

      showIdle() {
        state = 'idle';
        clearExplanation();
        explainBtn.textContent = 'Explain';
        explainBtn.disabled = false;
        copyBtn.disabled = true;
        modeSelect.disabled = false;

        const hint = document.createElement('p');
        hint.className = 'te-card__idle-hint';
        hint.textContent = 'Choose a mode above, then click Explain.';
        explanationEl.appendChild(hint);
        scheduleReposition();
      },

      showLoading() {
        state = 'loading';
        clearExplanation();
        explainBtn.textContent = 'Explaining…';
        setFooterState(true);

        const skeleton = document.createElement('div');
        skeleton.className = 'te-card__skeleton';
        skeleton.setAttribute('aria-label', 'Generating explanation');
        skeleton.innerHTML = `
          <div class="te-card__skeleton-line"></div>
          <div class="te-card__skeleton-line te-card__skeleton-line--medium"></div>
          <div class="te-card__skeleton-line te-card__skeleton-line--short"></div>
        `;
        explanationEl.appendChild(skeleton);
        scheduleReposition();
      },

      startStreaming() {
        state = 'streaming';
        clearExplanation();

        explanationTextEl = document.createElement('p');
        explanationTextEl.className = 'te-card__explanation-text';
        explanationTextEl.style.margin = '0';

        cursorEl = document.createElement('span');
        cursorEl.className = 'te-card__cursor';
        cursorEl.setAttribute('aria-hidden', 'true');

        explanationEl.appendChild(explanationTextEl);
        explanationEl.appendChild(cursorEl);
        setFooterState(true);
      },

      appendChunk(chunk) {
        if (!explanationTextEl) {
          this.startStreaming();
        }

        pendingChunks += chunk;
        if (!rafId) {
          rafId = requestAnimationFrame(flushChunks);
        }
      },

      showComplete(fullText) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

        if (!explanationTextEl) {
          this.startStreaming();
        }

        explanationTextEl.textContent += pendingChunks;
        pendingChunks = '';
        fullExplanation = fullText;

        if (cursorEl) {
          cursorEl.remove();
          cursorEl = null;
        }

        state = 'done';
        explainBtn.textContent = 'Re-explain';
        setFooterState(false);
        followUpSection.hidden = false;
        setFollowUpEnabled(true);
        scheduleReposition();
      },

      startFollowUp(question) {
        state = 'followup';
        activeFollowUpQuestion = question;
        setFooterState(true);
        setFollowUpEnabled(false);

        const item = document.createElement('div');
        item.className = 'te-card__followup-item';

        const questionEl = document.createElement('p');
        questionEl.className = 'te-card__followup-q';
        questionEl.textContent = question;

        activeFollowUpAnswerEl = document.createElement('p');
        activeFollowUpAnswerEl.className = 'te-card__followup-a';

        item.appendChild(questionEl);
        item.appendChild(activeFollowUpAnswerEl);
        followUpThread.appendChild(item);
        scheduleReposition();
      },

      appendFollowUpChunk(chunk) {
        if (!activeFollowUpAnswerEl) {
          return;
        }

        followUpPendingChunks += chunk;
        if (!followUpRafId) {
          followUpRafId = requestAnimationFrame(flushFollowUpChunks);
        }
      },

      completeFollowUp(fullText) {
        if (followUpRafId) {
          cancelAnimationFrame(followUpRafId);
          followUpRafId = null;
        }

        if (activeFollowUpAnswerEl) {
          activeFollowUpAnswerEl.textContent += followUpPendingChunks;
          followUpPendingChunks = '';
        }

        followUpHistory.push({
          question: activeFollowUpQuestion,
          answer: fullText
        });

        activeFollowUpAnswerEl = null;
        activeFollowUpQuestion = '';
        state = 'done';
        setFooterState(false);
        setFollowUpEnabled(true);
        followUpInput.focus();
        scheduleReposition();
      },

      showFollowUpError(message) {
        if (followUpRafId) {
          cancelAnimationFrame(followUpRafId);
          followUpRafId = null;
        }

        if (activeFollowUpAnswerEl) {
          activeFollowUpAnswerEl.textContent += followUpPendingChunks;
          followUpPendingChunks = '';
          activeFollowUpAnswerEl.classList.add('te-card__followup-a--error');
          activeFollowUpAnswerEl.textContent = message;
        }

        activeFollowUpAnswerEl = null;
        activeFollowUpQuestion = '';
        state = 'done';
        setFooterState(false);
        setFollowUpEnabled(true);
        scheduleReposition();
      },

      showError(message) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

        state = 'error';
        clearExplanation();
        explainBtn.textContent = 'Try again';
        explainBtn.disabled = false;
        copyBtn.disabled = true;
        modeSelect.disabled = false;

        const errorEl = document.createElement('div');
        errorEl.className = 'te-card__error';
        errorEl.textContent = message;
        explanationEl.appendChild(errorEl);
        scheduleReposition();
      },

      position(anchorRect) {
        if (isFullscreen) {
          return;
        }

        lastAnchorRect = anchorRect;
        const { CARD_WIDTH, GAP } = TextExplainCard;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        card.style.visibility = 'hidden';
        card.style.display = 'block';
        const cardHeight = card.offsetHeight || 200;
        card.style.visibility = '';

        let top = anchorRect.bottom + GAP;
        let left = anchorRect.left + (anchorRect.width / 2) - (CARD_WIDTH / 2);
        let placement = 'below';

        if (left + CARD_WIDTH > viewportWidth - 12) {
          left = viewportWidth - CARD_WIDTH - 12;
        }
        if (left < 12) {
          left = 12;
        }

        const spaceBelow = viewportHeight - anchorRect.bottom - GAP;
        const spaceAbove = anchorRect.top - GAP;

        if (cardHeight > spaceBelow && spaceAbove > spaceBelow) {
          top = anchorRect.top - cardHeight - GAP;
          placement = 'above';
        }

        if (top < 12) {
          top = 12;
          placement = 'below';
        }

        if (top + cardHeight > viewportHeight - 12) {
          top = Math.max(12, viewportHeight - cardHeight - 12);
        }

        card.classList.remove('te-card--above', 'te-card--below');
        card.classList.add(placement === 'above' ? 'te-card--above' : 'te-card--below');
        card.style.top = `${top}px`;
        card.style.left = `${left}px`;
      },

      close() {
        if (repositionRaf) {
          cancelAnimationFrame(repositionRaf);
          repositionRaf = null;
        }
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

        card.classList.remove('te-card--visible', 'te-card--above', 'te-card--below', 'te-card--fullscreen');
        isOpen = false;
        state = 'idle';
        onExplain = null;
        onFollowUp = null;
        lastAnchorRect = null;
        isFullscreen = false;
        expandIcon.hidden = false;
        collapseIcon.hidden = true;
      }
    };

    return cardApi;
  }
};
