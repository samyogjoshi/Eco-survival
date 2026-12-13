/**
 * ECO SURVIVOR — Main Entry Point
 * Game loop, state machine, module integration
 * 
 * CONTRACT ADAPTERS: Each teammate module has a small adapter section
 * at the top so contract mismatches are one-line fixes.
 */

import { createScene } from './core/scene.js';
import { createWorld } from './core/world.js';
import { createPlayer } from './core/player.js';
import { createInteraction } from './systems/interaction.js';
import { createFireSystem } from './systems/fire.js';
import { createEnvironment } from './systems/environment.js';
import { createHUD } from './ui/hud.js';
import { createControls } from './ui/controls.js';
import { showMenu, hideMenu } from './ui/menu.js';

// =============================================================================
// CONTRACT ADAPTERS — One-line fixes if teammate signatures differ
// =============================================================================

// scene: createScene(canvas) -> { scene, camera, renderer, resize(w,h), render() }
const adaptScene = (raw) => raw; // CONTRACT: expected exactly as specified

// world: createWorld(scene) -> { update(dt), colliders, interactables, dispose() }
const adaptWorld = (raw) => raw; // CONTRACT: expected exactly as specified

// player: createPlayer(camera, world) -> { update(dt, input), position, health, isDead, reset() }
const adaptPlayer = (raw) => raw; // CONTRACT: expected exactly as specified

// interaction: createInteraction({ camera, world, player }) -> { update(dt), tryInteract(), useBucket() }
const adaptInteraction = (raw) => raw; // CONTRACT: expected exactly as specified

// fire: createFireSystem(scene, world) -> { update(dt), activeFires, extinguish(fire), reset() }
const adaptFire = (raw) => raw; // CONTRACT: expected exactly as specified

// environment: createEnvironment(scene) -> { update(dt), temperature, reset() }
const adaptEnvironment = (raw) => raw; // CONTRACT: expected exactly as specified

// hud: createHUD(state) -> { update(state), show(), hide(), dispose() }
const adaptHUD = (raw) => raw; // CONTRACT: expected exactly as specified

// =============================================================================
// GAME STATE MACHINE
// =============================================================================

const STATE = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
};

let currentState = STATE.MENU;
let stateData = {}; // For passing data between states (e.g., game over stats)

function setState(newState, data = {}) {
  const prevState = currentState;
  currentState = newState;
  stateData = data;

  // State transition side effects
  switch (newState) {
    case STATE.MENU:
      controls.disable();
      hud.hide();
      showMenu('start').then(handleMenuAction);
      break;
    case STATE.PLAYING:
      hideMenu();
      hud.show();
      controls.enable();
      break;
    case STATE.PAUSED:
      controls.disable();
      showMenu('pause').then(handleMenuAction);
      break;
    case STATE.GAME_OVER:
      controls.disable();
      const { win, reason, stats } = data;
      showMenu('gameover', { stats: { ...stats, win }, reason }).then(handleMenuAction);
      break;
  }
}

async function handleMenuAction({ action, screen }) {
  switch (action) {
    case 'play':
      startGame();
      break;
    case 'resume':
      setState(STATE.PLAYING);
      break;
    case 'restart':
      restartGame();
      break;
    case 'menu':
      setState(STATE.MENU);
      break;
    case 'instructions':
      showMenu('instructions').then(handleMenuAction);
      break;
    case 'back':
      // Return to previous menu
      if (screen === 'instructions') {
        // Check if we came from pause or start
        if (prevStateBeforeInstructions === STATE.PAUSED) {
          setState(STATE.PAUSED);
        } else {
          setState(STATE.MENU);
        }
      }
      break;
    case 'quit':
      setState(STATE.MENU);
      break;
  }
}

let prevStateBeforeInstructions = STATE.MENU;

// =============================================================================
// MODULE INSTANCES
// =============================================================================

let canvas = null;
let scene = null;
let world = null;
let player = null;
let interaction = null;
let fireSystem = null;
let environment = null;
let hud = null;
let controls = null;

// Reusable objects to avoid per-frame allocation
const input = { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, interact: false, bucket: false };
const hudState = {
  health: 100,
  maxHealth: 100,
  temperature: 20,
  firesExtinguished: 0,
  timeSurvived: 0,
  hasBucket: false,
};

// Game loop timing
let lastTime = 0;
let animFrameId = null;
const MAX_DT = 0.05; // 50ms clamp

// =============================================================================
// INITIALIZATION
// =============================================================================

async function init() {
  canvas = document.getElementById('game');
  if (!canvas) throw new Error('Canvas #game not found');

  // Scene (Three.js setup)
  const rawScene = createScene(canvas);
  scene = adaptScene(rawScene);

  // World (terrain, colliders, interactables)
  const rawWorld = createWorld(scene.scene);
  world = adaptWorld(rawWorld);

  // Player (controller, health, camera)
  const rawPlayer = createPlayer(scene.camera, world);
  player = adaptPlayer(rawPlayer);

  // Interaction system
  const rawInteraction = createInteraction({ camera: scene.camera, world, player });
  interaction = adaptInteraction(rawInteraction);

  // Fire system
  const rawFire = createFireSystem(scene.scene, world);
  fireSystem = adaptFire(rawFire);

  // Environment system
  const rawEnvironment = createEnvironment(scene.scene);
  environment = adaptEnvironment(rawEnvironment);

  // HUD
  const rawHUD = createHUD(hudState);
  hud = adaptHUD(rawHUD);

  // Controls
  controls = createControls({
    domElement: canvas,
    onInteract: () => interaction.tryInteract(),
    onPause: () => {
      if (currentState === STATE.PLAYING) setState(STATE.PAUSED);
    },
    onUseBucket: () => interaction.useBucket(),
  });

  // Handle window resize
  let resizeTimeout = null;
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  // Pause on visibility change / blur
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);

  // Start at menu
  setState(STATE.MENU);

  // Begin game loop
  lastTime = performance.now();
  animFrameId = requestAnimationFrame(gameLoop);
}

function onResize() {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
    scene.resize(w, h);
    hudState.hasBucket = player?.hasBucket ?? false;
  }, 100);
}

function onVisibilityChange() {
  if (document.hidden && currentState === STATE.PLAYING) {
    setState(STATE.PAUSED);
  }
}

function onBlur() {
  if (currentState === STATE.PLAYING) {
    setState(STATE.PAUSED);
  }
}

// =============================================================================
// GAME LOOP
// =============================================================================

function gameLoop(time) {
  const dt = Math.min((time - lastTime) / 1000, MAX_DT);
  lastTime = time;

  // Update only in PLAYING state
  if (currentState === STATE.PLAYING) {
    update(dt);
  }

  // Render every frame (even in menus for background)
  render();

  animFrameId = requestAnimationFrame(gameLoop);
}

function update(dt) {
  // Get input (consumes look deltas)
  const ctrlInput = controls.getInput();
  input.moveX = ctrlInput.moveX;
  input.moveY = ctrlInput.moveY;
  input.lookDX = ctrlInput.lookDX;
  input.lookDY = ctrlInput.lookDY;

  // Update systems in order
  player.update(dt, input);
  interaction.update(dt);
  fireSystem.update(dt);
  environment.update(dt);
  world.update(dt);

  // Check for game over conditions
  checkGameOver();

  // Update HUD state
  updateHUDState();
}

function render() {
  scene.render();
}

function updateHUDState() {
  hudState.health = player.health;
  hudState.maxHealth = player.maxHealth ?? 100;
  hudState.temperature = environment.temperature ?? 20;
  hudState.firesExtinguished = fireSystem.firesExtinguished ?? 0;
  hudState.timeSurvived += 1/60; // Approximate, could use actual dt
  hudState.hasBucket = player.hasBucket ?? false;
  hud.update(hudState);
  
  // Update mobile bucket button visibility
  controls.setBucketVisible(hudState.hasBucket);
}

function checkGameOver() {
  const temp = environment.temperature ?? 20;
  const isDead = player.isDead || player.health <= 0;
  const extremeTemp = temp > 50 || temp < -20;

  if (isDead || extremeTemp) {
    const stats = {
      timeSurvived: hudState.timeSurvived,
      firesExtinguished: hudState.firesExtinguished,
    };
    setState(STATE.GAME_OVER, {
      win: false,
      reason: isDead ? 'You perished...' : 'Extreme temperatures claimed the world.',
      stats,
    });
  }
  // Win condition could be added here (e.g., temperature stabilized)
}

// =============================================================================
// GAME FLOW
// =============================================================================

function startGame() {
  // Reset all systems
  resetAllSystems();
  setState(STATE.PLAYING);
}

function restartGame() {
  resetAllSystems();
  setState(STATE.PLAYING);
}

function resetAllSystems() {
  // Stop current loop briefly
  cancelAnimationFrame(animFrameId);
  
  // Dispose and recreate systems that support it
  world.dispose?.();
  player.reset?.();
  fireSystem.reset?.();
  environment.reset?.();
  interaction.update?.(0); // Clear any pending state
  
  // Recreate world (fresh terrain, colliders)
  const rawWorld = createWorld(scene.scene);
  world = adaptWorld(rawWorld);
  
  // Recreate player with new world
  const rawPlayer = createPlayer(scene.camera, world);
  player = adaptPlayer(rawPlayer);
  
  // Recreate interaction with new player/world
  const rawInteraction = createInteraction({ camera: scene.camera, world, player });
  interaction = adaptInteraction(rawInteraction);
  
  // Recreate fire system
  const rawFire = createFireSystem(scene.scene, world);
  fireSystem = adaptFire(rawFire);
  
  // Reset HUD state
  hudState.health = player.maxHealth ?? 100;
  hudState.temperature = 20;
  hudState.firesExtinguished = 0;
  hudState.timeSurvived = 0;
  hudState.hasBucket = false;
  hud.update(hudState);
  
  // Restart loop
  lastTime = performance.now();
  animFrameId = requestAnimationFrame(gameLoop);
}

// =============================================================================
// CLEANUP (for page unload, not used in normal flow)
// =============================================================================

function dispose() {
  cancelAnimationFrame(animFrameId);
  window.removeEventListener('resize', onResize);
  window.removeEventListener('orientationchange', onResize);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('blur', onBlur);
  controls.dispose();
  hud.dispose();
  world.dispose?.();
  fireSystem.dispose?.();
  environment.dispose?.();
  interaction.dispose?.();
  player.dispose?.();
  scene.renderer.dispose?.();
}

// Handle page unload
window.addEventListener('beforeunload', dispose);

// =============================================================================
// START
// =============================================================================

init().catch(err => {
  console.error('Failed to initialize ECO SURVIVOR:', err);
  document.getElementById('ui-root').innerHTML = `
    <div style="padding: 20px; text-align: center; color: var(--danger);">
      <h2>Failed to Load</h2>
      <p>${err.message}</p>
      <p style="font-size: 12px; color: var(--muted); margin-top: 16px;">
        Check console for details. Ensure all teammate modules are implemented.
      </p>
    </div>
  `;
});