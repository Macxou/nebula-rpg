import { describe, expect, it } from "vitest";
import { bigValue, multiplyBigValues } from "../shared/bigValue";
import { createCharacterState, grantSharedExperience, experienceRequiredForLevel } from "../character/character";
import {
  createWorldState, getCurrentEnemy, getMaximumWorldTier, scaleEnemyForTier,
  selectWorldTier, selectZone, unlockAvailableZones, zoneCatalog, enemyCatalog
} from "./world";

describe("world progression", () => {
  it("scales enemy health, damage and rewards deterministically by tier", () => {
    const base = enemyCatalog[0];
    const scaled = scaleEnemyForTier(base, 2);
    expect(scaled.health).toEqual(multiplyBigValues(base.health, bigValue("1.25")));
    expect(scaled.damage).toEqual(multiplyBigValues(base.damage, bigValue("1.1")));
    expect(scaled.experienceReward).toEqual(multiplyBigValues(base.experienceReward, bigValue("1.35")));
    expect(scaleEnemyForTier(base, 1)).toEqual(base);
  });
  it("unlocks world tiers every ten character levels without a configured cap", () => {
    expect(getMaximumWorldTier(1)).toBe(1);
    expect(getMaximumWorldTier(10)).toBe(1);
    expect(getMaximumWorldTier(11)).toBe(2);
    expect(getMaximumWorldTier(21)).toBe(3);
    expect(getMaximumWorldTier(1_000_001)).toBe(100_001);
  });
  it("unlocks zones from character level and validates selection", () => {
    const character = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(5));
    const world = unlockAvailableZones(createWorldState(42), character.level);
    expect(world.unlockedZoneIds).toContain("fractured-gardens");
    expect(selectZone(world, "fractured-gardens", character).activeZoneId).toBe("fractured-gardens");
    expect(() => selectZone(world, "void-forge", character)).toThrow("locked");
  });
  it("resets the encounter when the selected world tier changes", () => {
    const character = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(11));
    const world = { ...createWorldState(42), encounterIndex: 3 };
    const selected = selectWorldTier(world, 2, character.level);
    expect(selected.worldTier).toBe(2);
    expect(selected.encounterIndex).toBe(0);
    expect(getCurrentEnemy(selected).health).toEqual(multiplyBigValues(enemyCatalog[0].health, bigValue("1.25")));
    expect(() => selectWorldTier(world, 2, 10)).toThrow("locked");
  });
});
