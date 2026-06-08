# Text Explain

A Chrome extension that explains selected text on any webpage using **Chrome's built-in AI (Gemini Nano)**. No API keys, no external servers — explanations run locally on your device.

**Version:** 0.5.2  
**Manifest:** V3

---

## Features

| Feature | Description |
|---------|-------------|
| **Text selection explain** | Highlight text on any page and get a clear, AI-generated explanation |
| **Six explanation modes** | Beginner, Technical, Academic, Short summary, Simplify language, With examples |
| **Detail levels** | Brief, Medium, or Detailed responses |
| **Follow-up questions** | Ask additional questions about the selected text after the initial explanation |
| **Floating action button (FAB)** | Green info icon appears near your cursor when you select text |
| **Explanation card** | In-page card with mode picker, streaming output, copy, re-explain, and fullscreen |
| **Keyboard shortcut** | `Ctrl+Shift+E` (Windows/Linux) or `⌘⇧E` (macOS) to explain the current selection |
| **Settings popup** | Default mode, detail level, context toggle, FAB visibility, AI status |
| **Explanation history** | Last 100 explanations stored locally on your device |
| **Onboarding** | First-run welcome screen with privacy summary and default mode picker |
| **Context-aware** | Optionally includes the surrounding paragraph and page metadata |
| **Accessibility** | ARIA labels, live regions for streaming text, keyboard support (Escape to close) |
| **Dark mode** | Card and popup adapt to system color scheme |

---

## Requirements

- **Browser:** Chrome **148+** on desktop (Windows, macOS, or Linux)
- **RAM:** 16 GB recommended
- **Disk:** ~22 GB free (Chrome downloads the on-device model automatically, ~2–4 GB)
- **No flags required** on Chrome 148+ — the model downloads on first use

---

## Installation

### Load as an unpacked extension (development)

1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the project root folder (`Text Explain`).
5. Pin the extension from the toolbar if you like.

### First use

1. Click the Text Explain icon in the toolbar to open the popup.
2. Complete the onboarding flow and pick a default explanation mode.
3. On the first explanation, Chrome may download the Gemini Nano model in the background.
4. Check AI status in the popup — it should show **Gemini Nano ready** when available.

---

## How to Use

### Method 1 — Floating button

1. Select at least 2 characters of text on any webpage.
2. Click the green **info icon** that appears near your cursor.
3. Choose an explanation mode from the dropdown.
4. Click **Explain**.
5. Read the streaming explanation in the card.

### Method 2 — Keyboard shortcut

1. Select text on the page.
2. Press **`Ctrl+Shift+E`** (or **`⌘⇧E`** on Mac).
3. The card opens and starts explaining automatically.

### Follow-up questions

After an explanation finishes:

1. Scroll to **Ask a follow-up question** at the bottom of the card.
2. Type a question (e.g. *“Can you give a real-world example?”*).
3. Click **Ask** — the answer streams below your question.
4. Ask as many follow-ups as you need; the thread builds up in the card.

### Other card actions

| Action | What it does |
|--------|----------------|
| **Re-explain** | Run a new explanation with the current mode (clears follow-ups) |
| **Copy** | Copy the main explanation to the clipboard |
| **Fullscreen** | Expand the card to use more screen space |
| **Close** | Dismiss the card (click X, press Escape, or click outside) |

### Settings (extension popup)

Click the Text Explain toolbar icon to open the popup:

- **Default mode** — Pre-selected mode when the card opens
- **Detail level** — Brief / Medium / Detailed
- **Include surrounding paragraph** — Sends extra page context to the AI
- **Show floating button** — Toggle the FAB on text selection
- **Recent explanations** — Browse or clear local history

---

## File Structure

```
Text Explain/
├── manifest.json                 # Extension manifest (permissions, scripts, commands)
├── README.md                     # This file
├── PLAN.md                       # Original product/implementation plan
├── assets/
│   └── icons/                    # Extension icons (16, 32, 48, 128 px)
└── src/
    ├── background/
    │   └── service-worker.js     # Install hook, keyboard command routing
    ├── content/
    │   ├── content.js            # Main orchestrator — wires selection, FAB, card, AI
    │   ├── selection.js          # Debounced text selection listener
    │   ├── page-ai-runner.js     # Runs LanguageModel API in page MAIN world
    │   └── ui/
    │       ├── fab.js            # Floating action button near cursor
    │       ├── card.js           # Explanation card UI and state
    │       └── styles.css        # Shadow DOM styles (green theme, dark mode)
    ├── popup/
    │   ├── popup.html            # Settings, onboarding, history UI
    │   ├── popup.js              # Popup logic and AI status checks
    │   └── popup.css             # Popup styles
    └── shared/
        ├── constants.js          # Modes, limits, storage keys, message types
        ├── prompts.js            # System/user prompt templates per mode
        ├── ai-engine.js          # Bridge between content script and page AI runner
        ├── context.js            # Extracts selection + surrounding paragraph + page meta
        └── storage.js            # Preferences, history, onboarding (chrome.storage)
```

---

## Architecture

### High-level flow

```
User selects text
       │
       ▼
selection.js ──► content.js ──► fab.js (show button)
       │
       ▼ (user clicks FAB or uses shortcut)
content.js ──► card.js (open idle card)
       │
       ▼ (user clicks Explain)
content.js ──► ai-engine.js ──postMessage──► page-ai-runner.js
       │                                              │
       │                                              ▼
       │                                    LanguageModel (Gemini Nano)
       │                                              │
       ◄──────────── streaming chunks ◄───────────────┘
       │
       ▼
card.js (display explanation + follow-up UI)
```

### Why two AI layers?

Chrome's `LanguageModel` API is only available in the page's **MAIN** world. Content scripts run in an **isolated** world, so the extension injects `page-ai-runner.js` into the page and communicates via `window.postMessage`. The content script never touches the AI API directly.

---

## Component Reference

### `manifest.json`

Defines extension metadata, permissions (`storage`, `scripting`, `activeTab`), content script load order, popup, keyboard command, and web-accessible resources (`styles.css`, `page-ai-runner.js`).

### `src/background/service-worker.js`

- Sets the onboarding flag on first install.
- Listens for the `explain-selection` keyboard command and forwards it to the active tab's content script.

### `src/content/content.js` — `TextExplainApp`

Central coordinator:

- Creates a Shadow DOM host (`#text-explain-root`) so page CSS cannot break the UI.
- Loads preferences and wires FAB, card, and selection modules.
- Handles explain requests, follow-up requests, history saving, and dismiss behavior.
- Preserves `savedContext` while the card is open so re-explain works even if the selection collapses.

### `src/content/selection.js` — `TextExplainSelection`

- Listens for `mouseup` and `selectionchange` (debounced 300 ms).
- Ignores selections inside the extension's Shadow DOM.
- Captures cursor position (`clientX` / `clientY`) for FAB placement.
- Extracts context via `TextExplainContext.extract()`.

### `src/content/ui/fab.js` — `TextExplainFAB`

- Renders the green floating info button.
- Positions it near the user's cursor with viewport clamping.

### `src/content/ui/card.js` — `TextExplainCard`

- Explanation card with header (mode select, fullscreen, close), body, and footer.
- States: `idle` → `loading` → `streaming` → `done` (or `error` / `followup`).
- Streams text with a typing cursor; supports re-explain, copy, and follow-up Q&A thread.
- Repositions above or below the selection anchor on scroll/resize.

### `src/content/ui/styles.css`

All card and FAB styles, emerald green theme, skeleton loader, dark mode via `prefers-color-scheme`.

### `src/content/page-ai-runner.js`

Runs in the page MAIN world:

- Handles `availability`, `explain`, and `followup` message types.
- Creates a `LanguageModel` session, streams via `promptStreaming()`, and replies with chunks.
- Destroys the session after each request.

### `src/shared/ai-engine.js` — `TextExplainAI`

Content-script-side AI bridge:

- Injects `page-ai-runner.js` once per page.
- `explain()` — builds prompts and streams an explanation.
- `askFollowUp()` — sends selected text, prior explanation, Q&A history, and the new question.
- `getAvailability()` — checks if Gemini Nano is ready.
- `abort()` — cancels in-flight requests.

### `src/shared/prompts.js` — `TextExplainPrompts`

Prompt templates for each explanation mode plus follow-up prompts. Modes tailor tone and structure (e.g. Beginner uses analogies; Technical uses precise terminology).

### `src/shared/context.js` — `TextExplainContext`

Builds the payload sent to the AI:

- `selectedText` — trimmed selection (max 500 chars)
- `surroundingText` — parent block paragraph (max 2000 chars)
- `pageMeta` — title, URL, site name

### `src/shared/storage.js` — `TextExplainStorage`

- **Sync storage:** user preferences (default mode, detail level, etc.)
- **Local storage:** onboarding flag, explanation history (max 100 entries)

### `src/shared/constants.js` — `TextExplainConstants`

Shared configuration: mode labels, token limits, selection limits, storage keys, message types.

### `src/popup/` — Settings UI

- First-run onboarding with privacy notes.
- Live Gemini Nano availability status.
- Preference controls with auto-save.
- Recent explanation history list with clear action.
- Troubleshooting section for model download issues.

---

## Explanation Modes

| Mode | Best for |
|------|----------|
| **Beginner / ELI5** | Simple language and everyday analogies |
| **Technical** | Developers and technical readers |
| **Academic** | Formal definitions and structured explanations |
| **Short summary** | 1–2 sentence TL;DR |
| **Simplify language** | Plain English for non-native speakers |
| **With examples** | Explanation plus a concrete real-world example |

---

## Privacy

- **No API keys** — uses Chrome's on-device Gemini Nano.
- **No external servers** — selected text is processed locally.
- **Local history only** — stored in `chrome.storage.local` on your device.
- **Minimal permissions** — `storage`, `scripting`, `activeTab`, and `<all_urls>` for content script injection.

---

## Troubleshooting

| Issue | What to try |
|-------|-------------|
| AI status shows "Not available" | Update to Chrome 148+ on a desktop OS |
| Model downloading | Wait for download to finish, then retry |
| Model never downloads | Open `chrome://components` → update **Optimization Guide On Device Model** |
| FAB doesn't appear | Enable "Show floating button" in popup settings |
| Shortcut doesn't work | Check `chrome://extensions/shortcuts` for conflicts |
| Empty or failed explanation | Select at least 2 characters; try different text |

---

## Development

### Tech stack

- Vanilla JavaScript (no build step)
- Chrome Extension Manifest V3
- Chrome Built-in AI — `LanguageModel` / Gemini Nano
- Shadow DOM for UI isolation

### Script load order (content script)

```
constants.js → prompts.js → storage.js → ai-engine.js → context.js
→ fab.js → card.js → selection.js → content.js
```

### Reload after changes

1. Go to `chrome://extensions`.
2. Click the refresh icon on the Text Explain card.
3. Reload any open tabs where you are testing.

---

## License

Add your license here if you plan to publish the extension.
