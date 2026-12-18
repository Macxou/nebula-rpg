/**
 * Serializable state for deterministic random generation.
 *
 * The state is a uint32 so it can be persisted with game saves and replayed
 * identically by online and offline simulations.
 */
export type RandomState = number;

export interface RandomSample {
  value: number;
  nextState: RandomState;
}

const UINT32_MAX = 0xffff_ffff;
const STATE_INCREMENT = 0x6d2b79f5;

/** Normalizes an integer seed to the uint32 range used by the generator. */
export function createRandomState(seed: number): RandomState {
  if (!Number.isSafeInteger(seed)) {
    throw new RangeError("Random seed must be a safe integer");
  }

  return seed >>> 0;
}

/**
 * Produces one deterministic pseudo-random value in [0, 1).
 *
 * This pure state transition deliberately does not read wall-clock time or
 * Math.random(). Callers own and persist nextState.
 */
export function nextRandom(state: RandomState): RandomSample {
  if (!Number.isInteger(state) || state < 0 || state > UINT32_MAX) {
    throw new RangeError("Random state must be an unsigned 32-bit integer");
  }

  const nextState = (state + STATE_INCREMENT) >>> 0;
  let value = nextState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

  return {
    value: ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000,
    nextState
  };
}
