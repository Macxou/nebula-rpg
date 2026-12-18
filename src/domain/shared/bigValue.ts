export interface BigValue {
  readonly mantissa: number;
  readonly exponent: number;
}

const ZERO: BigValue = Object.freeze({ mantissa: 0, exponent: 0 });

function normalize(mantissa: number, exponent: number): BigValue {
  if (!Number.isFinite(mantissa) || !Number.isSafeInteger(exponent)) {
    throw new RangeError("BigValue components must be finite with a safe integer exponent");
  }
  if (mantissa < 0) throw new RangeError("BigValue cannot be negative");
  if (mantissa === 0) return ZERO;

  const shift = Math.floor(Math.log10(mantissa));
  const normalizedMantissa = mantissa / Math.pow(10, shift);
  const normalizedExponent = exponent + shift;
  if (!Number.isSafeInteger(normalizedExponent)) throw new RangeError("BigValue exponent exceeds the safe integer range");
  return { mantissa: normalizedMantissa, exponent: normalizedExponent };
}

export function bigValue(value: number | string | BigValue): BigValue {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) throw new RangeError("BigValue input must be a finite non-negative number");
    return normalize(value, 0);
  }
  if (typeof value === "object") {
    return normalize(value.mantissa, value.exponent);
  }

  const match = /^(\d+(?:\.\d+)?)(?:e([+-]?\d+))?$/i.exec(value.trim());
  if (!match) throw new TypeError("Invalid BigValue string: " + value);
  const mantissa = Number(match[1]);
  const exponent = match[2] === undefined ? 0 : Number(match[2]);
  if (!Number.isFinite(mantissa) || !Number.isSafeInteger(exponent)) {
    throw new RangeError("BigValue string is outside the supported range");
  }
  return normalize(mantissa, exponent);
}

export const BIG_ZERO = ZERO;
export const BIG_ONE = bigValue(1);

export function compareBigValues(left: BigValue, right: BigValue): -1 | 0 | 1 {
  const a = normalize(left.mantissa, left.exponent);
  const b = normalize(right.mantissa, right.exponent);
  if (a.mantissa === 0 || b.mantissa === 0) {
    return a.mantissa === b.mantissa ? 0 : a.mantissa === 0 ? -1 : 1;
  }
  if (a.exponent !== b.exponent) return a.exponent < b.exponent ? -1 : 1;
  return a.mantissa === b.mantissa ? 0 : a.mantissa < b.mantissa ? -1 : 1;
}

export function addBigValues(left: BigValue, right: BigValue): BigValue {
  if (left.mantissa === 0) return bigValue(right);
  if (right.mantissa === 0) return bigValue(left);
  const a = normalize(left.mantissa, left.exponent);
  const b = normalize(right.mantissa, right.exponent);
  const larger = a.exponent >= b.exponent ? a : b;
  const smaller = larger === a ? b : a;
  const difference = larger.exponent - smaller.exponent;
  if (difference > 15) return larger;
  return normalize(larger.mantissa + smaller.mantissa / Math.pow(10, difference), larger.exponent);
}

export function subtractBigValues(left: BigValue, right: BigValue): BigValue {
  const comparison = compareBigValues(left, right);
  if (comparison < 0) throw new RangeError("BigValue subtraction would be negative");
  if (comparison === 0) return BIG_ZERO;
  const a = normalize(left.mantissa, left.exponent);
  const b = normalize(right.mantissa, right.exponent);
  const difference = a.exponent - b.exponent;
  if (difference > 15) return a;
  return normalize(a.mantissa - b.mantissa / Math.pow(10, difference), a.exponent);
}

export function multiplyBigValues(left: BigValue, right: BigValue): BigValue {
  if (left.mantissa === 0 || right.mantissa === 0) return BIG_ZERO;
  const a = normalize(left.mantissa, left.exponent);
  const b = normalize(right.mantissa, right.exponent);
  return normalize(a.mantissa * b.mantissa, a.exponent + b.exponent);
}

export function divideBigValues(left: BigValue, right: BigValue): BigValue {
  if (right.mantissa === 0) throw new RangeError("Cannot divide a BigValue by zero");
  if (left.mantissa === 0) return BIG_ZERO;
  const a = normalize(left.mantissa, left.exponent);
  const b = normalize(right.mantissa, right.exponent);
  return normalize(a.mantissa / b.mantissa, a.exponent - b.exponent);
}

export function minBigValues(left: BigValue, right: BigValue): BigValue {
  return compareBigValues(left, right) <= 0 ? left : right;
}

export function maxBigValues(left: BigValue, right: BigValue): BigValue {
  return compareBigValues(left, right) >= 0 ? left : right;
}

export function ratioBigValues(numerator: BigValue, denominator: BigValue): number {
  const top = normalize(numerator.mantissa, numerator.exponent);
  const bottom = normalize(denominator.mantissa, denominator.exponent);
  if (bottom.mantissa === 0) throw new RangeError("Cannot calculate a ratio with a zero denominator");
  if (top.mantissa === 0) return 0;
  const exponentDifference = top.exponent - bottom.exponent;
  if (exponentDifference > 308) return Number.POSITIVE_INFINITY;
  if (exponentDifference < -324) return 0;
  return (top.mantissa / bottom.mantissa) * Math.pow(10, exponentDifference);
}

export function toNumber(value: BigValue): number {
  const normalized = normalize(value.mantissa, value.exponent);
  if (normalized.mantissa === 0) return 0;
  if (normalized.exponent > 308) return Number.POSITIVE_INFINITY;
  if (normalized.exponent < -324) return 0;
  return normalized.mantissa * Math.pow(10, normalized.exponent);
}

export function formatBigValue(value: BigValue): string {
  const normalized = normalize(value.mantissa, value.exponent);
  if (normalized.mantissa === 0) return "0";
  if (normalized.exponent >= -2 && normalized.exponent < 6) {
    return toNumber(normalized).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  }
  return normalized.mantissa.toFixed(2) + "e" + normalized.exponent;
}
