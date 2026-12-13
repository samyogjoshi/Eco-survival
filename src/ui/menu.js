/**
 * ECO SURVIVOR — Menu System
 * Accessible dialogs: Start, Instructions, Pause, Game Over
 * Promise-based API, focus management, keyboard navigation, reduced motion
 */

const MENU_TEMPLATES = {
  start: {
    title: 'ECO SURVIVOR',
    subtitle: 'Your choices. Your planet. Your future.',
    buttons: [
      { id: 'play', text: 'Play', primary: true, action: 'play' },
      { id: 'instructions', text: 'How to Play', action: 'instructions' },
    ],
  },
  instructions: {
    title: 'How to Play',
    subtitle: 'Survive the climate crisis. Extinguish fires. Adapt.',
    tabs: [
      { id: 'desktop', label: 'Desktop', panel: `
        <dl class="controls-grid">
          <dt>Move</dt><dd>W / A / S / D</dd>
          <dt>Look</dt><dd>Mouse (Pointer Lock)</dd>
          <dt>Interact</dt><dd>E</dd>
          <dt>Water Bucket</dt><dd>Q / Left Click</dd>
          <dt>Pause</dt><dd>Esc</dd>
        </dl>
      ` },
      { id: 'mobile', label: 'Mobile', panel: `
        <dl class="controls-grid">
          <dt>Move</dt><dd>Left Joystick</dd>
          <dt>Look</dt><dd>Drag Right Side</dd>
          <dt>Interact</dt><dd>🤲 Button</dd>
          <dt>Water Bucket</dt><dd>🪣 Button</dd>
          <dt>Pause</dt><dd>⏸️ Button</dd>
        </dl>
      ` },
    ],
    goal: `
      <p style="margin-bottom: 16px; color: var(--muted); line-height: 1.6;">
        Global temperatures are rising. Wildfires spread faster every day.
        You are the last line of defense.
      </p>
      <ul style="color: var(--fg); line-height: 1.8; padding-left: 20px;">
        <li>Find water sources to fill your bucket</li>
        <li>Extinguish fires before they consume the world</li>
        <li>Monitor your health and the global temperature</li>
        <li>Survive as long as possible — every second counts</li>
      </ul>
    `,
    buttons: [
      { id: 'back', text: 'Back', action: 'back' },
    ],
  },
  pause: {
    title: 'Paused',
    subtitle: 'The world waits for your return.',
    buttons: [
      { id: 'resume', text: 'Resume', primary: true, action: 'resume' },
      { id: 'restart', text: 'Restart', action: 'restart' },
      { id: 'instructions', text: 'How to Play', action: 'instructions' },
      { id: 'menu', text: 'Quit to Menu', action: 'menu' },
    ],
  },
  gameover: {
    title: 'Game Over',
    subtitle: '', // Filled dynamically
    stats: true,
    buttons: [
      { id: 'restart', text: 'Restart', primary: true, action: 'restart' },
      { id: 'menu', text: 'Main Menu', action: 'menu' },
    ],
  },
};

let currentOverlay = null;
let currentDialog = null;
let focusableElements = [];
let previousActiveElement = null;
let lastTab = 'desktop';

function createOverlay() {
  const overlay = document.createElement('div');
  overlay.className = 'menu-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = '<div class="menu-dialog" tabindex="-1"></div>';
  document.getElementById('ui-root').appendChild(overlay);
  return overlay;
}

function buildDialog(screen, data = {}) {
  const tpl = MENU_TEMPLATES[screen];
  const dialog = document.createElement('div');
  dialog.className = 'menu-dialog';
  dialog.tabIndex = -1;

  let html = `
    <h1 class="menu-title">${tpl.title}</h1>
    <p class="menu-subtitle" id="menu-subtitle">${tpl.subtitle}</p>
  `;

  if (screen === 'instructions') {
    html += `
      <div class="instructions-tabs" role="tablist" aria-label="Control scheme">
        ${tpl.tabs.map((tab, i) => `
          <button class="instructions-tab ${i === 0 ? 'active' : ''}"
                  role="tab" aria-selected="${i === 0}" aria-controls="panel-${tab.id}"
                  id="tab-${tab.id}" data-tab="${tab.id}">${tab.label}</button>
        `).join('')}
      </div>
      ${tpl.tabs.map((tab, i) => `
        <div class="instructions-panel ${i === 0 ? 'active' : ''}"
             role="tabpanel" id="panel-${tab.id}" aria-labelledby="tab-${tab.id}"
             ${i > 0 ? 'hidden' : ''}>${tab.panel}</div>
      `).join('')}
      <div class="menu-section">
        <h2 class="menu-section-title">Objective</h2>
        ${tpl.goal}
      </div>
    `;
  } else if (screen === 'gameover' && data.stats) {
    const { timeSurvived, firesExtinguished, win } = data.stats;
    html += `
      <p class="menu-subtitle" style="color: ${win ? 'var(--accent)' : 'var(--danger)'};">
        ${data.reason || (win ? 'You saved the planet!' : 'The world burned...')}
      </p>
      <div class="menu-section">
        <div class="stats-grid">
          <div class="stat-item">
            <div class="stat-value">${formatTime(timeSurvived)}</div>
            <div class="stat-label">Time Survived</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${firesExtinguished}</div>
            <div class="stat-label">Fires Extinguished</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${win ? '🏆' : '💀'}</div>
            <div class="stat-label">Outcome</div>
          </div>
        </div>
      </div>
    `;
  }

  html += `
    <div class="menu-section">
      ${tpl.buttons.map(btn => `
        <button class="menu-btn ${btn.primary ? 'primary' : ''} ${btn.danger ? 'danger' : ''} ${btn.ghost ? 'ghost' : ''}"
                data-action="${btn.action}" id="btn-${btn.id}" type="button">
          ${btn.text}
        </button>
      `).join('')}
    </div>
  `;

  dialog.innerHTML = html;
  return dialog;
}

function formatTime(seconds) {
  if (!seconds || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function setupTabSwitching(dialog) {
  const tabs = dialog.querySelectorAll('.instructions-tab');
  const panels = dialog.querySelectorAll('.instructions-panel');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;
      lastTab = tabId;
      tabs.forEach(t => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab);
      });
      panels.forEach(p => {
        const isActive = p.id === `panel-${tabId}`;
        p.classList.toggle('active', isActive);
        p.hidden = !isActive;
      });
    });
  });
}

function setupFocusTrap(dialog) {
  focusableElements = Array.from(dialog.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )).filter(el => !el.disabled && !el.hidden && el.offsetParent !== null);

  dialog.addEventListener('keydown', onKeyDown);
}

function onKeyDown(e) {
  if (e.key !== 'Tab') return;
  const first = focusableElements[0];
  const last = focusableElements[focusableElements.length - 1];
  if (e.shiftKey) {
    if (document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    }
  } else {
    if (document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }
}

function show(screen, data = {}) {
  return new Promise((resolve) => {
    // Hide any existing menu
    hide();

    previousActiveElement = document.activeElement;
    currentOverlay = createOverlay();
    currentDialog = buildDialog(screen, data);
    currentOverlay.querySelector('.menu-dialog').replaceWith(currentDialog);

    // Focus management
    requestAnimationFrame(() => {
      currentOverlay.classList.add('visible');
      const firstBtn = currentDialog.querySelector('.menu-btn');
      firstBtn?.focus();
    });

    // Tab switching for instructions
    if (screen === 'instructions') {
      setupTabSwitching(currentDialog);
    }

    setupFocusTrap(currentDialog);

    // Button handlers
    currentDialog.querySelectorAll('.menu-btn[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        hide();
        resolve({ action, screen });
      });
    });

    // Instructions back button returns to previous screen
    if (screen === 'instructions') {
      const backBtn = currentDialog.querySelector('[data-action="back"]');
      if (backBtn) {
        backBtn.addEventListener('click', () => {
          hide();
          resolve({ action: 'back', screen });
        });
      }
    }

    // Escape key closes pause menu (resume)
    if (screen === 'pause') {
      const escHandler = (e) => {
        if (e.key === 'Escape') {
          const resumeBtn = currentDialog.querySelector('[data-action="resume"]');
          if (resumeBtn) {
            resumeBtn.click();
          }
        }
      };
      document.addEventListener('keydown', escHandler);
      currentOverlay._escHandler = escHandler;
    }

    // Cleanup on hide
    currentOverlay._cleanup = () => {
      document.removeEventListener('keydown', currentOverlay._escHandler);
      currentDialog.removeEventListener('keydown', onKeyDown);
    };
  });
}

function hide() {
  if (currentOverlay) {
    currentOverlay._cleanup?.();
    currentOverlay.classList.remove('visible');
    setTimeout(() => {
      currentOverlay?.remove();
      currentOverlay = null;
      currentDialog = null;
      focusableElements = [];
      previousActiveElement?.focus();
      previousActiveElement = null;
    }, 300);
  }
}

export function showMenu(screen, data = {}) {
  return show(screen, data);
}

export function hideMenu() {
  hide();
}