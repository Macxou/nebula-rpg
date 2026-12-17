import { describe, expect, it } from "vitest";
import { createCharacterState, unlockClass, selectSpecialization, unlockSpecialization, type CharacterState } from "./character";
import { getBuildClassModifiers, type ClassSynergyDefinition } from "./classSynergies";

describe("build class synergies", () => {
  it("uses the active specialization of a single class without a synergy", () => {
    const result = getBuildClassModifiers(createCharacterState(), "arcanist-default");
    expect(result.modifiers.skillDamageMultiplier).toBe(1.2);
    expect(result.activeSynergies).toEqual([]);
  });

  it("combines class specializations and their pair synergy multiplicatively", () => {
    let character = { ...createCharacterState(), level: 8 };
    character = unlockClass(character, "technomancer");
    character = unlockSpecialization(character, "technomancer", "drones");
    character = selectSpecialization(character, "technomancer", "drones");
    character = { ...character, builds: { ...character.builds, "arcanist-default": { ...character.builds["arcanist-default"]!, classIds: ["arcanist", "technomancer"] } } };
    const result = getBuildClassModifiers(character, "arcanist-default");
    expect(result.activeSynergies.map(item => item.id)).toEqual(["astral-overclock"]);
    expect(result.modifiers.skillDamageMultiplier).toBeCloseTo(1.2 * 1.05 * 1.08);
    expect(result.modifiers.resourceRegenerationMultiplier).toBeCloseTo(1.15 * 1.08);
    expect(result.modifiers.cooldownMultiplier).toBeCloseTo(0.95 * 0.96);
  });

  it("applies every matching pair once in a three-class build", () => {
    let character = { ...createCharacterState(), level: 40 };
    character = unlockClass(unlockClass(character, "technomancer"), "guardian");
    character = unlockSpecialization(character, "technomancer", "drones");
    character = selectSpecialization(character, "technomancer", "drones");
    character = unlockSpecialization(character, "guardian", "defense");
    character = selectSpecialization(character, "guardian", "defense");
    character = { ...character, builds: { ...character.builds, "arcanist-default": { ...character.builds["arcanist-default"]!, classIds: ["arcanist", "technomancer", "guardian"] } } };
    const result = getBuildClassModifiers(character, "arcanist-default");
    expect(result.activeSynergies.map(item => item.id)).toEqual(["astral-overclock", "astral-bulwark", "war-machine"]);
    expect(result.modifiers.skillDamageMultiplier).toBeCloseTo(1.2 * 1.05 * 1.08 * 1.05);
    expect(result.modifiers.shieldStrengthMultiplier).toBeCloseTo(1.25 * 1.15);
    expect(result.modifiers.enemyDamageMultiplier).toBeCloseTo(0.85 * 0.92);
  });

  it("rejects locked classes and invalid synergy multipliers", () => {
    const base = createCharacterState();
    const hybrid: CharacterState = { ...base, builds: { ...base.builds, "arcanist-default": { ...base.builds["arcanist-default"]!, classIds: ["arcanist", "technomancer"] } } };
    expect(() => getBuildClassModifiers(hybrid, "arcanist-default")).toThrow("Class is locked");
    const invalid: ClassSynergyDefinition = { id: "invalid", classIds: ["arcanist", "technomancer"], name: "Invalid", description: "Invalid test modifier", modifiers: { skillDamageMultiplier: 0 } };
    let unlocked = unlockClass({ ...base, level: 8 }, "technomancer");
    unlocked = unlockSpecialization(unlocked, "technomancer", "drones");
    unlocked = selectSpecialization(unlocked, "technomancer", "drones");
    const withHybrid: CharacterState = { ...unlocked, builds: { ...unlocked.builds, "arcanist-default": { ...unlocked.builds["arcanist-default"]!, classIds: ["arcanist", "technomancer"] } } };
    expect(() => getBuildClassModifiers(withHybrid, "arcanist-default", undefined, [invalid])).toThrow("positive and finite");
  });
});
