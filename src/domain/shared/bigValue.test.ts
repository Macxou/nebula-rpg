import { describe, expect, it } from "vitest";
import {
  addBigValues, bigValue, compareBigValues, divideBigValues, ratioBigValues,
  formatBigValue, multiplyBigValues, subtractBigValues, toNumber
} from "./bigValue";

describe("BigValue", () => {
  it("normalizes numeric and scientific string inputs", () => {
    expect(bigValue(1200)).toEqual({ mantissa: 1.2, exponent: 3 });
    expect(bigValue("1.25e1000")).toEqual({ mantissa: 1.25, exponent: 1000 });
    expect(bigValue("0")).toEqual({ mantissa: 0, exponent: 0 });
  });
  it("adds and subtracts values across exponent ranges", () => {
    expect(addBigValues(bigValue(120), bigValue(80))).toEqual(bigValue(200));
    expect(subtractBigValues(bigValue(200), bigValue(80))).toEqual(bigValue(120));
    expect(subtractBigValues(bigValue(12), bigValue(12))).toEqual(bigValue(0));
    expect(() => subtractBigValues(bigValue(1), bigValue(2))).toThrow("negative");
  });
  it("multiplies and divides without converting large values to Number", () => {
    const huge = bigValue("1.5e1000");
    expect(multiplyBigValues(huge, bigValue(2))).toEqual(bigValue("3e1000"));
    expect(divideBigValues(huge, bigValue(3))).toEqual(bigValue("5e999"));
    expect(toNumber(huge)).toBe(Number.POSITIVE_INFINITY);
  });
  it("compares normalized values and formats large values", () => {
    expect(compareBigValues(bigValue("1e1000"), bigValue("9e999"))).toBe(1);
    expect(compareBigValues(bigValue("2.5e5"), bigValue(250_000))).toBe(0);
    expect(formatBigValue(bigValue("1.25e1000"))).toBe("1.25e1000");
  });
  it("rejects negative, malformed and unsafe inputs", () => {
    expect(() => bigValue(-1)).toThrow("non-negative");
    expect(() => bigValue("not-a-number")).toThrow("Invalid BigValue");
    expect(() => bigValue("1e9007199254740992")).toThrow("supported range");
    expect(() => divideBigValues(bigValue(1), bigValue(0))).toThrow("zero");
  });
  it("calculates ratios without overflowing large operands", () => {
    expect(ratioBigValues(bigValue("1.5e1000"), bigValue("3e1000"))).toBeCloseTo(0.5);
    expect(ratioBigValues(bigValue(25), bigValue(100))).toBeCloseTo(0.25);
    expect(() => ratioBigValues(bigValue(1), bigValue(0))).toThrow("zero denominator");
  });

});
