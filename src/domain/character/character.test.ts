import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState, createBuild, grantSharedExperience, unlockClass, unlockAvailableClasses, getMaxActiveClasses, setActiveBuild, setBuildClasses, setBuildSkillSlots, selectSpecialization, unlockSpecialization, unlockAvailableSpecializations } from "./character";

describe("shared character progression and class switching", () => {
  it("switches class without spending or resetting shared progression", () => {
    let character = createCharacterState();
    character = grantSharedExperience(character, bigValue("1250"));
    character = unlockClass(character, "technomancer");
    const switched = setBuildClasses(character, "arcanist-default", ["technomancer"], 1);
    expect(switched.builds["arcanist-default"]?.classIds).toEqual(["technomancer"]);
    expect(switched.experience).toEqual(character.experience);
    expect(switched.level).toBe(5);
    expect(switched.classProgress.arcanist).toEqual(character.classProgress.arcanist);
  });
  it("supports hybrid class slots when progression unlocks them", () => {
    let character = unlockClass(unlockClass(createCharacterState(), "technomancer"), "guardian");
    character = setBuildClasses(character, "arcanist-default", ["arcanist", "technomancer", "guardian"], 3);
    expect(character.builds["arcanist-default"]?.classIds).toHaveLength(3);
  });
  it("rejects locked classes and duplicate class slots", () => {
    const character = createCharacterState();
    expect(() => setBuildClasses(character, "arcanist-default", ["technomancer"], 1)).toThrow("Class is locked");
    expect(() => setBuildClasses(character, "arcanist-default", ["arcanist", "arcanist"], 2)).toThrow("multiple slots");
  });
  it("keeps independent class builds and their skill slots", () => {
    let character = createCharacterState();
    character = { ...character, builds: {
      ...character.builds,
      "arcanist-default": { ...character.builds["arcanist-default"]!, skillSlots: ["astral-projectile", null, null, null, null, null] }
    }};
    character = unlockClass(character, "technomancer");
    character = createBuild(character, "technomancer-drones", "Drones", ["technomancer"], 1);
    character = setActiveBuild(character, "technomancer-drones");
    expect(character.builds["arcanist-default"]?.skillSlots[0]).toBe("astral-projectile");
    expect(character.builds["technomancer-drones"]?.classIds).toEqual(["technomancer"]);
    character = setActiveBuild(character, "arcanist-default");
    expect(character.activeBuildId).toBe("arcanist-default");
  });

  it("configures six ordered skill slots and can disable all skills", () => {
    const character = createCharacterState();
    const definitions = [
      { id: "bolt", classId: "arcanist", cooldownMs: 1000, resourceCost: bigValue(1), condition: { kind: "always" as const }, effect: { kind: "damage" as const, baseDamage: bigValue(1) } },
      { id: "shield", classId: "arcanist", cooldownMs: 1000, resourceCost: bigValue(1), condition: { kind: "always" as const }, effect: { kind: "shield" as const, amount: bigValue(1), durationMs: 1000 } }
    ];
    const configured = setBuildSkillSlots(character, "arcanist-default", ["bolt", "shield", null, null, null, null], definitions);
    expect(configured.builds["arcanist-default"]?.skillLoadoutConfigured).toBe(true);
    expect(configured.builds["arcanist-default"]?.skillSlots.slice(0, 2)).toEqual(["bolt", "shield"]);
    const disabled = setBuildSkillSlots(configured, "arcanist-default", [null, null, null, null, null, null], definitions);
    expect(disabled.builds["arcanist-default"]?.skillSlots.every(slot => slot === null)).toBe(true);
  });

  it("rejects duplicate, unknown, incompatible skills and invalid slot counts", () => {
    const character = createCharacterState();
    const definitions = [
      { id: "bolt", classId: "arcanist", cooldownMs: 1000, resourceCost: bigValue(1), condition: { kind: "always" as const }, effect: { kind: "damage" as const, baseDamage: bigValue(1) } },
      { id: "drone", classId: "technomancer", cooldownMs: 1000, resourceCost: bigValue(1), condition: { kind: "always" as const }, effect: { kind: "damage" as const, baseDamage: bigValue(1) } }
    ];
    expect(() => setBuildSkillSlots(character, "arcanist-default", ["bolt", "bolt", null, null, null, null], definitions)).toThrow("multiple slots");
    expect(() => setBuildSkillSlots(character, "arcanist-default", ["missing", null, null, null, null, null], definitions)).toThrow("Unknown skill");
    expect(() => setBuildSkillSlots(character, "arcanist-default", ["drone", null, null, null, null, null], definitions)).toThrow("incompatible");
    expect(() => setBuildSkillSlots(character, "arcanist-default", ["bolt"], definitions)).toThrow("six skill slots");
  });


  it("unlocks Arcanist specializations at their shared-level thresholds", () => {
    let character = createCharacterState();
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("destruction");
    character = { ...character, level: 5 };
    character = unlockAvailableSpecializations(character);
    expect(character.classProgress.arcanist.unlockedSpecializationIds).toEqual(["destruction", "summoning"]);
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("destruction");
    character = { ...character, level: 10 };
    character = unlockAvailableSpecializations(character);
    expect(character.classProgress.arcanist.unlockedSpecializationIds).toEqual(["destruction", "summoning", "control"]);
  });


  it("rejects manual specialization unlocks before their level requirement", () => {
    expect(() => unlockSpecialization(createCharacterState(), "arcanist", "summoning")).toThrow("level 5");
  });

  it("does not unlock specializations for classes that are still locked", () => {
    const character = unlockAvailableSpecializations({ ...createCharacterState(), level: 30 });
    expect(character.classProgress.technomancer.unlockedSpecializationIds).toEqual([]);
    expect(character.classProgress.guardian.unlockedSpecializationIds).toEqual([]);
  });

  it("preserves the selected specialization while unlocking new ones", () => {
    let character = { ...createCharacterState(), level: 5 };
    character = unlockSpecialization(character, "arcanist", "summoning");
    character = selectSpecialization(character, "arcanist", "summoning");
    character = { ...character, level: 10 };
    character = unlockAvailableSpecializations(character);
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("summoning");
    expect(character.classProgress.arcanist.unlockedSpecializationIds).toEqual(["destruction", "summoning", "control"]);
  });

  it("preserves specialization choices independently per class", () => {
    let character = { ...createCharacterState(), level: 8 };
    character = selectSpecialization(character, "arcanist", "destruction");
    character = unlockClass(character, "technomancer");
    character = unlockAvailableSpecializations(character);
    character = selectSpecialization(character, "technomancer", "drones");
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("destruction");
    expect(character.classProgress.technomancer.activeSpecializationId).toBe("drones");
  });

  it("unlocks classes from shared hero levels and never resets class mastery", () => {
    const levelSeven = { ...createCharacterState(), level: 7 };
    expect(unlockAvailableClasses(levelSeven).unlockedClassIds).toEqual(["arcanist"]);
    const levelEight = unlockAvailableClasses({ ...levelSeven, level: 8 });
    expect(levelEight.unlockedClassIds).toEqual(["arcanist", "technomancer"]);
    const levelFifteen = unlockAvailableClasses({ ...levelEight, level: 15 });
    expect(levelFifteen.unlockedClassIds).toEqual(["arcanist", "technomancer", "guardian"]);
    expect(levelFifteen.classProgress.arcanist).toEqual(levelEight.classProgress.arcanist);
  });

  it("automatically unlocks level-qualified classes when shared experience raises the hero level", () => {
    const character = grantSharedExperience(createCharacterState(), bigValue(2800));
    expect(character.level).toBe(8);
    expect(character.unlockedClassIds).toContain("technomancer");
  });

  it("unlocks one, two and three class slots at configured milestones", () => {
    expect(getMaxActiveClasses(1)).toBe(1);
    expect(getMaxActiveClasses(19)).toBe(1);
    expect(getMaxActiveClasses(20)).toBe(2);
    expect(getMaxActiveClasses(39)).toBe(2);
    expect(getMaxActiveClasses(40)).toBe(3);
    expect(() => getMaxActiveClasses(0)).toThrow("positive safe integer");
  });

});