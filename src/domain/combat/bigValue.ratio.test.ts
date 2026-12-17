import { describe, expect, it } from "vitest";
import { bigValue, bigValueRatioToNumber } from "./bigValue";

describe("BigValue", () => {
  it("preserves values beyond JavaScript Number range", () => {
    expect(bigValue("9e400")).toEqual({ mantissa: 9, exponent: 400 });
  });
  it("calculates display ratios without narrowing large operands", () => {
    expect(bigValueRatioToNumber(bigValue("5e400"), bigValue("1e401"))).toBeCloseTo(0.5);
    expect(bigValueRatioToNumber(bigValue("1e-400"), bigValue("1e400"))).toBe(0);
  });
  it("rejects division by zero", () => {
    expect(() => bigValueRatioToNumber(bigValue(1), bigValue(0))).toThrow(RangeError);
  });
});
