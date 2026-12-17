import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState, grantSharedExperience, unlockClass, setBuildClasses, selectSpecialization } from "./character";

describe("shared character progression and class switching", () => {
  it("switches class without spending or resetting shared progression", () => {
    let character = createCharacterState();
    character = grantSharedExperience(character, bigValue("1250"));
    character = unlockClass(character, "technomancer");
    const switched = setBuildClasses(character, "arcanist-default", ["technomancer"], 1);
    expect(switched.builds["arcanist-default"]?.classIds).toEqual(["technomancer"]);
    expect(switched.experience).toEqual(character.experience);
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
  it("preserves specialization choices independently per class", () => {
    let character = createCharacterState();
    character = selectSpecialization(character, "arcanist", "destruction");
    character = unlockClass(character, "technomancer");
    character = { ...character, classProgress: { ...character.classProgress, technomancer: { unlockedSpecializationIds: ["drones"] } } };
    character = selectSpecialization(character, "technomancer", "drones");
    expect(character.classProgress.arcanist.activeSpecializationId).toBe("destruction");
    expect(character.classProgress.technomancer.activeSpecializationId).toBe("drones");
  });
});