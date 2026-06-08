importScripts('../shared/constants.js');

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      [TextExplainConstants.STORAGE_KEYS.ONBOARDING_COMPLETE]: false
    });
  }

  console.log('Text Explain extension installed — using Chrome built-in AI (Gemini Nano)');
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'explain-selection') {
    return;
  }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tabId = tabs[0]?.id;
    if (!tabId) {
      return;
    }

    chrome.tabs.sendMessage(tabId, {
      type: TextExplainConstants.MESSAGE_TYPES.EXPLAIN_SELECTION
    });
  });
});
