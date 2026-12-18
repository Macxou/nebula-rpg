import { addBigValues, bigValue, compareBigValues, multiplyBigValues, type BigValue } from "../shared/bigValue";

export type ClassId = "arcanist" | "technomancer" | "guardian";

export interface CharacterState {
  level: number;
  experience: BigValue;
  activeClassId: ClassId;
  unlockedClassIds: ClassId[];
}

export interface PlayerStats {
  maxHealth: BigValue;
  attackDamage: BigValue;
  attacksPerSecond: number;
  regenerationPerSecond: BigValue;
}

const CLASS_UNLOCK_LEVELS: ReadonlyArray<{ id: ClassId; level: number }> = [
  { id: "arcanist", level: 1 },
  { id: "technomancer", level: 8 },
  { id: "guardian", level: 15 }
];

export function createCharacterState(): CharacterState {
  return { level: 1, experience: bigValue(0), activeClassId: "arcanist", unlockedClassIds: ["arcanist"] };
}

export function experienceRequiredForLevel(level: number): BigValue {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError("Character level must be a positive safe integer");
  if (level === 1) return bigValue(0);
  return multiplyBigValues(bigValue(50), multiplyBigValues(bigValue(level), bigValue(level - 1)));
}

export function levelForExperience(totalExperience: BigValue): number {
  if (compareBigValues(totalExperience, bigValue(0)) < 0) throw new RangeError("Experience cannot be negative");
  if (compareBigValues(totalExperience, experienceRequiredForLevel(Number.MAX_SAFE_INTEGER)) >= 0) {
    throw new RangeError("Level exceeds the safe integer range");
  }
  let low = 1;
  let high = 2;
  while (high < Number.MAX_SAFE_INTEGER && compareBigValues(totalExperience, experienceRequiredForLevel(high)) >= 0) {
    low = high;
    high = Math.min(Number.MAX_SAFE_INTEGER, high * 2);
  }
  while (low + 1 < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (compareBigValues(totalExperience, experienceRequiredForLevel(middle)) >= 0) low = middle;
    else high = middle;
  }
  return low;
}

export function unlockAvailableClasses(character: CharacterState): CharacterState {
  const unlocked = new Set(character.unlockedClassIds);
  for (const entry of CLASS_UNLOCK_LEVELS) if (character.level >= entry.level) unlocked.add(entry.id);
  return { ...character, unlockedClassIds: CLASS_UNLOCK_LEVELS.filter(entry => unlocked.has(entry.id)).map(entry => entry.id) };
}

export function grantSharedExperience(character: CharacterState, amount: BigValue): CharacterState {
  const experience = addBigValues(character.experience, amount);
  return unlockAvailableClasses({ ...character, experience, level: levelForExperience(experience) });
}

export function getPlayerStats(level: number): PlayerStats {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError("Character level must be a positive safe integer");
  const levelOffset = bigValue(level - 1);
  return {
    maxHealth: addBigValues(bigValue(150), multiplyBigValues(levelOffset, bigValue(15))),
    attackDamage: addBigValues(bigValue(42), multiplyBigValues(levelOffset, bigValue(2))),
    attacksPerSecond: 1.25,
    regenerationPerSecond: addBigValues(bigValue(6), multiplyBigValues(levelOffset, bigValue("0.5")))
  };
}
