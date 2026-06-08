const TextExplainFAB = {
  FAB_SIZE: 36,
  GAP: 10,

  create(shadowRoot, onClick) {
    const button = document.createElement('button');
    button.className = 'te-fab';
    button.setAttribute('aria-label', 'Explain selected text');
    button.setAttribute('title', 'Explain selected text');
    button.innerHTML = `
      <span class="te-fab__ring" aria-hidden="true"></span>
      <svg class="te-fab__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.15"/>
        <path d="M12 11v6M12 7h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
    `;

    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });

    button.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });

    shadowRoot.appendChild(button);

    return {
      element: button,

      show(anchor) {
        const { FAB_SIZE, GAP } = TextExplainFAB;
        const cursor = anchor.cursor || {};
        const rect = anchor.rect || anchor;

        const cx = cursor.x ?? rect.left + rect.width / 2;
        const cy = cursor.y ?? rect.bottom;

        let left = cx + GAP;
        let top = cy + GAP;

        if (left + FAB_SIZE > window.innerWidth - 8) {
          left = cx - FAB_SIZE - GAP;
        }
        if (left < 8) {
          left = 8;
        }

        if (top + FAB_SIZE > window.innerHeight - 8) {
          top = cy - FAB_SIZE - GAP;
        }
        if (top < 8) {
          top = 8;
        }

        button.style.top = `${top}px`;
        button.style.left = `${left}px`;
        button.classList.add('te-fab--visible');
      },

      hide() {
        button.classList.remove('te-fab--visible');
      },

      getRect() {
        return button.getBoundingClientRect();
      }
    };
  }
};
