import { describe, expect, it } from "vitest";
import { createCharacterState, setBuildClasses, unlockClass } from "../../domain/character/character";
import { classSkillCatalog, getSkillsForBuild } from "./classSkills";

describe("class skill catalog", () => {
  it("contains summon skills for every founding class", () => {
    const summonClasses = new Set(classSkillCatalog.filter(skill => skill.effect.kind === "summon").map(skill => skill.classId));
    expect(summonClasses).toEqual(new Set(["arcanist", "technomancer", "guardian"]));
  });

  it("exposes only active build classes and their active specialization skills", () => {
    let character = createCharacterState();
    character = unlockClass(character, "technomancer");
    character = {
      ...character,
      classProgress: {
        ...character.classProgress,
        technomancer: { unlockedSpecializationIds: ["drones"], activeSpecializationId: "drones" }
      }
    };
    character = setBuildClasses(character, character.activeBuildId, ["arcanist", "technomancer"], 2);
    const skills = getSkillsForBuild(character, character.activeBuildId);
    expect(skills.some(skill => skill.id === "astral-projectile")).toBe(true);
    expect(skills.some(skill => skill.id === "scout-drone-call")).toBe(true);
    expect(skills.some(skill => skill.id === "siege-turret-deploy")).toBe(false);
    expect(skills.some(skill => skill.classId === "guardian")).toBe(false);
  });

  it("keeps all specializations out of the build until unlocked and selected", () => {
    let character = createCharacterState();
    character = unlockClass(character, "guardian");
    character = {
      ...character,
      classProgress: {
        ...character.classProgress,
        guardian: { unlockedSpecializationIds: ["defense"], activeSpecializationId: "defense" }
      }
    };
    character = setBuildClasses(character, character.activeBuildId, ["guardian"], 1);
    const skills = getSkillsForBuild(character, character.activeBuildId);
    expect(skills.map(skill => skill.id)).toContain("oath-sentinel-call");
    expect(skills.map(skill => skill.id)).not.toContain("war-echo-call");
  });
});
