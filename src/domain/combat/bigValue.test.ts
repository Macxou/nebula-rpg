import { describe, expect, it } from "vitest";
import { addBigValues, bigValue, compareBigValues, formatBigValue, multiplyBigValues } from "./bigValue";
describe("BigValue", () => {
  it("parses values beyond Number range", () => {
    const value = bigValue("9.25e450");
    expect(value.mantissa).toBeCloseTo(9.25);
    expect(value.exponent).toBe(450);
    expect(formatBigValue(value)).toContain("10^450");
  });
  it("multiplies without overflowing Number", () => {
    const result = multiplyBigValues(bigValue("1e300"), bigValue("1e300"));
    expect(result.exponent).toBe(600);
    expect(result.mantissa).toBeCloseTo(1);
  });
  it("adds values with different magnitudes", () => {
    const result = addBigValues(bigValue("2e10"), bigValue("3e9"));
    expect(result.mantissa).toBeCloseTo(2.3);
    expect(result.exponent).toBe(10);
  });
  it("compares normalized values", () => {
    expect(compareBigValues(bigValue("1e1000"), bigValue("9e999"))).toBe(1);
  });
});
it("normalizes floating-point addition to the documented significant-digit precision", () => {
  expect(addBigValues(bigValue("1.25"), bigValue("0.05"))).toEqual(bigValue("1.3"));
});
