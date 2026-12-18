import { describe, expect, it } from "vitest";
import { nextRandom, randomInteger } from "./seededRandom";

describe("seeded random", () => {
  it("produces the same sequence from the same state", () => {
    let a = 123456;
    let b = 123456;
    for (let index = 0; index < 20; index += 1) {
      const nextA = nextRandom(a);
      const nextB = nextRandom(b);
      expect(nextA).toEqual(nextB);
      a = nextA.state;
      b = nextB.state;
    }
  });
  it("returns values in [0, 1) and integer values inside the requested bounds", () => {
    const next = nextRandom(42);
    expect(next.value).toBeGreaterThanOrEqual(0);
    expect(next.value).toBeLessThan(1);
    const integer = randomInteger(42, 3, 7);
    expect(integer.value).toBeGreaterThanOrEqual(3);
    expect(integer.value).toBeLessThanOrEqual(7);
  });
  it("rejects invalid states and bounds", () => {
    expect(() => nextRandom(-1)).toThrow("unsigned 32-bit");
    expect(() => randomInteger(1, 5, 4)).toThrow("max >= min");
  });
});
