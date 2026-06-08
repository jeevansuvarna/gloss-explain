const TextExplainStorage = {
  getSync(keys) {
    return new Promise((resolve) => {
      chrome.storage.sync.get(keys, resolve);
    });
  },

  getLocal(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, resolve);
    });
  },

  setSync(items) {
    return new Promise((resolve) => {
      chrome.storage.sync.set(items, resolve);
    });
  },

  setLocal(items) {
    return new Promise((resolve) => {
      chrome.storage.local.set(items, resolve);
    });
  },

  async getPreferences() {
    return this.getSync(TextExplainConstants.DEFAULT_PREFERENCES);
  },

  async isOnboardingComplete() {
    const data = await this.getLocal({
      [TextExplainConstants.STORAGE_KEYS.ONBOARDING_COMPLETE]: false
    });
    return data[TextExplainConstants.STORAGE_KEYS.ONBOARDING_COMPLETE] === true;
  },

  async completeOnboarding(defaultMode) {
    await this.setSync({ defaultMode });
    await this.setLocal({
      [TextExplainConstants.STORAGE_KEYS.ONBOARDING_COMPLETE]: true
    });
  },

  async getHistory() {
    const data = await this.getLocal({
      [TextExplainConstants.STORAGE_KEYS.HISTORY]: []
    });
    return data[TextExplainConstants.STORAGE_KEYS.HISTORY] || [];
  },

  async addHistoryEntry(entry) {
    const history = await this.getHistory();
    const record = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...entry
    };

    history.unshift(record);

    if (history.length > TextExplainConstants.MAX_HISTORY_ENTRIES) {
      history.length = TextExplainConstants.MAX_HISTORY_ENTRIES;
    }

    await this.setLocal({
      [TextExplainConstants.STORAGE_KEYS.HISTORY]: history
    });

    return record;
  },

  async clearHistory() {
    await this.setLocal({
      [TextExplainConstants.STORAGE_KEYS.HISTORY]: []
    });
  }
};
