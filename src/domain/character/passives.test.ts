import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState, grantSharedExperience, unlockClass, setBuildClasses } from "./character";
import {
  getAvailablePassivePoints,
  getBuildPassiveModifiers,
  getBuildProcDefinitions,
  setBuildPassives,
  combineCombatModifiers,
  type PassiveDefinition
} from "./passives";
import { DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS } from "../skills/skillCombat";

const passives: PassiveDefinition[] = [
  { id: "focus", classId: "arcanist", name: "Focus", description: "", pointCost: 1, modifiers: { skillDamageMultiplier: 1.1 } },
  { id: "mastery", classId: "arcanist", name: "Mastery", description: "", pointCost: 1, prerequisiteIds: ["focus"], modifiers: { skillDamageMultiplier: 1.2 } },
  { id: "drone", classId: "technomancer", name: "Drone", description: "", pointCost: 1, modifiers: { resourceRegenerationMultiplier: 1.2 } }
];

describe("build passive points and modifiers", () => {
  it("grants one passive point per level after level one", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(300));
    expect(character.level).toBe(3);
    expect(getAvailablePassivePoints(character, character.activeBuildId, passives)).toBe(2);
  });

  it("applies selected passive multipliers multiplicatively", () => {
    let character = grantSharedExperience(createCharacterState(), bigValue(300));
    character = setBuildPassives(character, character.activeBuildId, ["focus", "mastery"], passives);
    const modifiers = getBuildPassiveModifiers(character, character.activeBuildId, passives);
    expect(modifiers.skillDamageMultiplier).toBeCloseTo(1.32);
    expect(getAvailablePassivePoints(character, character.activeBuildId, passives)).toBe(0);
    const combined = combineCombatModifiers(
      { ...DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS, skillDamageMultiplier: 1.2 },
      modifiers
    );
    expect(combined.skillDamageMultiplier).toBeCloseTo(1.584);
  });

  it("rejects over-allocation, missing prerequisites and duplicate selections", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(100));
    expect(() => setBuildPassives(character, character.activeBuildId, ["focus", "mastery"], passives)).toThrow("Not enough");
    expect(() => setBuildPassives(character, character.activeBuildId, ["mastery"], passives)).toThrow("prerequisite");
    expect(() => setBuildPassives(character, character.activeBuildId, ["focus", "focus"], passives)).toThrow("more than once");
  });

  it("preserves passives across class switches but only applies active-class passives", () => {
    let character = grantSharedExperience(createCharacterState(), bigValue(300));
    character = setBuildPassives(character, character.activeBuildId, ["focus"], passives);
    character = unlockClass(character, "technomancer");
    character = setBuildClasses(character, character.activeBuildId, ["technomancer"], 1);
    expect(character.builds[character.activeBuildId]?.passiveIds).toEqual(["focus"]);
    expect(getBuildPassiveModifiers(character, character.activeBuildId, passives)).toEqual(DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS);
  });

  it("exposes proc definitions only from selected active-class passives", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(300));
    const selected = setBuildPassives(character, character.activeBuildId, ["focus"], passives);
    expect(getBuildProcDefinitions(selected, selected.activeBuildId, passives)).toEqual([]);
  });

  it("rejects passives from classes not in the active build", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(300));
    expect(() => setBuildPassives(character, character.activeBuildId, ["drone"], passives)).toThrow("incompatible");
  });
});
