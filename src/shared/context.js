const TextExplainContext = {
  BLOCK_TAGS: new Set([
    'P', 'LI', 'TD', 'TH', 'DIV', 'ARTICLE', 'SECTION',
    'BLOCKQUOTE', 'FIGCAPTION', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'
  ]),

  findParentBlock(node) {
    let current = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;

    while (current && current !== document.body) {
      if (current.nodeType === Node.ELEMENT_NODE && this.BLOCK_TAGS.has(current.tagName)) {
        return current;
      }
      current = current.parentElement;
    }

    return null;
  },

  getSiteName() {
    const ogSite = document.querySelector('meta[property="og:site_name"]');
    if (ogSite?.content) {
      return ogSite.content.trim();
    }

    try {
      return new URL(location.href).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  },

  extract(selection) {
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const selectedText = selection.toString().trim();
    if (!selectedText) {
      return null;
    }

    const range = selection.getRangeAt(0);
    const block = this.findParentBlock(range.commonAncestorContainer);
    const paragraphText = block?.innerText?.trim() ?? '';
    const { MAX_CONTEXT_LENGTH, MAX_SELECTION_LENGTH } = TextExplainConstants;

    return {
      selectedText: selectedText.slice(0, MAX_SELECTION_LENGTH),
      surroundingText: paragraphText.slice(0, MAX_CONTEXT_LENGTH),
      pageMeta: {
        title: document.title,
        url: location.href,
        siteName: this.getSiteName()
      }
    };
  }
};
