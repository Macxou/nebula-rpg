import { describe, expect, it } from "vitest";
import { createRandomSeed } from "./randomSeed";

describe("world random seed", () => {
  it("creates an unsigned 32-bit seed", () => {
    const seed = createRandomSeed();

    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffff_ffff);
  });
});
