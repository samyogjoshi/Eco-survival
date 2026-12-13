/**
 * ECO SURVIVOR - hud.js
 * ---------------------------------------------------------------
 * Dark translucent HUD, notifications and the final report screen.
 * Self-contained: injects its own CSS, needs no framework.
 *
 *   import { initHUD, updateHUD } from './ui/hud.js';
 *   initHUD({ onRestart: () => { ...reset world/player... } });
 *
 * After initHUD() the HUD updates itself from environment events.
 * updateHUD(environment, score) can also be called manually.
 * Restart resets the shared environment, calls onRestart, and dispatches
 * a window "ecosurvivor:restart" event.
 */

import {
  INDICATOR_KEYS,
  LABELS,
  getEnvironment,
  getStatus,
  resetEnvironment,
  subscribe,
} from '../systems/environment.js';

/* -------------------------------- styles ------------------------------- */

const CSS = `
.es-hud{--g:#3ddc84;--o:#ffa726;--r:#ff4d4d;--ink:#eef5f0;--dim:rgba(238,245,240,.64);
  --panel:rgba(10,16,14,.52);--edge:rgba(255,255,255,.1);
  position:fixed;inset:0;z-index:50;pointer-events:none;color:var(--ink);
  font:500 13px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.es-hud *{box-sizing:border-box}
.es-hud [data-status=good]{--c:var(--g)}
.es-hud [data-status=warning]{--c:var(--o)}
.es-hud [data-status=critical]{--c:var(--r)}

.es-panel{position:absolute;background:var(--panel);border:1px solid var(--edge);border-radius:12px;
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.es-vitals{top:calc(12px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));
  width:216px;padding:10px 12px;display:grid;gap:9px}
.es-stats{top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));
  width:168px;padding:10px 12px;display:grid;gap:10px}

.es-row{display:grid;grid-template-columns:1fr auto;gap:3px 8px;align-items:baseline}
.es-label{color:var(--dim);white-space:nowrap}
.es-val{color:var(--c);font-weight:700;font-variant-numeric:tabular-nums}
.es-bar{grid-column:1/-1;height:4px;border-radius:2px;background:rgba(255,255,255,.14);overflow:hidden}
.es-bar i{display:block;height:100%;width:0;background:var(--c);transition:width .35s ease,background-color .35s}
.es-row[data-status=critical] .es-val{animation:es-pulse 1.1s ease-in-out infinite}

.es-score .es-big{font-size:26px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.es-score.es-bump .es-big{animation:es-bump .3s ease}
.es-emis .es-big{font-size:17px;font-weight:700;color:var(--c);font-variant-numeric:tabular-nums}
.es-sub{color:var(--dim);font-size:11px}

.es-toasts{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);
  width:min(340px,calc(100vw - 460px));display:flex;flex-direction:column;gap:6px;align-items:stretch}
.es-toast{background:var(--panel);border:1px solid var(--edge);border-left:3px solid var(--c);border-radius:8px;
  padding:7px 10px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  animation:es-in .2s ease-out}
.es-toast.es-out{opacity:0;transition:opacity .2s}

.es-report{position:fixed;inset:0;z-index:60;display:none;place-items:center;padding:16px;pointer-events:auto;
  background:rgba(4,8,7,.8);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.es-report.es-open{display:grid}
.es-card{width:min(460px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;
  background:rgba(14,22,19,.94);border:1px solid var(--edge);border-radius:16px;padding:22px;display:grid;gap:16px}
.es-card h2{margin:0;font-size:22px;line-height:1.2;color:var(--c)}
.es-card p{margin:4px 0 0;color:var(--dim);font-size:14px}
.es-final{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.es-final .es-big{font-size:44px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.es-grade{font-size:13px;color:var(--dim);text-align:right}
.es-grade b{display:block;font-size:26px;color:var(--c)}
.es-break{display:grid;gap:3px;color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums}
.es-break div{display:flex;justify-content:space-between}
.es-list{display:grid;gap:10px}
.es-notes{margin:0;padding-left:18px;color:var(--dim);font-size:13px}
.es-advice{padding:9px 11px;border-radius:8px;background:rgba(255,167,38,.12);border:1px solid rgba(255,167,38,.35);font-size:13px}
.es-btn{pointer-events:auto;cursor:pointer;border:0;border-radius:10px;padding:13px 16px;min-height:44px;
  font:700 15px system-ui,sans-serif;background:var(--g);color:#06140c}
.es-btn:hover{filter:brightness(1.1)}
.es-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}

@keyframes es-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@keyframes es-pulse{50%{opacity:.55}}
@keyframes es-bump{50%{transform:scale(1.12)}}

/* Mobile: compact strip across the top, small footprint */
@media (max-width:640px){
  .es-hud{font-size:12px}
  .es-vitals{left:calc(8px + env(safe-area-inset-left,0px));right:calc(8px + env(safe-area-inset-right,0px));
    top:calc(8px + env(safe-area-inset-top,0px));width:auto;padding:7px 9px;
    grid-template-columns:repeat(4,1fr);gap:8px}
  .es-row{grid-template-columns:1fr;gap:2px}
  .es-row .es-label{font-size:10px;overflow:hidden;text-overflow:ellipsis}
  .es-row .es-val{position:absolute;margin-top:-1px;display:none}
  .es-row .es-label::after{content:attr(data-val);color:var(--c);font-weight:700;margin-left:4px}
  .es-stats{top:calc(64px + env(safe-area-inset-top,0px));right:calc(8px + env(safe-area-inset-right,0px));
    width:auto;grid-auto-flow:column;gap:14px;padding:6px 10px;align-items:center}
  .es-score .es-big{font-size:18px}
  .es-emis .es-big{font-size:14px}
  .es-sub{display:none}
  .es-toasts{top:calc(108px + env(safe-area-inset-top,0px));width:min(320px,calc(100vw - 24px))}
  .es-card{padding:18px}
  .es-final .es-big{font-size:36px}
}
@media (prefers-reduced-motion:reduce){
  .es-hud *,.es-report *{animation:none!important;transition:none!important}
}
`;

/* -------------------------------- state -------------------------------- */

let root = null;
let refs = null;
let unsubscribe = null;
let renderQueued = false;
let options = {};
const toasts = new Map(); // id -> { el, timer }
const MAX_TOASTS = 3;

/* ------------------------------ DOM build ------------------------------ */

function rowHTML(key) {
  return `<div class="es-row" data-key="${key}" data-status="good">
    <span class="es-label">${LABELS[key]}</span><span class="es-val">100</span>
    <div class="es-bar" role="progressbar" aria-label="${LABELS[key]}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div>
  </div>`;
}

function build(mount) {
  const style = document.createElement('style');
  style.id = 'eco-survivor-hud-style';
  style.textContent = CSS;
  document.head.appendChild(style);

  root = document.createElement('div');
  root.className = 'es-hud';
  root.innerHTML = `
    <div class="es-panel es-vitals">${INDICATOR_KEYS.map(rowHTML).join('')}</div>
    <div class="es-panel es-stats">
      <div class="es-score"><div class="es-sub">Score</div><div class="es-big">0</div></div>
      <div class="es-emis" data-status="good">
        <div class="es-sub">Emissions</div>
        <div class="es-big"><span class="es-emis-val">0.0</span> <span class="es-sub">t CO&#8322;e</span></div>
        <div class="es-sub es-rate">Emission rate 100%</div>
      </div>
    </div>
    <div class="es-toasts" aria-live="polite"></div>`;
  mount.appendChild(root);

  const report = document.createElement('div');
  report.className = 'es-report';
  report.setAttribute('role', 'dialog');
  report.setAttribute('aria-modal', 'true');
  report.setAttribute('aria-label', 'Final environmental report');
  mount.appendChild(report);

  refs = {
    style,
    report,
    toasts: root.querySelector('.es-toasts'),
    scoreBox: root.querySelector('.es-score'),
    score: root.querySelector('.es-score .es-big'),
    emis: root.querySelector('.es-emis'),
    emisVal: root.querySelector('.es-emis-val'),
    rate: root.querySelector('.es-rate'),
    rows: Object.fromEntries(
      INDICATOR_KEYS.map((key) => {
        const el = root.querySelector(`.es-row[data-key="${key}"]`);
        return [key, {
          el,
          label: el.querySelector('.es-label'),
          val: el.querySelector('.es-val'),
          bar: el.querySelector('.es-bar'),
          fill: el.querySelector('.es-bar i'),
        }];
      })
    ),
  };
}

/* ------------------------------- rendering ------------------------------ */

/**
 * Refresh every HUD element. Signature matches the shared interface:
 * updateHUD(environment, score). Both arguments are optional.
 */
export function updateHUD(environment = getEnvironment(), score = environment?.score ?? 0) {
  if (!root) initHUD();
  const env = environment;

  for (const key of INDICATOR_KEYS) {
    const row = refs.rows[key];
    const value = Math.max(0, Math.min(100, env[key]));
    const shown = Math.round(value);
    row.el.dataset.status = getStatus(key, value);
    row.val.textContent = shown;
    row.label.dataset.val = shown; // used by the compact mobile layout
    row.fill.style.width = `${value}%`;
    row.bar.setAttribute('aria-valuenow', shown);
  }

  refs.emis.dataset.status = getStatus('emissions', env.emissions);
  refs.emisVal.textContent = env.emissions.toFixed(1);
  refs.rate.textContent = `Emission rate ${Math.round((env.emissionRate ?? 1) * 100)}%`;

  const newScore = Math.round(score);
  if (refs.score.textContent !== String(newScore)) {
    refs.score.textContent = newScore;
    refs.scoreBox.classList.remove('es-bump');
    void refs.scoreBox.offsetWidth; // restart animation
    refs.scoreBox.classList.add('es-bump');
  }
}

function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    updateHUD(getEnvironment());
  });
}

/* ---------------------------- notifications ---------------------------- */

const SEVERITY_STATUS = { good: 'good', warning: 'warning', critical: 'critical', info: 'good' };

/**
 * Show a short notification. Repeating an id refreshes the existing toast
 * instead of stacking new ones (so continuous fire damage doesn't spam).
 */
export function showNotification({ id = String(Math.random()), message, severity = 'info' }) {
  if (!root || !message) return;
  const duration = severity === 'critical' ? 4500 : 3000;

  let entry = toasts.get(id);
  if (entry) {
    clearTimeout(entry.timer);
    entry.el.textContent = message;
    entry.el.dataset.status = SEVERITY_STATUS[severity] || 'good';
    entry.el.classList.remove('es-out');
  } else {
    const el = document.createElement('div');
    el.className = 'es-toast';
    el.dataset.status = SEVERITY_STATUS[severity] || 'good';
    el.textContent = message;
    refs.toasts.appendChild(el);
    entry = { el, timer: 0 };
    toasts.set(id, entry);
    while (toasts.size > MAX_TOASTS) removeToast(toasts.keys().next().value, true);
  }
  entry.timer = setTimeout(() => removeToast(id), duration);
}

function removeToast(id, immediate = false) {
  const entry = toasts.get(id);
  if (!entry) return;
  clearTimeout(entry.timer);
  toasts.delete(id);
  if (immediate) return entry.el.remove();
  entry.el.classList.add('es-out');
  setTimeout(() => entry.el.remove(), 200);
}

/* ----------------------------- final report ----------------------------- */

const fmt = (n) => Math.round(n).toLocaleString();

function reportRow(key, env) {
  const value = env[key];
  return `<div class="es-row" data-status="${getStatus(key, value)}">
    <span class="es-label">${LABELS[key]}</span><span class="es-val">${Math.round(value)}</span>
    <div class="es-bar"><i style="width:${Math.max(0, Math.min(100, value))}%"></i></div>
  </div>`;
}

/** Show the final environmental report with a restart button. */
export function showFinalReport(report) {
  if (!root) initHUD();
  const st = report.stats;
  const statsSnapshot = { ...st };
  const emissionStatus = getStatus('emissions', st.emissions);
  const verdictStatus = report.protected ? 'good' : 'critical';
  const b = report.breakdown;

  refs.report.innerHTML = `
    <div class="es-card" data-status="${verdictStatus}">
      <div>
        <h2>${report.headline}</h2>
        <p>${report.summary}</p>
      </div>
      <div class="es-final">
        <div><div class="es-sub">Final score</div><div class="es-big">${fmt(report.finalScore)}</div></div>
        <div class="es-grade">Ecosystem grade<b>${report.grade}</b></div>
      </div>
      <div class="es-break">
        <div><span>Action points</span><span>${fmt(b.actionScore)}</span></div>
        <div><span>Ecosystem bonus</span><span>+${fmt(b.ecosystemBonus)}</span></div>
        <div><span>Emissions penalty</span><span>&minus;${fmt(b.emissionsPenalty)}</span></div>
      </div>
      <div class="es-list">
        ${INDICATOR_KEYS.map((k) => reportRow(k, statsSnapshot)).join('')}
        <div class="es-row" data-status="${emissionStatus}">
          <span class="es-label">Cumulative emissions</span>
          <span class="es-val">${st.emissions.toFixed(1)} t CO&#8322;e</span>
        </div>
      </div>
      ${report.highlights.length ? `<ul class="es-notes">${report.highlights.map((h) => `<li>${h}</li>`).join('')}</ul>` : ''}
      ${report.advice ? `<div class="es-advice">Next time: ${report.advice}</div>` : ''}
      <button type="button" class="es-btn" data-restart>Restart</button>
    </div>`;

  // Free the cursor so the button can be clicked.
  if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();

  refs.report.classList.add('es-open');
  const btn = refs.report.querySelector('[data-restart]');
  btn.addEventListener('click', restart, { once: true });
  btn.focus();
}

export function hideFinalReport() {
  if (refs) refs.report.classList.remove('es-open');
}

function restart() {
  hideFinalReport();
  resetEnvironment(); // resets shared object, emits 'reset', dispatches "ecosurvivor:restart"
  if (typeof options.onRestart === 'function') options.onRestart();
}

/* ------------------------------ lifecycle ------------------------------- */

function handleEvent(event) {
  switch (event.type) {
    case 'change':
    case 'threshold':
    case 'score':
      scheduleRender();
      break;
    case 'gameover':
      updateHUD(getEnvironment());
      showFinalReport(event.report);
      break;
    case 'reset':
      for (const id of [...toasts.keys()]) removeToast(id, true);
      hideFinalReport();
      updateHUD(getEnvironment());
      break;
  }
  if (event.message && !event.silent) {
    showNotification({ id: event.id, message: event.message, severity: event.severity });
  }
}

/**
 * Build the HUD and start listening to environment events.
 * options: { mount = document.body, onRestart }
 */
export function initHUD(opts = {}) {
  if (root) return;
  options = opts;
  build(opts.mount || document.body);
  unsubscribe = subscribe(handleEvent);
  updateHUD(getEnvironment());
}

/** Remove the HUD and its listeners. */
export function destroyHUD() {
  if (!root) return;
  if (unsubscribe) unsubscribe();
  for (const id of [...toasts.keys()]) removeToast(id, true);
  refs.style.remove();
  refs.report.remove();
  root.remove();
  root = refs = unsubscribe = null;
}
