import { describe, expect, it } from "vitest";
import { createRandomState, nextRandom } from "./seededRandom";

describe("seeded random generator", () => {
  it("normalizes integer seeds to unsigned 32-bit state", () => {
    expect(createRandomState(-1)).toBe(0xffff_ffff);
    expect(createRandomState(0x1_0000_0000)).toBe(0);
  });

  it("rejects seeds that cannot be represented as safe integers", () => {
    expect(() => createRandomState(Number.NaN)).toThrow(RangeError);
    expect(() => createRandomState(1.5)).toThrow(RangeError);
    expect(() => createRandomState(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it("returns a value in the half-open interval [0, 1)", () => {
    const sample = nextRandom(createRandomState(123456));

    expect(sample.value).toBeGreaterThanOrEqual(0);
    expect(sample.value).toBeLessThan(1);
    expect(sample.nextState).toBe(123456 + 0x6d2b79f5);
  });

  it("replays the same sequence from the same seed", () => {
    const sequence = (seed: number, length: number): number[] => {
      let state = createRandomState(seed);
      const values: number[] = [];

      for (let index = 0; index < length; index += 1) {
        const sample = nextRandom(state);
        values.push(sample.value);
        state = sample.nextState;
      }

      return values;
    };

    expect(sequence(42, 100)).toEqual(sequence(42, 100));
    expect(sequence(42, 100)).not.toEqual(sequence(43, 100));
  });

  it("does not mutate or share state between callers", () => {
    const initialState = createRandomState(7);
    const first = nextRandom(initialState);
    const second = nextRandom(initialState);

    expect(first).toEqual(second);
    expect(initialState).toBe(7);
  });

  it("rejects invalid generator states", () => {
    expect(() => nextRandom(-1)).toThrow(RangeError);
    expect(() => nextRandom(0x1_0000_0000)).toThrow(RangeError);
    expect(() => nextRandom(1.25)).toThrow(RangeError);
  });

  it("wraps state at the uint32 boundary", () => {
    expect(nextRandom(0xffff_ffff).nextState).toBe(0x6d2b79f4);
  });
});
