import { describe, expect, it } from "vitest";
import { calculateDamage } from "./damage";
import { bigValue } from "./bigValue";
describe("damage formula", () => {
  it("combines additive, multiplicative and critical bonuses", () => {
    const result = calculateDamage({
      baseDamage: bigValue(100), additiveBonuses: [bigValue(0.25), bigValue(0.5)],
      multiplicativeBonuses: [bigValue(2), bigValue(1.5)], criticalMultiplier: bigValue(2), isCritical: true
    });
    expect(result.mantissa).toBeCloseTo(7.875);
    expect(result.exponent).toBe(2);
  });
  it("does not apply critical multiplier to non-critical hits", () => {
    const result = calculateDamage({
      baseDamage: bigValue(100), additiveBonuses: [], multiplicativeBonuses: [bigValue(3)],
      criticalMultiplier: bigValue(5), isCritical: false
    });
    expect(result.mantissa).toBeCloseTo(3);
    expect(result.exponent).toBe(2);
  });
});