import { bigValue, compareBigValues, multiplyBigValues, subtractBigValues, type BigValue } from "../combat/bigValue";

/**
 * Cumulative XP required to reach a level.
 * The initial curve is deliberately simple and data-independent:
 * level 1 = 0 XP; level N = 50 * N * (N - 1).
 * Keep this function as the single tuning point for future balancing.
 */
export function experienceRequiredForLevel(level: number): BigValue {
  if (!Number.isSafeInteger(level) || level < 1) {
    throw new RangeError("Level must be a positive safe integer");
  }
  if (level === 1) return bigValue(0);
  return multiplyBigValues(
    multiplyBigValues(bigValue(level), bigValue(level - 1)),
    bigValue(50)
  );
}

/** Resolves the highest level whose cumulative threshold has been reached. */
export function levelForExperience(totalExperience: BigValue): number {
  if (compareBigValues(totalExperience, bigValue(0)) < 0) {
    throw new RangeError("Total experience cannot be negative");
  }

  let low = 1;
  let high = Number.MAX_SAFE_INTEGER;
  while (low < high) {
    const middle = low + Math.ceil((high - low) / 2);
    if (compareBigValues(totalExperience, experienceRequiredForLevel(middle)) >= 0) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

export interface ExperienceProgress {
  level: number;
  currentLevelExperience: BigValue;
  nextLevelExperience: BigValue;
  progress: number;
}

/** Returns progress within the current level without converting huge XP totals to Number. */
export function getExperienceProgress(totalExperience: BigValue): ExperienceProgress {
  const level = levelForExperience(totalExperience);
  const currentLevelExperience = experienceRequiredForLevel(level);
  const nextLevelExperience = experienceRequiredForLevel(level + 1);
  const earned = subtractBigValues(totalExperience, currentLevelExperience);
  const required = subtractBigValues(nextLevelExperience, currentLevelExperience);

  let progress = 0;
  if (earned.mantissa > 0 && required.mantissa > 0) {
    const exponentDelta = earned.exponent - required.exponent;
    progress = exponentDelta < -16
      ? 0
      : exponentDelta > 0
        ? 1
        : (earned.mantissa / required.mantissa) * Math.pow(10, exponentDelta);
  }

  return {
    level,
    currentLevelExperience,
    nextLevelExperience,
    progress: Math.max(0, Math.min(1, progress))
  };
}
