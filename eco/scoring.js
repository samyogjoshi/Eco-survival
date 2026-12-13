/**
 * ECO SURVIVOR - Scoring & Ecosystem Evaluation System
 * Updates the shared environment score and evaluates final ecosystem outcomes.
 */

import { createEnvironment, subscribeEnvironment } from './environment.js';

export const ACTION_POINTS = Object.freeze({
  plantTree: 50,
  collectWaste: 40,
  renewableEnergy: 75,
  cutTree: -30,
  fossilFuel: -45,
  fire: -15,
});

let boundUnsubscribe = null;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Adds (or subtracts) points on the single shared environment object.
 * Score is kept non-negative and rounded to whole points.
 * @param {number} points
 * @returns {number} Updated score
 */
export function addScore(points) {
  const environment = createEnvironment();
  if (!Number.isFinite(points)) {
    return environment.score;
  }

  environment.score = Math.max(0, Math.round(environment.score + points));
  return environment.score;
}

/**
 * Returns the current score from the shared environment object.
 * @returns {number}
 */
export function getScore() {
  return createEnvironment().score;
}

/**
 * Resets score on the shared environment object to 0.
 * @returns {number}
 */
export function resetScore() {
  const environment = createEnvironment();
  environment.score = 0;
  return environment.score;
}

/**
 * Applies predefined points for a named player/world action.
 * @param {'plantTree'|'collectWaste'|'renewableEnergy'|'cutTree'|'fossilFuel'|'fire'} actionType
 * @param {number} [multiplier=1]
 * @returns {{ pointsDelta: number, score: number }}
 */
export function scoreAction(actionType, multiplier = 1) {
  const basePoints = ACTION_POINTS[actionType];
  if (!Number.isFinite(basePoints)) {
    return { pointsDelta: 0, score: getScore() };
  }

  const factor = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  const pointsDelta = Math.round(basePoints * factor);
  const score = addScore(pointsDelta);
  return { pointsDelta, score };
}

/**
 * Optionally binds automatic scoring to environment action mutations.
 * Safe to call multiple times (idempotent). Returns an unsubscribe function.
 * @returns {() => void}
 */
export function bindScoringToEnvironment() {
  if (boundUnsubscribe) {
    return boundUnsubscribe;
  }

  boundUnsubscribe = subscribeEnvironment((event) => {
    if (!event || !event.action || event.action === 'reset' || event.action === 'tick') {
      return;
    }
    scoreAction(event.action, 1);
  });

  return () => {
    if (boundUnsubscribe) {
      boundUnsubscribe();
      boundUnsubscribe = null;
    }
  };
}

/**
 * Computes an overall Ecosystem Health Index (0-100) combining vital metrics and emissions penalty.
 * @param {ReturnType<typeof createEnvironment>} [environment]
 * @returns {number}
 */
export function calculateEcosystemHealth(environment = createEnvironment()) {
  const forest = Number.isFinite(environment.forestHealth) ? environment.forestHealth : 0;
  const water = Number.isFinite(environment.waterQuality) ? environment.waterQuality : 0;
  const air = Number.isFinite(environment.airQuality) ? environment.airQuality : 0;
  const bio = Number.isFinite(environment.biodiversity) ? environment.biodiversity : 0;
  const emissions = Number.isFinite(environment.emissions) ? environment.emissions : 0;

  const averageVitals = (forest + water + air + bio) / 4;
  const emissionsPenalty = Math.min(45, emissions * 0.35);
  return Math.round(clamp(averageVitals - emissionsPenalty, 0, 100));
}

/**
 * Evaluates whether the player protected or damaged the ecosystem for the Game End Report.
 * @param {ReturnType<typeof createEnvironment>} [environment]
 */
export function evaluateEcosystem(environment = createEnvironment()) {
  const env = environment || createEnvironment();
  const healthIndex = calculateEcosystemHealth(env);

  const minVital = Math.min(
    env.forestHealth,
    env.waterQuality,
    env.airQuality,
    env.biodiversity
  );

  const isProtected =
    healthIndex >= 60 &&
    minVital >= 30 &&
    env.emissions <= 70;

  let grade = 'F';
  if (isProtected) {
    if (healthIndex >= 90 && env.emissions <= 20) grade = 'S';
    else if (healthIndex >= 80) grade = 'A';
    else if (healthIndex >= 70) grade = 'B';
    else grade = 'C';
  } else if (healthIndex >= 40) {
    grade = 'D';
  }

  let summary;
  if (isProtected) {
    summary =
      env.emissions <= 25
        ? 'Outstanding stewardship! You preserved biodiversity, clean air and water, and kept emissions low.'
        : 'You successfully protected the ecosystem and kept vital natural systems resilient.';
  } else if (env.emissions > 70) {
    summary = 'Excessive cumulative emissions destabilized the environment and pushed the ecosystem into decline.';
  } else if (minVital < 30) {
    summary = 'Critical depletion of a core natural resource caused severe ecological damage.';
  } else {
    summary = 'The ecosystem suffered lasting damage across multiple environmental indicators.';
  }

  return {
    protected: isProtected,
    status: isProtected ? 'Ecosystem Protected' : 'Ecosystem Damaged',
    grade,
    healthIndex,
    summary,
    score: Math.max(0, Math.round(env.score || 0)),
    metrics: {
      forestHealth: env.forestHealth,
      airQuality: env.airQuality,
      waterQuality: env.waterQuality,
      biodiversity: env.biodiversity,
      emissions: env.emissions,
    },
  };
}