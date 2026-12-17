export interface BigValue { mantissa: number; exponent: number; }
const ZERO: BigValue = { mantissa: 0, exponent: 0 };

function normalize(mantissa: number, exponent: number): BigValue {
  if (!Number.isFinite(mantissa) || !Number.isSafeInteger(exponent)) throw new RangeError("BigValue outside supported bounds");
  if (mantissa === 0) return { ...ZERO };
  const shift = Math.floor(Math.log10(Math.abs(mantissa)));
  let nextExponent = exponent + shift;
  let normalizedMantissa = Math.sign(mantissa) * Math.abs(mantissa) / Math.pow(10, shift);
  normalizedMantissa = Number(normalizedMantissa.toPrecision(15));
  if (Math.abs(normalizedMantissa) >= 10) {
    normalizedMantissa /= 10;
    nextExponent += 1;
  }
  if (!Number.isSafeInteger(nextExponent)) throw new RangeError("BigValue exponent outside safe integer range");
  return { mantissa: normalizedMantissa, exponent: nextExponent };
}

/** Base-10 scientific number. Mantissa precision is limited to ~15 significant digits. */
export function bigValue(value: number | string | BigValue): BigValue {
  if (typeof value === "object") return normalize(value.mantissa, value.exponent);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError("Value must be finite");
    return normalize(value, 0);
  }
  const match = /^([+-]?)([0-9]*)(?:\.([0-9]*))?(?:e([+-]?[0-9]+))?$/i.exec(value.trim());
  if (!match || (!(match[2] ?? "") && !(match[3] ?? ""))) throw new TypeError("Invalid decimal value");
  const integerPart = match[2] ?? "";
  const digits = integerPart + (match[3] ?? "");
  const first = digits.search(/[1-9]/);
  if (first < 0) return { ...ZERO };
  const significant = digits.slice(first, first + 16);
  const mantissa = (match[1] === "-" ? -1 : 1) * Number(significant[0] + (significant.length > 1 ? "." + significant.slice(1) : ""));
  const explicit = match[4] ? Number(match[4]) : 0;
  if (!Number.isSafeInteger(explicit)) throw new RangeError("Exponent too large");
  return normalize(mantissa, explicit + integerPart.length - first - 1);
}

export function addBigValues(a: BigValue, b: BigValue): BigValue {
  if (a.mantissa === 0) return { ...b };
  if (b.mantissa === 0) return { ...a };
  const exponent = Math.max(a.exponent, b.exponent);
  const am = exponent - a.exponent > 16 ? 0 : a.mantissa / Math.pow(10, exponent - a.exponent);
  const bm = exponent - b.exponent > 16 ? 0 : b.mantissa / Math.pow(10, exponent - b.exponent);
  return normalize(am + bm, exponent);
}
export function multiplyBigValues(a: BigValue, b: BigValue): BigValue {
  return a.mantissa === 0 || b.mantissa === 0 ? { ...ZERO } : normalize(a.mantissa * b.mantissa, a.exponent + b.exponent);
}
export function compareBigValues(a: BigValue, b: BigValue): number {
  if (a.mantissa === 0 && b.mantissa === 0) return 0;
  if (Math.sign(a.mantissa) !== Math.sign(b.mantissa)) return Math.sign(a.mantissa) > Math.sign(b.mantissa) ? 1 : -1;
  if (a.mantissa < 0) return -compareBigValues({ mantissa: -a.mantissa, exponent: a.exponent }, { mantissa: -b.mantissa, exponent: b.exponent });
  if (a.mantissa === 0) return -1;
  if (b.mantissa === 0) return 1;
  if (a.exponent !== b.exponent) return a.exponent > b.exponent ? 1 : -1;
  return Math.sign(a.mantissa - b.mantissa);
}
export function subtractBigValues(a: BigValue, b: BigValue): BigValue {
  return addBigValues(a, { mantissa: -b.mantissa, exponent: b.exponent });
}
export function formatBigValue(value: BigValue, significantDigits = 3): string {
  if (value.mantissa === 0) return "0";
  const digits = Math.max(1, Math.min(15, Math.floor(significantDigits)));
  const rounded = value.mantissa.toPrecision(digits);
  return value.exponent >= -3 && value.exponent <= 6
    ? (Number(rounded) * Math.pow(10, value.exponent)).toLocaleString("fr-FR", { maximumFractionDigits: 2 })
    : rounded.replace(".", ",") + " × 10^" + value.exponent;
}

/** Converts only values representable as finite JavaScript numbers. */
export function bigValueToFiniteNumber(value: BigValue): number {
  if (value.mantissa === 0) return 0;
  const result = value.mantissa * Math.pow(10, value.exponent);
  if (!Number.isFinite(result) || result === 0) {
    throw new RangeError("BigValue cannot be represented as a finite JavaScript number");
  }
  return result;
}
export const BIG_ZERO = ZERO;

/** Converts a BigValue ratio to a display-safe number without converting either operand first. */
export function bigValueRatioToNumber(numerator: BigValue, denominator: BigValue): number {
  if (denominator.mantissa === 0) throw new RangeError("Ratio denominator cannot be zero");
  if (numerator.mantissa === 0) return 0;
  const sign = Math.sign(numerator.mantissa) * Math.sign(denominator.mantissa);
  const exponentDelta = numerator.exponent - denominator.exponent;
  if (exponentDelta > 308) return sign * Number.POSITIVE_INFINITY;
  if (exponentDelta < -324) return sign * 0;
  return (numerator.mantissa / denominator.mantissa) * Math.pow(10, exponentDelta);
}
