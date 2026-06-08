const onboardingView = document.getElementById('onboarding-view');
const mainView = document.getElementById('main-view');
const onboardingModeSelect = document.getElementById('onboarding-mode');
const onboardingStartBtn = document.getElementById('onboarding-start');

const statusDot = document.getElementById('ai-status-dot');
const statusText = document.getElementById('ai-status-text');
const statusHint = document.getElementById('ai-status-hint');
const statusCard = document.getElementById('ai-status-card');
const setupDetails = document.getElementById('setup-details');
const saveStatus = document.getElementById('save-status');

const defaultModeSelect = document.getElementById('default-mode');
const detailLevelSelect = document.getElementById('detail-level');
const includeContextCheckbox = document.getElementById('include-context');
const showFabCheckbox = document.getElementById('show-fab');
const shortcutLabel = document.getElementById('shortcut-label');

const historyList = document.getElementById('history-list');
const historyEmpty = document.getElementById('history-empty');
const clearHistoryBtn = document.getElementById('clear-history');

if (navigator.platform.toUpperCase().includes('MAC')) {
  shortcutLabel.textContent = '⌘⇧E';
}

const STATUS_CONFIG = {
  available: {
    label: 'Gemini Nano ready',
    type: 'success',
    hint: null
  },
  downloadable: {
    label: 'AI will download on first use',
    type: 'warning',
    hint: 'Chrome will automatically download the model (~2–4 GB) when you first click Explain.'
  },
  downloading: {
    label: 'AI model downloading…',
    type: 'warning',
    hint: 'Please wait for the download to finish, then try again.'
  },
  unavailable: {
    label: 'Not supported on this device',
    type: 'error',
    hint: 'Your device may not meet the requirements (16 GB RAM or compatible GPU, 22 GB free disk).'
  },
  unsupported: {
    label: 'Not available in this browser',
    type: 'error',
    hint: 'Please update to Chrome 148 or later on a desktop device (Windows, macOS, or Linux).'
  }
};

function populateModeSelects() {
  TextExplainConstants.MODE_ORDER.forEach((mode) => {
    const label = TextExplainConstants.MODE_LABELS[mode];

    const onboardingOption = document.createElement('option');
    onboardingOption.value = mode;
    onboardingOption.textContent = label;
    onboardingModeSelect.appendChild(onboardingOption);

    const settingsOption = document.createElement('option');
    settingsOption.value = mode;
    settingsOption.textContent = label;
    defaultModeSelect.appendChild(settingsOption);
  });
}

async function loadSettings() {
  const prefs = await chrome.storage.sync.get(TextExplainConstants.DEFAULT_PREFERENCES);
  defaultModeSelect.value = prefs.defaultMode;
  detailLevelSelect.value = prefs.detailLevel;
  includeContextCheckbox.checked = prefs.includeContext;
  showFabCheckbox.checked = prefs.showFloatingButton;
  onboardingModeSelect.value = prefs.defaultMode;
}

let saveTimer = null;

function showSaved() {
  saveStatus.hidden = false;
  saveStatus.textContent = 'Saved';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveStatus.hidden = true;
  }, 1500);
}

async function saveSettings() {
  const prefs = {
    defaultMode: defaultModeSelect.value,
    detailLevel: detailLevelSelect.value,
    includeContext: includeContextCheckbox.checked,
    showFloatingButton: showFabCheckbox.checked
  };

  await chrome.storage.sync.set(prefs);
  showSaved();
}

function formatHistoryDate(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function truncate(text, max = 80) {
  if (!text || text.length <= max) {
    return text || '';
  }
  return `${text.slice(0, max)}…`;
}

async function renderHistory() {
  const history = await TextExplainStorage.getHistory();
  historyList.innerHTML = '';

  if (history.length === 0) {
    historyEmpty.hidden = false;
    clearHistoryBtn.disabled = true;
    return;
  }

  historyEmpty.hidden = true;
  clearHistoryBtn.disabled = false;

  history.slice(0, 10).forEach((entry) => {
    const item = document.createElement('li');
    item.className = 'popup__history-item';

    const modeLabel = TextExplainConstants.MODE_LABELS[entry.mode] || entry.mode;
    const title = entry.pageTitle || 'Unknown page';

    item.innerHTML = `
      <p class="popup__history-meta">
        <span>${formatHistoryDate(entry.timestamp)}</span>
        <span class="popup__history-mode">${modeLabel}</span>
      </p>
      <p class="popup__history-selected">"${truncate(entry.selectedText, 60)}"</p>
      <p class="popup__history-explanation">${truncate(entry.explanation, 100)}</p>
      <p class="popup__history-page">${truncate(title, 40)}</p>
    `;

    historyList.appendChild(item);
  });
}

async function checkAIStatus() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.id) {
      setStatus('unsupported', 'Open a webpage first, then reopen this popup.');
      return;
    }

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: async () => {
        if (typeof LanguageModel === 'undefined') {
          return 'unsupported';
        }
        try {
          return await LanguageModel.availability({ languages: ['en'] });
        } catch {
          return 'unavailable';
        }
      }
    });

    const config = STATUS_CONFIG[result] || STATUS_CONFIG.unavailable;
    setStatus(result, config.hint);

    if (result === 'unavailable' || result === 'unsupported') {
      setupDetails.open = true;
    }
  } catch {
    setStatus('unsupported', 'Navigate to a normal webpage and reopen this popup.');
  }
}

function setStatus(key, overrideHint) {
  const config = STATUS_CONFIG[key] || STATUS_CONFIG.unsupported;
  statusText.textContent = config.label;
  statusCard.className = `popup__status-card popup__status-card--${config.type}`;
  statusDot.className = `popup__status-dot popup__status-dot--${config.type}`;

  const hint = overrideHint ?? config.hint;
  if (hint) {
    statusHint.textContent = hint;
    statusHint.hidden = false;
  } else {
    statusHint.hidden = true;
  }
}

async function initMainView() {
  mainView.hidden = false;
  onboardingView.hidden = true;
  await loadSettings();
  await renderHistory();
  checkAIStatus();
}

async function init() {
  populateModeSelects();

  const onboardingComplete = await TextExplainStorage.isOnboardingComplete();

  if (!onboardingComplete) {
    onboardingView.hidden = false;
    mainView.hidden = true;
    await loadSettings();
    return;
  }

  await initMainView();
}

onboardingStartBtn.addEventListener('click', async () => {
  await TextExplainStorage.completeOnboarding(onboardingModeSelect.value);
  await initMainView();
});

defaultModeSelect.addEventListener('change', saveSettings);
detailLevelSelect.addEventListener('change', saveSettings);
includeContextCheckbox.addEventListener('change', saveSettings);
showFabCheckbox.addEventListener('change', saveSettings);

clearHistoryBtn.addEventListener('click', async () => {
  await TextExplainStorage.clearHistory();
  await renderHistory();
});

init();
