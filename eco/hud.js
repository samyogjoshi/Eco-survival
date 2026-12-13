/**
 * ECO SURVIVOR - First-Person HUD & Final Environmental Report UI
 * Modern, non-intrusive dark translucent overlay designed for desktop and mobile.
 */

import { createEnvironment, getEmissionRate, resetEnvironment } from '../systems/environment.js';
import { evaluateEcosystem, resetScore } from '../systems/scoring.js';

const STYLE_ELEMENT_ID = 'eco-survivor-hud-styles';
const ROOT_ELEMENT_ID = 'eco-survivor-hud-root';

const METRIC_CONFIG = [
  { key: 'forestHealth', label: 'Forest Health', icon: '🌲', unit: '%', inverted: false },
  { key: 'airQuality', label: 'Air Quality', icon: '💨', unit: '%', inverted: false },
  { key: 'waterQuality', label: 'Water Quality', icon: '💧', unit: '%', inverted: false },
  { key: 'biodiversity', label: 'Biodiversity', icon: '🦋', unit: '%', inverted: false },
  { key: 'emissions', label: 'Emissions', icon: '🏭', unit: ' t', inverted: true },
];

const hudState = {
  initialized: false,
  root: null,
  elements: {},
  previousValues: null,
  lastNotificationAt: new Map(),
  onRestart: null,
  reportOpen: false,
};

function isBrowserEnvironment() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function formatMetricNumber(value) {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Determines indicator severity class: 'healthy' (green), 'warning' (orange), or 'critical' (red).
 */
export function getIndicatorSeverity(key, value) {
  const num = Number.isFinite(value) ? value : 0;

  if (key === 'emissions') {
    if (num <= 30) return 'healthy';
    if (num <= 70) return 'warning';
    return 'critical';
  }

  if (num >= 65) return 'healthy';
  if (num >= 35) return 'warning';
  return 'critical';
}

function getBarPercent(key, value) {
  const num = Number.isFinite(value) ? value : 0;
  if (key === 'emissions') {
    return Math.max(0, Math.min(100, num));
  }
  return Math.max(0, Math.min(100, num));
}

function injectStyles() {
  if (!isBrowserEnvironment() || document.getElementById(STYLE_ELEMENT_ID)) {
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
    #${ROOT_ELEMENT_ID} {
      --eco-panel-bg: rgba(12, 18, 24, 0.72);
      --eco-panel-border: rgba(255, 255, 255, 0.12);
      --eco-text-primary: #f1f5f9;
      --eco-text-muted: #94a3b8;
      --eco-green: #22c55e;
      --eco-orange: #f59e0b;
      --eco-red: #ef4444;
      --eco-info: #38bdf8;
      position: fixed;
      inset: 0;
      z-index: 1000;
      pointer-events: none;
      font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: var(--eco-text-primary);
      user-select: none;
      -webkit-font-smoothing: antialiased;
    }

    #${ROOT_ELEMENT_ID} * {
      box-sizing: border-box;
    }

    .eco-hud-top {
      position: absolute;
      top: 14px;
      left: 14px;
      right: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      pointer-events: none;
    }

    .eco-panel {
      background: var(--eco-panel-bg);
      border: 1px solid var(--eco-panel-border);
      border-radius: 12px;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      padding: 10px 12px;
    }

    .eco-vitals-panel {
      width: min(272px, 56vw);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .eco-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--eco-text-muted);
      margin-bottom: 2px;
    }

    .eco-rate-pill {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      color: var(--eco-text-primary);
    }

    .eco-metric-row {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .eco-metric-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      line-height: 1.2;
    }

    .eco-metric-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 500;
      color: var(--eco-text-primary);
    }

    .eco-metric-icon {
      font-size: 13px;
      line-height: 1;
    }

    .eco-metric-value {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      font-size: 12px;
      transition: color 0.25s ease;
    }

    .eco-bar-track {
      width: 100%;
      height: 5px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 999px;
      overflow: hidden;
    }

    .eco-bar-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.28s ease, background-color 0.28s ease;
    }

    .eco-severity-healthy {
      color: var(--eco-green);
    }
    .eco-bar-fill.eco-severity-healthy {
      background-color: var(--eco-green);
    }

    .eco-severity-warning {
      color: var(--eco-orange);
    }
    .eco-bar-fill.eco-severity-warning {
      background-color: var(--eco-orange);
    }

    .eco-severity-critical {
      color: var(--eco-red);
    }
    .eco-bar-fill.eco-severity-critical {
      background-color: var(--eco-red);
    }

    .eco-score-panel {
      min-width: 132px;
      text-align: right;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }

    .eco-score-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--eco-text-muted);
    }

    .eco-score-value {
      font-size: clamp(20px, 2.5vw, 28px);
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      color: var(--eco-text-primary);
    }

    .eco-status-badge {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(34, 197, 94, 0.15);
      border: 1px solid rgba(34, 197, 94, 0.35);
      color: var(--eco-green);
      transition: all 0.25s ease;
    }

    .eco-status-badge.eco-severity-warning {
      background: rgba(245, 158, 11, 0.15);
      border-color: rgba(245, 158, 11, 0.35);
      color: var(--eco-orange);
    }

    .eco-status-badge.eco-severity-critical {
      background: rgba(239, 68, 68, 0.18);
      border-color: rgba(239, 68, 68, 0.45);
      color: var(--eco-red);
    }

    .eco-notifications {
      position: absolute;
      top: 14px;
      left: 50%;
      transform: translateX(-50%);
      width: min(360px, 76vw);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      pointer-events: none;
    }

    .eco-toast {
      width: 100%;
      padding: 8px 12px;
      border-radius: 10px;
      background: rgba(12, 18, 24, 0.84);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-left: 3px solid var(--eco-info);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font-size: 12px;
      font-weight: 500;
      line-height: 1.35;
      color: var(--eco-text-primary);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
      animation: ecoToastIn 0.22s ease-out;
      transition: opacity 0.25s ease, transform 0.25s ease;
    }

    .eco-toast.eco-toast-healthy { border-left-color: var(--eco-green); }
    .eco-toast.eco-toast-warning { border-left-color: var(--eco-orange); }
    .eco-toast.eco-toast-critical { border-left-color: var(--eco-red); }
    .eco-toast.eco-toast-leaving {
      opacity: 0;
      transform: translateY(-6px);
    }

    @keyframes ecoToastIn {
      from {
        opacity: 0;
        transform: translateY(-8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .eco-report-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(6, 10, 15, 0.78);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      pointer-events: auto;
    }

    .eco-report-backdrop.is-visible {
      display: flex;
    }

    .eco-report-card {
      width: min(460px, 100%);
      max-height: 92vh;
      overflow-y: auto;
      background: rgba(15, 23, 32, 0.94);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      padding: 22px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .eco-report-header {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .eco-report-eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--eco-text-muted);
    }

    .eco-report-verdict {
      margin: 0;
      font-size: clamp(20px, 3vw, 26px);
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .eco-report-verdict.is-protected { color: var(--eco-green); }
    .eco-report-verdict.is-damaged { color: var(--eco-red); }

    .eco-report-summary {
      margin: 0;
      font-size: 13px;
      line-height: 1.45;
      color: var(--eco-text-muted);
    }

    .eco-report-highlights {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .eco-highlight-box {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 10px 8px;
      text-align: center;
    }

    .eco-highlight-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--eco-text-muted);
      margin-bottom: 4px;
    }

    .eco-highlight-value {
      font-size: 18px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .eco-report-stats {
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 12px;
    }

    .eco-restart-btn {
      width: 100%;
      padding: 12px 16px;
      border: none;
      border-radius: 10px;
      background: linear-gradient(135deg, #22c55e, #16a34a);
      color: #052e16;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.03em;
      cursor: pointer;
      transition: transform 0.15s ease, filter 0.15s ease;
    }

    .eco-restart-btn:hover {
      filter: brightness(1.08);
      transform: translateY(-1px);
    }

    .eco-restart-btn:active {
      transform: translateY(0);
    }

    @media (max-width: 768px) {
      .eco-hud-top {
        top: 10px;
        left: 10px;
        right: 10px;
        gap: 8px;
      }

      .eco-panel {
        padding: 8px 10px;
        border-radius: 10px;
      }

      .eco-vitals-panel {
        width: min(200px, 60vw);
        gap: 5px;
      }

      .eco-metric-meta {
        font-size: 11px;
      }

      .eco-metric-value {
        font-size: 11px;
      }

      .eco-score-panel {
        min-width: 96px;
      }

      .eco-notifications {
        top: auto;
        bottom: 14px;
        width: min(320px, 90vw);
      }

      .eco-report-card {
        padding: 16px;
      }
    }
  `;

  document.head.appendChild(style);
}

function buildMetricRow(config) {
  const row = document.createElement('div');
  row.className = 'eco-metric-row';

  const meta = document.createElement('div');
  meta.className = 'eco-metric-meta';

  const label = document.createElement('span');
  label.className = 'eco-metric-label';
  const icon = document.createElement('span');
  icon.className = 'eco-metric-icon';
  icon.textContent = config.icon;
  const text = document.createElement('span');
  text.textContent = config.label;
  label.append(icon, text);

  const value = document.createElement('span');
  value.className = 'eco-metric-value eco-severity-healthy';
  value.textContent = config.key === 'emissions' ? '0 t' : '100%';

  meta.append(label, value);

  const track = document.createElement('div');
  track.className = 'eco-bar-track';
  const fill = document.createElement('div');
  fill.className = 'eco-bar-fill eco-severity-healthy';
  fill.style.width = config.key === 'emissions' ? '0%' : '100%';
  track.appendChild(fill);

  row.append(meta, track);

  return { row, valueEl: value, fillEl: fill };
}

function createHUDDOM(container) {
  const existing = document.getElementById(ROOT_ELEMENT_ID);
  if (existing) {
    existing.remove();
  }

  const root = document.createElement('div');
  root.id = ROOT_ELEMENT_ID;

  // Top bar: Left vitals + Right score (center of screen remains completely open)
  const topBar = document.createElement('div');
  topBar.className = 'eco-hud-top';

  const vitalsPanel = document.createElement('section');
  vitalsPanel.className = 'eco-panel eco-vitals-panel';
  vitalsPanel.setAttribute('aria-label', 'Environmental Indicators');

  const vitalsHeader = document.createElement('div');
  vitalsHeader.className = 'eco-panel-header';
  const vitalsTitle = document.createElement('span');
  vitalsTitle.textContent = 'Ecosystem Vitals';
  const ratePill = document.createElement('span');
  ratePill.className = 'eco-rate-pill';
  ratePill.textContent = 'Rate 1.0x';
  vitalsHeader.append(vitalsTitle, ratePill);
  vitalsPanel.appendChild(vitalsHeader);

  const metricRefs = {};
  for (const config of METRIC_CONFIG) {
    const built = buildMetricRow(config);
    metricRefs[config.key] = built;
    vitalsPanel.appendChild(built.row);
  }

  const scorePanel = document.createElement('section');
  scorePanel.className = 'eco-panel eco-score-panel';
  scorePanel.setAttribute('aria-label', 'Player Score');

  const scoreLabel = document.createElement('div');
  scoreLabel.className = 'eco-score-label';
  scoreLabel.textContent = 'Score';

  const scoreValue = document.createElement('div');
  scoreValue.className = 'eco-score-value';
  scoreValue.textContent = '0';

  const statusBadge = document.createElement('div');
  statusBadge.className = 'eco-status-badge eco-severity-healthy';
  statusBadge.textContent = 'Healthy';

  scorePanel.append(scoreLabel, scoreValue, statusBadge);
  topBar.append(vitalsPanel, scorePanel);

  // Notifications stack
  const notifications = document.createElement('div');
  notifications.className = 'eco-notifications';
  notifications.setAttribute('aria-live', 'polite');

  // Game End Report modal
  const reportBackdrop = document.createElement('div');
  reportBackdrop.className = 'eco-report-backdrop';
  reportBackdrop.setAttribute('role', 'dialog');
  reportBackdrop.setAttribute('aria-modal', 'true');
  reportBackdrop.setAttribute('aria-label', 'Final Environmental Report');

  const reportCard = document.createElement('div');
  reportCard.className = 'eco-report-card';

  const reportHeader = document.createElement('div');
  reportHeader.className = 'eco-report-header';

  const reportEyebrow = document.createElement('div');
  reportEyebrow.className = 'eco-report-eyebrow';
  reportEyebrow.textContent = 'Final Environmental Report';

  const reportVerdict = document.createElement('h2');
  reportVerdict.className = 'eco-report-verdict';

  const reportSummary = document.createElement('p');
  reportSummary.className = 'eco-report-summary';

  reportHeader.append(reportEyebrow, reportVerdict, reportSummary);

  const highlights = document.createElement('div');
  highlights.className = 'eco-report-highlights';

  const finalScoreBox = document.createElement('div');
  finalScoreBox.className = 'eco-highlight-box';
  finalScoreBox.innerHTML = `<div class="eco-highlight-label">Final Score</div><div class="eco-highlight-value" data-field="score">0</div>`;

  const healthIndexBox = document.createElement('div');
  healthIndexBox.className = 'eco-highlight-box';
  healthIndexBox.innerHTML = `<div class="eco-highlight-label">Eco Index</div><div class="eco-highlight-value" data-field="healthIndex">100</div>`;

  const gradeBox = document.createElement('div');
  gradeBox.className = 'eco-highlight-box';
  gradeBox.innerHTML = `<div class="eco-highlight-label">Rating</div><div class="eco-highlight-value" data-field="grade">A</div>`;

  highlights.append(finalScoreBox, healthIndexBox, gradeBox);

  const reportStats = document.createElement('div');
  reportStats.className = 'eco-report-stats';

  const reportMetricRefs = {};
  for (const config of METRIC_CONFIG) {
    const built = buildMetricRow(config);
    reportMetricRefs[config.key] = built;
    reportStats.appendChild(built.row);
  }

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.id = 'eco-restart-btn';
  restartBtn.className = 'eco-restart-btn';
  restartBtn.textContent = 'Restart Mission';
  restartBtn.addEventListener('click', () => {
    handleRestart();
  });

  reportCard.append(reportHeader, highlights, reportStats, restartBtn);
  reportBackdrop.appendChild(reportCard);

  root.append(topBar, notifications, reportBackdrop);
  container.appendChild(root);

  hudState.root = root;
  hudState.elements = {
    metricRefs,
    ratePill,
    scoreValue,
    statusBadge,
    notifications,
    reportBackdrop,
    reportVerdict,
    reportSummary,
    reportScore: finalScoreBox.querySelector('[data-field="score"]'),
    reportHealthIndex: healthIndexBox.querySelector('[data-field="healthIndex"]'),
    reportGrade: gradeBox.querySelector('[data-field="grade"]'),
    reportMetricRefs,
    restartBtn,
  };
}

function handleRestart() {
  hideEndReport();

  if (typeof hudState.onRestart === 'function') {
    hudState.onRestart();
  } else {
    resetEnvironment();
    resetScore();
    hudState.previousValues = null;
    updateHUD(createEnvironment(), 0);
  }

  if (isBrowserEnvironment()) {
    window.dispatchEvent(new CustomEvent('eco-survivor:restart'));
  }
}

function applyMetricVisual(ref, config, rawValue) {
  const value = Number.isFinite(rawValue) ? rawValue : 0;
  const severity = getIndicatorSeverity(config.key, value);
  const percent = getBarPercent(config.key, value);

  ref.valueEl.textContent = `${formatMetricNumber(value)}${config.unit}`;
  ref.valueEl.className = `eco-metric-value eco-severity-${severity}`;

  ref.fillEl.style.width = `${percent}%`;
  ref.fillEl.className = `eco-bar-fill eco-severity-${severity}`;

  return severity;
}

function detectAndNotifyChanges(env) {
  const currentRate = getEmissionRate();

  if (!hudState.previousValues) {
    hudState.previousValues = {
      forestHealth: env.forestHealth,
      airQuality: env.airQuality,
      waterQuality: env.waterQuality,
      biodiversity: env.biodiversity,
      emissions: env.emissions,
      emissionRate: currentRate,
    };
    return;
  }

  const prev = hudState.previousValues;
  const now = Date.now();

  if (Math.abs(currentRate - prev.emissionRate) >= 0.05) {
    const rateReduced = currentRate < prev.emissionRate;
    showNotification(
      rateReduced
        ? `Renewable energy active: Emission rate reduced to ${currentRate.toFixed(2)}x`
        : `Fossil-fuel impact: Emission rate increased to ${currentRate.toFixed(2)}x`,
      rateReduced ? 'healthy' : 'warning'
    );
    prev.emissionRate = currentRate;
  }

  for (const config of METRIC_CONFIG) {
    const currVal = Number.isFinite(env[config.key]) ? env[config.key] : 0;
    const prevVal = Number.isFinite(prev[config.key]) ? prev[config.key] : 0;
    const delta = Math.round((currVal - prevVal) * 10) / 10;

    if (Math.abs(delta) < 0.5) {
      continue;
    }

    const lastShown = hudState.lastNotificationAt.get(config.key) || 0;
    const currSeverity = getIndicatorSeverity(config.key, currVal);
    const prevSeverity = getIndicatorSeverity(config.key, prevVal);
    const crossedThreshold = currSeverity !== prevSeverity;

    // Throttle frequent per-frame ticks unless a status threshold was crossed
    if (!crossedThreshold && now - lastShown < 1800) {
      continue;
    }

    const improved = config.inverted ? delta < 0 : delta > 0;
    const sign = delta > 0 ? '+' : '';
    const severity = crossedThreshold ? currSeverity : improved ? 'healthy' : currSeverity === 'critical' ? 'critical' : 'warning';
    const text = crossedThreshold
      ? `${config.label} is now ${currSeverity.toUpperCase()} (${formatMetricNumber(currVal)}${config.unit})`
      : `${config.label} ${sign}${formatMetricNumber(delta)}${config.unit}`;

    showNotification(text, severity);
    hudState.lastNotificationAt.set(config.key, now);
    prev[config.key] = currVal;
  }
}

/**
 * Initializes and mounts the HUD into the DOM.
 * @param {{ container?: HTMLElement, onRestart?: () => void }} [options]
 */
export function initHUD(options = {}) {
  if (options.onRestart) {
    hudState.onRestart = options.onRestart;
  }

  if (!isBrowserEnvironment()) {
    return null;
  }

  injectStyles();

  if (!hudState.initialized || !document.getElementById(ROOT_ELEMENT_ID)) {
    const container = options.container || document.body;
    createHUDDOM(container);
    hudState.initialized = true;
  }

  return hudState.root;
}

/**
 * Displays a non-blocking notification toast when environmental conditions change.
 * @param {string} message
 * @param {'healthy'|'warning'|'critical'|'info'} [severity='info']
 * @param {number} [durationMs=3400]
 */
export function showNotification(message, severity = 'info', durationMs = 3400) {
  if (!isBrowserEnvironment() || !message) {
    return;
  }

  if (!hudState.initialized) {
    initHUD();
  }

  const stack = hudState.elements.notifications;
  if (!stack) return;

  // Keep at most 4 visible toasts so the viewport remains clear
  while (stack.children.length >= 4) {
    stack.removeChild(stack.firstElementChild);
  }

  const toast = document.createElement('div');
  toast.className = `eco-toast eco-toast-${severity}`;
  toast.textContent = message;
  stack.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add('eco-toast-leaving');
    window.setTimeout(() => {
      if (toast.parentNode === stack) {
        stack.removeChild(toast);
      }
    }, 260);
  }, durationMs);
}

/**
 * Shared HUD interface: updates all environmental indicators, score, and change notifications.
 * @param {ReturnType<typeof createEnvironment>} [environment]
 * @param {number} [score]
 */
export function updateHUD(environment, score) {
  const env = environment || createEnvironment();
  const displayScore = Number.isFinite(score) ? score : env.score || 0;

  if (!isBrowserEnvironment()) {
    return;
  }

  if (!hudState.initialized || !document.getElementById(ROOT_ELEMENT_ID)) {
    initHUD();
  }

  const { metricRefs, ratePill, scoreValue, statusBadge } = hudState.elements;

  let worstSeverity = 'healthy';
  for (const config of METRIC_CONFIG) {
    const severity = applyMetricVisual(metricRefs[config.key], config, env[config.key]);
    if (severity === 'critical') {
      worstSeverity = 'critical';
    } else if (severity === 'warning' && worstSeverity !== 'critical') {
      worstSeverity = 'warning';
    }
  }

  const rate = getEmissionRate();
  ratePill.textContent = `Emission Rate ${rate.toFixed(2)}x`;
  scoreValue.textContent = String(Math.max(0, Math.round(displayScore)));

  const statusLabels = {
    healthy: 'Healthy',
    warning: 'At Risk',
    critical: 'Critical',
  };
  statusBadge.textContent = statusLabels[worstSeverity];
  statusBadge.className = `eco-status-badge eco-severity-${worstSeverity}`;

  detectAndNotifyChanges(env);
}

/**
 * Displays the Final Environmental Report modal with outcome, statistics, score, and restart button.
 * @param {ReturnType<typeof createEnvironment>} [environment]
 * @param {{ onRestart?: () => void }} [options]
 */
export function showEndReport(environment, options = {}) {
  const env = environment || createEnvironment();
  if (options.onRestart) {
    hudState.onRestart = options.onRestart;
  }

  const report = evaluateEcosystem(env);

  if (!isBrowserEnvironment()) {
    return report;
  }

  if (!hudState.initialized || !document.getElementById(ROOT_ELEMENT_ID)) {
    initHUD();
  }

  updateHUD(env, report.score);

  if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
    document.exitPointerLock();
  }

  const {
    reportBackdrop,
    reportVerdict,
    reportSummary,
    reportScore,
    reportHealthIndex,
    reportGrade,
    reportMetricRefs,
  } = hudState.elements;

  reportVerdict.textContent = report.status;
  reportVerdict.className = `eco-report-verdict ${report.protected ? 'is-protected' : 'is-damaged'}`;
  reportSummary.textContent = report.summary;

  reportScore.textContent = String(report.score);
  reportHealthIndex.textContent = `${report.healthIndex}%`;
  reportGrade.textContent = report.grade;

  for (const config of METRIC_CONFIG) {
    applyMetricVisual(reportMetricRefs[config.key], config, report.metrics[config.key]);
  }

  reportBackdrop.classList.add('is-visible');
  hudState.reportOpen = true;

  return report;
}

/**
 * Hides the Final Environmental Report modal.
 */
export function hideEndReport() {
  if (!isBrowserEnvironment() || !hudState.elements.reportBackdrop) {
    return;
  }
  hudState.elements.reportBackdrop.classList.remove('is-visible');
  hudState.reportOpen = false;
}

/**
 * Removes HUD DOM nodes and resets internal UI state.
 */
export function destroyHUD() {
  if (isBrowserEnvironment()) {
    const existing = document.getElementById(ROOT_ELEMENT_ID);
    if (existing) existing.remove();
  }
  hudState.initialized = false;
  hudState.root = null;
  hudState.elements = {};
  hudState.previousValues = null;
  hudState.lastNotificationAt.clear();
  hudState.reportOpen = false;
}