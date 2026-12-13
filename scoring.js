/**
 * ECO SURVIVOR - scoring.js
 * ---------------------------------------------------------------
 * Points, game-end detection and the final environmental report.
 *
 * Typical integration from another module:
 *
 *   import { performAction, endGame } from '../systems/scoring.js';
 *   performAction('plantTree');                       // updates indicators + score
 *   performAction('collectWaste', { count: 3 });
 *   performAction('burnForest', { intensity: 1, dt }); // call each frame while burning
 *   endGame('completed');                              // e.g. when a timer runs out
 *
 * The run also ends automatically if forest, air, water or biodiversity
 * reaches 0.
 */

import {
  INDICATOR_KEYS,
  LABELS,
  getEnvironment,
  emitEnvironmentEvent,
  markGameOver,
  cutTree,
  plantTree,
  burnForest,
  collectWaste,
  useFossilFuel,
  useRenewableEnergy,
} from './environment.js';

/** Points per action (burnForest is per second at intensity 1). */
export const ACTION_POINTS = Object.freeze({
  plantTree: 10,
  cutTree: -5,
  collectWaste: 8,
  burnForest: -0.5,
  useFossilFuel: -5,
  useRenewableEnergy: 15,
});

let lastReport = null;

/* -------------------------------- score -------------------------------- */

/** Add (or subtract) points on the shared environment. Score never drops below 0. */
export function addScore(points) {
  const env = getEnvironment();
  if (env.gameOver || !Number.isFinite(points) || points === 0) return env.score;
  env.score = Math.max(0, env.score + points);
  emitEnvironmentEvent({ type: 'score', severity: 'info', points, silent: true });
  return env.score;
}

export function getScore() {
  return getEnvironment().score;
}

/* ------------------------------- actions ------------------------------- */

/**
 * Apply a player action: updates indicators, awards points, checks game end.
 * type: 'plantTree' | 'cutTree' | 'collectWaste' | 'burnForest'
 *       | 'useFossilFuel' | 'useRenewableEnergy'
 * opts: { count | amount, intensity, dt }
 * Returns { applied, points } or null (unknown action / game already over).
 */
export function performAction(type, opts = {}) {
  const env = getEnvironment();
  if (env.gameOver) return null;

  const n = opts.count ?? opts.amount ?? 1;
  let applied;
  let points;

  switch (type) {
    case 'plantTree':
      applied = plantTree(n);
      points = ACTION_POINTS.plantTree * n;
      break;
    case 'cutTree':
      applied = cutTree(n);
      points = ACTION_POINTS.cutTree * n;
      break;
    case 'collectWaste':
      applied = collectWaste(n);
      points = ACTION_POINTS.collectWaste * n;
      break;
    case 'burnForest': {
      const intensity = opts.intensity ?? 1;
      const dt = opts.dt ?? 1;
      applied = burnForest(intensity, dt);
      points = ACTION_POINTS.burnForest * intensity * dt;
      break;
    }
    case 'useFossilFuel':
      applied = useFossilFuel(n);
      points = ACTION_POINTS.useFossilFuel * n;
      break;
    case 'useRenewableEnergy':
      applied = useRenewableEnergy(n);
      points = ACTION_POINTS.useRenewableEnergy * n;
      break;
    default:
      console.warn(`[scoring] unknown action "${type}"`);
      return null;
  }

  addScore(points);
  checkGameEnd();
  return { applied, points };
}

/* ------------------------------- game end ------------------------------ */

/** Ends the run if any ecosystem indicator has collapsed to 0. */
export function checkGameEnd() {
  const env = getEnvironment();
  if (env.gameOver) return true;
  if (INDICATOR_KEYS.some((key) => env[key] <= 0)) {
    endGame('collapse');
    return true;
  }
  return false;
}

/** 0-100 ecosystem index: average of the four indicators minus an emissions penalty. */
export function calculateEcosystemIndex(env = getEnvironment()) {
  const avg = INDICATOR_KEYS.reduce((sum, k) => sum + env[k], 0) / INDICATOR_KEYS.length;
  const penalty = Math.min(env.emissions, 200) * 0.1; // up to 20 points
  return Math.max(0, Math.min(100, avg - penalty));
}

const TIPS = {
  forestHealth: 'Plant more trees and keep fire away from the forest.',
  airQuality: 'Cut fire and fossil-fuel use, and switch to renewable energy.',
  waterQuality: 'Collect more waste before it reaches the water.',
  biodiversity: 'Protect habitats: plant trees and avoid cutting them.',
};

function gradeFor(index) {
  if (index >= 90) return 'A';
  if (index >= 75) return 'B';
  if (index >= 60) return 'C';
  if (index >= 40) return 'D';
  return 'F';
}

/** Build the final environmental report from the current state. */
export function generateReport(reason = 'completed') {
  const env = getEnvironment();
  const index = calculateEcosystemIndex(env);
  const collapsed = reason === 'collapse';
  const protectedEco = !collapsed && index >= 60;

  const actionScore = Math.round(env.score);
  const ecosystemBonus = collapsed ? 0 : Math.round(index * 5);
  const emissionsPenalty = Math.round(Math.min(env.emissions, 300));
  const finalScore = Math.max(0, actionScore + ecosystemBonus - emissionsPenalty);

  const weakest = INDICATOR_KEYS.reduce((a, b) => (env[a] <= env[b] ? a : b));
  const s = env.stats;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  const highlights = [];
  if (s.treesPlanted) highlights.push(`Planted ${plural(s.treesPlanted, 'tree')}`);
  if (s.treesCut) highlights.push(`Cut down ${plural(s.treesCut, 'tree')}`);
  if (s.wasteCollected) highlights.push(`Collected ${s.wasteCollected} waste items`);
  if (s.fireSeconds >= 1) highlights.push(`Fire burned for ${Math.round(s.fireSeconds)} seconds`);
  if (s.fossilChoices) highlights.push(`Made ${plural(s.fossilChoices, 'fossil-fuel choice')}`);
  if (s.renewableChoices) highlights.push(`Made ${plural(s.renewableChoices, 'renewable-energy choice')}`);

  let summary;
  if (collapsed) {
    summary = `${LABELS[weakest]} collapsed completely, and the ecosystem could not recover.`;
  } else if (protectedEco) {
    summary = 'The forest, air, water and wildlife are in good shape because of your choices.';
  } else {
    summary = 'Your actions left the ecosystem weaker than you found it.';
  }

  lastReport = {
    reason,
    protected: protectedEco,
    verdict: protectedEco ? 'protected' : 'damaged',
    headline: protectedEco ? 'You protected the ecosystem' : 'You damaged the ecosystem',
    summary,
    grade: gradeFor(collapsed ? 0 : index),
    ecosystemIndex: Math.round(index),
    finalScore,
    breakdown: { actionScore, ecosystemBonus, emissionsPenalty },
    stats: {
      forestHealth: env.forestHealth,
      airQuality: env.airQuality,
      waterQuality: env.waterQuality,
      biodiversity: env.biodiversity,
      emissions: env.emissions,
      emissionRate: env.emissionRate,
    },
    highlights,
    advice: protectedEco ? null : TIPS[weakest],
  };
  return lastReport;
}

/**
 * End the run. reason: 'completed' (default, e.g. timer ended) | 'collapse' | any string.
 * Emits a 'gameover' event carrying the report; the HUD shows it with a restart button.
 */
export function endGame(reason = 'completed') {
  const env = getEnvironment();
  if (env.gameOver) return lastReport;
  const report = generateReport(reason);
  markGameOver();
  emitEnvironmentEvent({ type: 'gameover', severity: 'info', report });
  return report;
}

export function getLastReport() {
  return lastReport;
}
