/**
 * STUB — ui/hud.js
 * Replace with real implementation from teammate.
 * CONTRACT: createHUD(state) -> { update(state), show(), hide(), dispose() }
 * state: { health, maxHealth, temperature, firesExtinguished, timeSurvived, hasBucket }
 */

export function createHUD(state) {
  const root = document.getElementById('ui-root');
  
  // Create HUD panels
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="hud-panel" id="hud-health">
      <div class="hud-row">
        <span class="hud-label">Health</span>
        <span class="hud-value" id="health-value">${state.health}</span>
      </div>
      <div class="hud-bar"><div class="hud-bar-fill health" id="health-bar" style="width: 100%"></div></div>
    </div>
    <div class="hud-panel" id="hud-temp">
      <div class="hud-row">
        <span class="hud-label">Temperature</span>
        <span class="hud-value" id="temp-value">${state.temperature.toFixed(1)}°C</span>
      </div>
      <div class="hud-bar"><div class="hud-bar-fill temperature" id="temp-bar" style="width: 50%"></div></div>
    </div>
    <div class="hud-panel hud-stat" id="hud-fires">
      <div class="hud-stat-value" id="fires-value">${state.firesExtinguished}</div>
      <div class="hud-stat-label">Fires Out</div>
    </div>
    <div class="hud-panel hud-stat" id="hud-time">
      <div class="hud-stat-value" id="time-value">0:00</div>
      <div class="hud-stat-label">Survived</div>
    </div>
    <div class="hud-panel" id="hud-bucket">
      <div class="hud-row">
        <span class="hud-label">Bucket</span>
        <span class="hud-value" id="bucket-value">Empty</span>
      </div>
      <div class="hud-bar"><div class="hud-bar-fill bucket" id="bucket-bar" style="width: 0%"></div></div>
    </div>
  `;
  root.appendChild(hud);

  const healthBar = hud.querySelector('#health-bar');
  const healthValue = hud.querySelector('#health-value');
  const tempBar = hud.querySelector('#temp-bar');
  const tempValue = hud.querySelector('#temp-value');
  const firesValue = hud.querySelector('#fires-value');
  const timeValue = hud.querySelector('#time-value');
  const bucketValue = hud.querySelector('#bucket-value');
  const bucketBar = hud.querySelector('#bucket-bar');

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function update(newState) {
    Object.assign(state, newState);
    
    // Health
    const healthPct = state.maxHealth > 0 ? state.health / state.maxHealth : 0;
    healthBar.style.width = `${healthPct * 100}%`;
    healthValue.textContent = Math.ceil(state.health);
    
    // Temperature (map -20..50 to 0..100%)
    const tempPct = Math.min(1, Math.max(0, (state.temperature + 20) / 70));
    tempBar.style.width = `${tempPct * 100}%`;
    tempValue.textContent = `${state.temperature.toFixed(1)}°C`;
    
    // Fires extinguished
    firesValue.textContent = state.firesExtinguished;
    
    // Time survived
    timeValue.textContent = formatTime(state.timeSurvived);
    
    // Bucket
    bucketValue.textContent = state.hasBucket ? 'Full' : 'Empty';
    bucketBar.style.width = state.hasBucket ? '100%' : '0%';
  }

  function show() {
    hud.classList.remove('hidden');
  }

  function hide() {
    hud.classList.add('hidden');
  }

  function dispose() {
    hud.remove();
  }

  return { update, show, hide, dispose };
}