import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState, grantSharedExperience, unlockClass, setBuildClasses } from "./character";
import {
  getAvailablePassivePoints,
  getBuildPassiveModifiers,
  getBuildSummonModifiers,
  getBuildProcDefinitions,
  setBuildPassives,
  combineCombatModifiers,
  type PassiveDefinition
} from "./passives";
import { DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS } from "../skills/skillCombat";
import { classPassiveCatalog } from "../../content/classes/classPassives";

const passives: PassiveDefinition[] = [
  { id: "focus", classId: "arcanist", name: "Focus", description: "", pointCost: 1, modifiers: { skillDamageMultiplier: 1.1 } },
  { id: "mastery", classId: "arcanist", name: "Mastery", description: "", pointCost: 1, prerequisiteIds: ["focus"], modifiers: { skillDamageMultiplier: 1.2 } },
  { id: "drone", classId: "technomancer", name: "Drone", description: "", pointCost: 1, modifiers: { resourceRegenerationMultiplier: 1.2 } }
];

describe("build passive points and modifiers", () => {
  it("organizes every class passive into a supported talent branch", () => {
    const branches = new Set(["offense", "defense", "resource", "summoning"]);
    expect(classPassiveCatalog.length).toBeGreaterThan(0);
    expect(classPassiveCatalog.every(passive => passive.branchId && branches.has(passive.branchId))).toBe(true);
  });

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

  it("combines summon count and stat bonuses independently", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(300));
    const summonPassives: PassiveDefinition[] = [
      { id: "legion", classId: "arcanist", name: "Legion", description: "", pointCost: 1, modifiers: {}, summonModifiers: {
        additionalCount: "1", countMultiplier: "2", healthMultiplier: bigValue(1.2),
        damageMultiplier: bigValue(1.15), defenseMultiplier: bigValue(1.1), attackSpeedMultiplier: 1.05
      } },
      { id: "swarm", classId: "arcanist", name: "Swarm", description: "", pointCost: 1, prerequisiteIds: ["legion"], modifiers: {}, summonModifiers: {
        countMultiplier: "3", healthMultiplier: bigValue(1.5), damageMultiplier: bigValue(1.2),
        defenseMultiplier: bigValue(1.1), attackSpeedMultiplier: 1.1
      } }
    ];
    const selected = setBuildPassives(character, character.activeBuildId, ["legion", "swarm"], summonPassives);
    const modifiers = getBuildSummonModifiers(selected, selected.activeBuildId, summonPassives);
    expect(modifiers.additionalCount).toBe("1");
    expect(modifiers.countMultiplier).toBe("6");
    expect(modifiers.healthMultiplier).toEqual(bigValue(1.8));
    expect(modifiers.damageMultiplier).toEqual(bigValue(1.38));
    expect(modifiers.defenseMultiplier).toEqual(bigValue(1.21));
    expect(modifiers.attackSpeedMultiplier).toBeCloseTo(1.155);
  });

  it("rejects passives from classes not in the active build", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(300));
    expect(() => setBuildPassives(character, character.activeBuildId, ["drone"], passives)).toThrow("incompatible");
  });
});
