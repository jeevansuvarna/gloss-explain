const TextExplainSelection = {
  create(shadowRoot, onSelectionChange) {
    const { DEBOUNCE_MS, MIN_SELECTION_LENGTH } = TextExplainConstants;
    let debounceTimer = null;
    let lastContext = null;
    let lastCursor = null;

    const scheduleCheck = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(checkSelection, DEBOUNCE_MS);
    };

    const onMouseUp = (event) => {
      lastCursor = { x: event.clientX, y: event.clientY };
      scheduleCheck();
    };

    const isInsideExtension = (selection) => {
      if (!selection || selection.rangeCount === 0) {
        return false;
      }

      const node = selection.getRangeAt(0).commonAncestorContainer;
      return shadowRoot.contains(node);
    };

    const checkSelection = () => {
      const selection = window.getSelection();

      if (!selection || selection.isCollapsed || isInsideExtension(selection)) {
        lastContext = null;
        onSelectionChange(null);
        return;
      }

      const selectedText = selection.toString().trim();
      if (selectedText.length < MIN_SELECTION_LENGTH) {
        lastContext = null;
        onSelectionChange(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      if (rect.width === 0 && rect.height === 0) {
        lastContext = null;
        onSelectionChange(null);
        return;
      }

      const context = TextExplainContext.extract(selection);
      if (!context) {
        lastContext = null;
        onSelectionChange(null);
        return;
      }

      lastContext = {
        context,
        rect,
        cursor: lastCursor || { x: rect.right, y: rect.bottom }
      };
      onSelectionChange(lastContext);
    };

    const onKeyUp = (event) => {
      if (event.shiftKey || event.key === 'Shift') {
        scheduleCheck();
      }
    };

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('selectionchange', scheduleCheck);

    return {
      getLastContext() {
        return lastContext;
      },

      destroy() {
        clearTimeout(debounceTimer);
        document.removeEventListener('mouseup', onMouseUp);
        document.removeEventListener('keyup', onKeyUp);
        document.removeEventListener('selectionchange', scheduleCheck);
      }
    };
  }
};
