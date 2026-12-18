import { describe, expect, it } from "vitest";
import { bigValue } from "../shared/bigValue";
import { createCharacterState, experienceRequiredForLevel, getPlayerStats, grantSharedExperience, levelForExperience } from "./character";

describe("character progression", () => {
  it("uses a deterministic cumulative XP curve", () => {
    expect(experienceRequiredForLevel(2)).toEqual(bigValue(100));
    expect(experienceRequiredForLevel(3)).toEqual(bigValue(300));
    expect(levelForExperience(bigValue(99))).toBe(1);
    expect(levelForExperience(bigValue(100))).toBe(2);
    expect(levelForExperience(bigValue(300))).toBe(3);
  });
  it("unlocks classes at their progression milestones", () => {
    const atLevel8 = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(8));
    expect(atLevel8.level).toBe(8);
    expect(atLevel8.unlockedClassIds).toEqual(["arcanist", "technomancer"]);
    const atLevel15 = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(15));
    expect(atLevel15.unlockedClassIds).toEqual(["arcanist", "technomancer", "guardian"]);
  });
  it("scales base combat stats with level", () => {
    expect(getPlayerStats(1).maxHealth).toEqual(bigValue(150));
    expect(getPlayerStats(1).attackDamage).toEqual(bigValue(42));
    expect(getPlayerStats(2).attackDamage).toEqual(bigValue(44));
    expect(getPlayerStats(2).regenerationPerSecond).toEqual(bigValue("6.5"));
  });
  it("rejects invalid levels", () => {
    expect(() => experienceRequiredForLevel(0)).toThrow("positive safe integer");
    expect(() => levelForExperience(bigValue(0))).not.toThrow();
  });
});
