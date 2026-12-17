import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { experienceRequiredForLevel, getExperienceProgress, levelForExperience } from "./experience";

describe("shared experience curve", () => {
  it("uses cumulative thresholds with level one starting at zero", () => {
    expect(experienceRequiredForLevel(1)).toEqual(bigValue(0));
    expect(experienceRequiredForLevel(2)).toEqual(bigValue(100));
    expect(experienceRequiredForLevel(3)).toEqual(bigValue(300));
    expect(experienceRequiredForLevel(10)).toEqual(bigValue(4500));
  });

  it("resolves exact thresholds and gains spanning multiple levels", () => {
    expect(levelForExperience(bigValue(99))).toBe(1);
    expect(levelForExperience(bigValue(100))).toBe(2);
    expect(levelForExperience(bigValue(300))).toBe(3);
    expect(levelForExperience(bigValue(4500))).toBe(10);
  });

  it("supports scientific-notation experience beyond Number precision", () => {
    const total = bigValue("1e30");
    const level = levelForExperience(total);
    expect(level).toBeGreaterThan(1_000_000_000_000);
    expect(experienceRequiredForLevel(level).exponent).toBeGreaterThan(28);
  });

  it("rejects negative experience, invalid levels and unsupported level magnitudes", () => {
    expect(() => levelForExperience(bigValue(-1))).toThrow("cannot be negative");
    expect(() => experienceRequiredForLevel(0)).toThrow("positive safe integer");
    expect(() => experienceRequiredForLevel(Number.MAX_SAFE_INTEGER + 1)).toThrow("positive safe integer");
    expect(() => levelForExperience(bigValue("1e100"))).toThrow("exceeds the safe integer range");
  });

  it("reports fractional progress inside the current level", () => {
    const progress = getExperienceProgress(bigValue(200));
    expect(progress.level).toBe(2);
    expect(progress.progress).toBeCloseTo(0.5);
  });
});
