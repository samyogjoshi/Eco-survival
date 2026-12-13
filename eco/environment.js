/**
 * ECO SURVIVOR - Environment Simulation System
 * Maintains the single shared environmental state and applies player/world action rules.
 */

const INITIAL_ENVIRONMENT = Object.freeze({
  forestHealth: 100,
  waterQuality: 100,
  airQuality: 100,
  emissions: 0,
  biodiversity: 100,
  score: 0,
});

const MIN_EMISSION_RATE = 0.15;
const MAX_EMISSION_RATE = 2.5;

/**
 * Single shared environment instance used across all game modules.
 */
const sharedEnvironment = {
  forestHealth: INITIAL_ENVIRONMENT.forestHealth,
  waterQuality: INITIAL_ENVIRONMENT.waterQuality,
  airQuality: INITIAL_ENVIRONMENT.airQuality,
  emissions: INITIAL_ENVIRONMENT.emissions,
  biodiversity: INITIAL_ENVIRONMENT.biodiversity,
  score: INITIAL_ENVIRONMENT.score,
};

/**
 * Internal simulation metadata kept separate so sharedEnvironment preserves its exact schema.
 */
const simulationState = {
  emissionRate: 1.0,
  stats: {
    treesCut: 0,
    treesPlanted: 0,
    wasteCollected: 0,
    fossilFuelChoices: 0,
    renewableChoices: 0,
    fireEvents: 0,
  },
  listeners: new Set(),
};

function clampMetric(value, min = 0, max = 100) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value * 100) / 100));
}

function clampNonNegative(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 100) / 100);
}

function positiveAmount(amount, fallback = 1) {
  return Number.isFinite(amount) && amount > 0 ? amount : fallback;
}

function captureSnapshot() {
  return {
    forestHealth: sharedEnvironment.forestHealth,
    waterQuality: sharedEnvironment.waterQuality,
    airQuality: sharedEnvironment.airQuality,
    emissions: sharedEnvironment.emissions,
    biodiversity: sharedEnvironment.biodiversity,
    score: sharedEnvironment.score,
    emissionRate: simulationState.emissionRate,
  };
}

function computeChanges(before, after) {
  const changes = {};
  for (const key of Object.keys(before)) {
    const diff = Math.round((after[key] - before[key]) * 100) / 100;
    if (diff !== 0) {
      changes[key] = diff;
    }
  }
  return changes;
}

function notifyListeners(payload) {
  for (const listener of simulationState.listeners) {
    try {
      listener(payload);
    } catch (error) {
      console.error('[EcoSurvivor] Environment listener error:', error);
    }
  }
}

function commitMutation(action, message, severity, mutator) {
  const before = captureSnapshot();
  mutator();
  const after = captureSnapshot();
  const changes = computeChanges(before, after);

  const result = {
    action,
    environment: sharedEnvironment,
    changes,
    emissionRate: simulationState.emissionRate,
    message,
    severity,
  };

  notifyListeners(result);
  return result;
}

/**
 * Returns the single shared environment object.
 * Pass { reset: true } only when intentionally resetting the game state.
 * @param {{ reset?: boolean }} [options]
 * @returns {typeof sharedEnvironment}
 */
export function createEnvironment(options = {}) {
  if (options && options.reset === true) {
    return resetEnvironment();
  }
  return sharedEnvironment;
}

/**
 * Convenience alias returning the single shared environment object.
 * @returns {typeof sharedEnvironment}
 */
export function getEnvironment() {
  return sharedEnvironment;
}

/**
 * Resets the shared environment object and simulation metadata to starting defaults.
 * @returns {typeof sharedEnvironment}
 */
export function resetEnvironment() {
  const before = captureSnapshot();

  sharedEnvironment.forestHealth = INITIAL_ENVIRONMENT.forestHealth;
  sharedEnvironment.waterQuality = INITIAL_ENVIRONMENT.waterQuality;
  sharedEnvironment.airQuality = INITIAL_ENVIRONMENT.airQuality;
  sharedEnvironment.emissions = INITIAL_ENVIRONMENT.emissions;
  sharedEnvironment.biodiversity = INITIAL_ENVIRONMENT.biodiversity;
  sharedEnvironment.score = INITIAL_ENVIRONMENT.score;

  simulationState.emissionRate = 1.0;
  simulationState.stats = {
    treesCut: 0,
    treesPlanted: 0,
    wasteCollected: 0,
    fossilFuelChoices: 0,
    renewableChoices: 0,
    fireEvents: 0,
  };

  const after = captureSnapshot();
  notifyListeners({
    action: 'reset',
    environment: sharedEnvironment,
    changes: computeChanges(before, after),
    emissionRate: simulationState.emissionRate,
    message: 'Ecosystem simulation reset.',
    severity: 'info',
  });

  return sharedEnvironment;
}

/**
 * Returns the current multiplier applied to additional emissions.
 * Reduced by renewable-energy choices.
 * @returns {number}
 */
export function getEmissionRate() {
  return simulationState.emissionRate;
}

/**
 * Returns a copy of cumulative action statistics and current emission rate.
 */
export function getEnvironmentStats() {
  return {
    ...simulationState.stats,
    emissionRate: simulationState.emissionRate,
  };
}

/**
 * Subscribes a callback to environment mutations. Returns an unsubscribe function.
 * @param {(event: object) => void} listener
 * @returns {() => void}
 */
export function subscribeEnvironment(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }
  simulationState.listeners.add(listener);
  return () => simulationState.listeners.delete(listener);
}

/**
 * Rule: Cutting a tree reduces forest health and biodiversity.
 * @param {number} [amount=1]
 */
export function cutTree(amount = 1) {
  const count = positiveAmount(amount);
  return commitMutation(
    'cutTree',
    `Tree cut: Forest Health and Biodiversity decreased.`,
    'warning',
    () => {
      sharedEnvironment.forestHealth = clampMetric(sharedEnvironment.forestHealth - 6 * count);
      sharedEnvironment.biodiversity = clampMetric(sharedEnvironment.biodiversity - 5 * count);
      simulationState.stats.treesCut += count;
    }
  );
}

/**
 * Rule: Planting a tree improves forest health and biodiversity.
 * @param {number} [amount=1]
 */
export function plantTree(amount = 1) {
  const count = positiveAmount(amount);
  return commitMutation(
    'plantTree',
    `Tree planted: Forest Health and Biodiversity improved.`,
    'healthy',
    () => {
      sharedEnvironment.forestHealth = clampMetric(sharedEnvironment.forestHealth + 5 * count);
      sharedEnvironment.biodiversity = clampMetric(sharedEnvironment.biodiversity + 4 * count);
      simulationState.stats.treesPlanted += count;
    }
  );
}

/**
 * Rule: Fire reduces forest health and air quality, and increases cumulative emissions.
 * Additional emissions scale with the current emissionRate.
 * @param {number} [intensity=1]
 * @param {number} [deltaSeconds=1]
 */
export function applyFire(intensity = 1, deltaSeconds = 1) {
  const scale = positiveAmount(intensity) * positiveAmount(deltaSeconds);
  return commitMutation(
    'fire',
    `Wildfire impact: Forest Health and Air Quality dropping, emissions rising.`,
    'critical',
    () => {
      sharedEnvironment.forestHealth = clampMetric(sharedEnvironment.forestHealth - 4 * scale);
      sharedEnvironment.airQuality = clampMetric(sharedEnvironment.airQuality - 5 * scale);
      sharedEnvironment.emissions = clampNonNegative(
        sharedEnvironment.emissions + 6 * scale * simulationState.emissionRate
      );
      simulationState.stats.fireEvents += 1;
    }
  );
}

/**
 * Rule: Collecting waste improves water quality.
 * @param {number} [amount=1]
 */
export function collectWaste(amount = 1) {
  const count = positiveAmount(amount);
  return commitMutation(
    'collectWaste',
    `Waste collected: Water Quality improved.`,
    'healthy',
    () => {
      sharedEnvironment.waterQuality = clampMetric(sharedEnvironment.waterQuality + 6 * count);
      simulationState.stats.wasteCollected += count;
    }
  );
}

/**
 * Rule: Fossil-fuel choices increase emissions (and raise emission growth pressure).
 * @param {number} [amount=1]
 */
export function chooseFossilFuel(amount = 1) {
  const count = positiveAmount(amount);
  return commitMutation(
    'fossilFuel',
    `Fossil fuel used: Cumulative emissions increased.`,
    'warning',
    () => {
      const addedEmissions = 12 * count * simulationState.emissionRate;
      sharedEnvironment.emissions = clampNonNegative(sharedEnvironment.emissions + addedEmissions);
      simulationState.emissionRate = clampMetric(
        simulationState.emissionRate + 0.1 * count,
        MIN_EMISSION_RATE,
        MAX_EMISSION_RATE
      );
      simulationState.stats.fossilFuelChoices += count;
    }
  );
}

/**
 * Rule: Renewable-energy choices reduce the rate of additional emissions.
 * @param {number} [amount=1]
 */
export function chooseRenewableEnergy(amount = 1) {
  const count = positiveAmount(amount);
  return commitMutation(
    'renewableEnergy',
    `Renewable energy adopted: Additional emission rate reduced.`,
    'healthy',
    () => {
      const factor = Math.pow(0.75, count);
      simulationState.emissionRate = clampMetric(
        simulationState.emissionRate * factor,
        MIN_EMISSION_RATE,
        MAX_EMISSION_RATE
      );
      simulationState.stats.renewableChoices += count;
    }
  );
}

/**
 * Optional per-frame simulation tick for ongoing fire or baseline emission effects.
 * @param {number} deltaSeconds
 * @param {number} [activeFires=0]
 * @param {number} [baselineEmissionsPerSec=0]
 */
export function tickEnvironment(deltaSeconds, activeFires = 0, baselineEmissionsPerSec = 0) {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return {
      action: 'tick',
      environment: sharedEnvironment,
      changes: {},
      emissionRate: simulationState.emissionRate,
      message: '',
      severity: 'info',
    };
  }

  const fireCount = Number.isFinite(activeFires) && activeFires > 0 ? activeFires : 0;
  const baseRate = Number.isFinite(baselineEmissionsPerSec) && baselineEmissionsPerSec > 0 ? baselineEmissionsPerSec : 0;

  if (fireCount === 0 && baseRate === 0) {
    return {
      action: 'tick',
      environment: sharedEnvironment,
      changes: {},
      emissionRate: simulationState.emissionRate,
      message: '',
      severity: 'info',
    };
  }

  return commitMutation(
    'tick',
    fireCount > 0 ? 'Active fire is degrading the ecosystem.' : 'Ambient emissions updated.',
    fireCount > 0 ? 'critical' : 'info',
    () => {
      if (fireCount > 0) {
        const fireScale = fireCount * deltaSeconds;
        sharedEnvironment.forestHealth = clampMetric(sharedEnvironment.forestHealth - 1.5 * fireScale);
        sharedEnvironment.airQuality = clampMetric(sharedEnvironment.airQuality - 2.0 * fireScale);
        sharedEnvironment.emissions = clampNonNegative(
          sharedEnvironment.emissions + 2.5 * fireScale * simulationState.emissionRate
        );
      }

      if (baseRate > 0) {
        sharedEnvironment.emissions = clampNonNegative(
          sharedEnvironment.emissions + baseRate * deltaSeconds * simulationState.emissionRate
        );
      }
    }
  );
}

/**
 * Generic dispatcher for external interaction scripts.
 * @param {'cutTree'|'plantTree'|'fire'|'collectWaste'|'fossilFuel'|'renewableEnergy'} actionType
 * @param {number} [amount=1]
 */
export function applyEnvironmentAction(actionType, amount = 1) {
  switch (actionType) {
    case 'cutTree':
      return cutTree(amount);
    case 'plantTree':
      return plantTree(amount);
    case 'fire':
      return applyFire(amount, 1);
    case 'collectWaste':
      return collectWaste(amount);
    case 'fossilFuel':
      return chooseFossilFuel(amount);
    case 'renewableEnergy':
      return chooseRenewableEnergy(amount);
    default:
      throw new Error(`[EcoSurvivor] Unknown environment action: "${actionType}"`);
  }
}