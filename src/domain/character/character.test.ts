import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState, createBuild, grantSharedExperience, unlockClass, setActiveBuild, setBuildClasses, selectSpecialization, unlockSpecialization } from "./character";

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
  it("preserves specialization choices independently per class", () => {
    let character = createCharacterState();
    character = selectSpecialization(character, "arcanist", "destruction");
    character = unlockClass(character, "technomancer");
    character = unlockSpecialization(character, "arcanist", "summoning");
    character = { ...character, classProgress: { ...character.classProgress, technomancer: { unlockedSpecializationIds: ["drones"] } } };
    character = selectSpecialization(character, "technomancer", "drones");
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("destruction");
    expect(character.classProgress.technomancer.activeSpecializationId).toBe("drones");
  });
});
