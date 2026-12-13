/**
 * ECO SURVIVOR - environment.js
 * ---------------------------------------------------------------
 * Owns the ONE shared environment object and every rule that changes
 * its indicators. No DOM, no Three.js, no imports: safe to use anywhere.
 *
 *   import { createEnvironment, getEnvironment } from './environment.js';
 *   const env = createEnvironment();   // call once at game start
 *
 * The object is mutated in place and never replaced, so any module that
 * holds a reference to it always sees live values (including after restart).
 *
 * Other modules report player actions with the functions below
 * (cutTree, plantTree, burnForest, collectWaste, useFossilFuel,
 * useRenewableEnergy) - or, to also award points, with performAction()
 * from scoring.js.
 */

/* ------------------------------ constants ------------------------------ */

export const INDICATOR_KEYS = Object.freeze([
  'forestHealth',
  'airQuality',
  'waterQuality',
  'biodiversity',
]);

export const LABELS = Object.freeze({
  forestHealth: 'Forest health',
  airQuality: 'Air quality',
  waterQuality: 'Water quality',
  biodiversity: 'Biodiversity',
  emissions: 'Emissions',
  score: 'Score',
});

/** Status thresholds. 0-100 indicators: >=60 good, >=30 warning, else critical. */
export const THRESHOLDS = Object.freeze({
  good: 60,
  warning: 30,
  emissionsWarning: 50,
  emissionsCritical: 120,
});

/** Tunable balance values for every rule, in one place. */
export const RULES = Object.freeze({
  cutTree: { forestHealth: -2, biodiversity: -1.5 },
  plantTree: { forestHealth: 1.5, biodiversity: 1 },
  /** per second at intensity 1 */
  fire: { forestHealth: -1.2, airQuality: -1.5, emissions: 2 },
  collectWaste: { waterQuality: 2, biodiversity: 0.2 },
  fossilFuel: { emissions: 5, airQuality: -1 },
  /** each renewable choice multiplies the emission rate by this (min below) */
  renewableFactor: 0.85,
  minEmissionRate: 0.2,
  /** passive air-quality loss per emission unit per second */
  emissionAirDrag: 0.0004,
});

/* -------------------------------- state -------------------------------- */

let environment = null;
const listeners = new Set();

function freshState() {
  return {
    forestHealth: 100,
    waterQuality: 100,
    airQuality: 100,
    emissions: 0,
    biodiversity: 100,
    score: 0,

    // Supporting fields (also part of the shared object)
    emissionRate: 1, // multiplier on all additional emissions; renewables lower it
    gameOver: false,
    stats: {
      treesPlanted: 0,
      treesCut: 0,
      wasteCollected: 0,
      fireSeconds: 0,
      fossilChoices: 0,
      renewableChoices: 0,
    },
  };
}

/**
 * Create (or reset in place) the single shared environment object.
 * Calling it again returns the SAME object, restored to starting values.
 */
export function createEnvironment() {
  const fresh = freshState();
  if (!environment) {
    environment = fresh;
  } else {
    for (const key of Object.keys(environment)) delete environment[key];
    Object.assign(environment, fresh);
  }
  return environment;
}

/** The shared environment (created on first use). */
export function getEnvironment() {
  return environment || createEnvironment();
}

/**
 * Restart: reset the environment, notify subscribers and dispatch a
 * window "ecosurvivor:restart" event so world/player/fire modules can
 * reset themselves without this file importing them.
 */
export function resetEnvironment() {
  const env = createEnvironment();
  emitEnvironmentEvent({ type: 'reset', severity: 'info', message: 'New run started' });
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ecosurvivor:restart', { detail: { environment: env } }));
  }
  return env;
}

/* ------------------------------- events -------------------------------- */

/**
 * Subscribe to environment events. Returns an unsubscribe function.
 * Event shape: { type, severity, message?, id?, silent?, changes?, ... }
 * Types: 'change' | 'threshold' | 'score' | 'gameover' | 'reset'
 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitEnvironmentEvent(event) {
  const env = getEnvironment();
  for (const listener of [...listeners]) {
    try {
      listener(event, env);
    } catch (err) {
      console.error('[environment] listener error', err);
    }
  }
}

/* ------------------------------- helpers ------------------------------- */

const clamp = (v, min = 0, max = 100) => Math.min(max, Math.max(min, v));

/** 'good' | 'warning' | 'critical' for any indicator key. */
export function getStatus(key, value) {
  if (key === 'emissions') {
    if (value >= THRESHOLDS.emissionsCritical) return 'critical';
    if (value >= THRESHOLDS.emissionsWarning) return 'warning';
    return 'good';
  }
  if (value >= THRESHOLDS.good) return 'good';
  if (value >= THRESHOLDS.warning) return 'warning';
  return 'critical';
}

const SEVERITY_RANK = { good: 0, warning: 1, critical: 2 };

/**
 * Apply deltas to the shared object, clamp, and emit events.
 * Returns the deltas that were actually applied (after clamping).
 */
function applyChanges(changes, event = {}) {
  const env = getEnvironment();
  const before = {};
  const applied = {};

  for (const [key, delta] of Object.entries(changes)) {
    const old = env[key];
    const next = key === 'emissions' ? Math.max(0, old + delta) : clamp(old + delta);
    before[key] = old;
    env[key] = next;
    applied[key] = next - old;
  }

  emitEnvironmentEvent({ type: 'change', severity: 'info', ...event, changes: applied });

  // Warn when an indicator crosses into a worse (or better) zone.
  for (const key of Object.keys(changes)) {
    const was = getStatus(key, before[key]);
    const now = getStatus(key, env[key]);
    if (was === now) continue;
    const worse = SEVERITY_RANK[now] > SEVERITY_RANK[was];
    const label = LABELS[key];
    let message;
    if (worse) {
      message = now === 'critical' ? `${label} is critical` : `${label} is in the warning zone`;
    } else {
      message = now === 'good' ? `${label} is healthy again` : `${label} is recovering`;
    }
    emitEnvironmentEvent({
      type: 'threshold',
      id: `threshold-${key}`,
      key,
      status: now,
      severity: worse ? now : 'good',
      message,
    });
  }
  return applied;
}

const scaleDeltas = (rule, factor) =>
  Object.fromEntries(Object.entries(rule).map(([k, v]) => [k, v * factor]));

/* ------------------------------- actions ------------------------------- */
// Every action returns the applied deltas, or null once the game is over.

/** Player cut down `count` trees. */
export function cutTree(count = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  env.stats.treesCut += count;
  return applyChanges(scaleDeltas(RULES.cutTree, count), {
    id: 'cutTree',
    action: 'cutTree',
    severity: 'warning',
    message: 'Tree cut down: forest health and biodiversity fall',
  });
}

/** Player planted `count` trees. */
export function plantTree(count = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  env.stats.treesPlanted += count;
  return applyChanges(scaleDeltas(RULES.plantTree, count), {
    id: 'plantTree',
    action: 'plantTree',
    severity: 'good',
    message: 'Tree planted: forest and wildlife recover',
  });
}

/**
 * Fire damage. Call every frame (or tick) while fire is burning:
 * burnForest(intensity, deltaSeconds). Emissions are scaled by emissionRate.
 */
export function burnForest(intensity = 1, dt = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  const k = intensity * dt;
  env.stats.fireSeconds += dt;
  return applyChanges(
    {
      forestHealth: RULES.fire.forestHealth * k,
      airQuality: RULES.fire.airQuality * k,
      emissions: RULES.fire.emissions * k * env.emissionRate,
    },
    {
      id: 'fire',
      action: 'burnForest',
      severity: 'critical',
      message: 'Fire spreading: air quality and forest health dropping',
    }
  );
}

/** Player collected `count` pieces of waste. */
export function collectWaste(count = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  env.stats.wasteCollected += count;
  return applyChanges(scaleDeltas(RULES.collectWaste, count), {
    id: 'waste',
    action: 'collectWaste',
    severity: 'good',
    message: 'Waste collected: water quality improves',
  });
}

/** Player chose a fossil-fuel option. Emissions are scaled by emissionRate. */
export function useFossilFuel(amount = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  env.stats.fossilChoices += amount;
  return applyChanges(
    {
      emissions: RULES.fossilFuel.emissions * amount * env.emissionRate,
      airQuality: RULES.fossilFuel.airQuality * amount,
    },
    {
      id: 'fossil',
      action: 'useFossilFuel',
      severity: 'warning',
      message: 'Fossil fuel used: emissions rising',
    }
  );
}

/** Player chose renewable energy: lowers the rate of ALL future emissions. */
export function useRenewableEnergy(amount = 1) {
  const env = getEnvironment();
  if (env.gameOver) return null;
  env.stats.renewableChoices += amount;
  env.emissionRate = Math.max(
    RULES.minEmissionRate,
    env.emissionRate * Math.pow(RULES.renewableFactor, amount)
  );
  emitEnvironmentEvent({
    type: 'change',
    id: 'renewable',
    action: 'useRenewableEnergy',
    severity: 'good',
    changes: {},
    message: `Renewable energy: new emissions now at ${Math.round(env.emissionRate * 100)}% of baseline`,
  });
  return {};
}

/**
 * Optional passive update, call once per frame with delta seconds.
 * Accumulated emissions slowly degrade air quality. Silent (no toast).
 */
export function tickEnvironment(dt = 0) {
  const env = getEnvironment();
  if (env.gameOver || dt <= 0 || env.emissions <= 0) return null;
  return applyChanges(
    { airQuality: -env.emissions * RULES.emissionAirDrag * dt },
    { id: 'tick', action: 'tick', silent: true }
  );
}

/** Used by scoring.js when the run ends. */
export function markGameOver() {
  getEnvironment().gameOver = true;
}
