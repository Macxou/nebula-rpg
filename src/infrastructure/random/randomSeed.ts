/**
 * Creates a per-save seed using the platform's cryptographically secure RNG.
 * The seed is persisted as part of WorldState; gameplay randomness remains deterministic.
 */
export function createRandomSeed(): number {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  const seed = values[0];
  if (seed === undefined) {
    throw new Error("Unable to generate a world random seed");
  }
  return seed;
}
