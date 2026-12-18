export interface RandomResult {
  readonly state: number;
  readonly value: number;
}

/** xorshift32: deterministic, tiny, and serializable in a game save. */
export function nextRandom(state: number): RandomResult {
  if (!Number.isInteger(state) || state < 0 || state > 0xffff_ffff) {
    throw new RangeError("Random state must be an unsigned 32-bit integer");
  }
  let next = state >>> 0;
  if (next === 0) next = 0x6d2b79f5;
  next ^= next << 13;
  next ^= next >>> 17;
  next ^= next << 5;
  const normalized = next >>> 0;
  return { state: normalized, value: normalized / 0x1_0000_0000 };
}

export function randomInteger(state: number, min: number, max: number): RandomResult {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min || !Number.isSafeInteger(max - min + 1)) {
    throw new RangeError("Random integer bounds must be safe integers with max >= min and a safe range");
  }
  const result = nextRandom(state);
  return { state: result.state, value: min + Math.floor(result.value * (max - min + 1)) };
}
