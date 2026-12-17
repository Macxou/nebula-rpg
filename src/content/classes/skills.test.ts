import { describe, expect, it } from "vitest";
import { createCharacterState, unlockClass, unlockSpecialization, selectSpecialization, setBuildClasses } from "../../domain/character/character";
import { classSkillCatalog, getSkillsForBuild } from "./skills";

describe("skills for active class builds", () => {
  it("combines base and active specialization skills from every class in a hybrid build", () => {
    let character = { ...createCharacterState(), level: 8 };
    character = unlockClass(character, "technomancer");
    character = unlockSpecialization(character, "technomancer", "drones");
    character = selectSpecialization(character, "technomancer", "drones");
    character = setBuildClasses(character, character.activeBuildId, ["arcanist", "technomancer"], 2);
    const skills = getSkillsForBuild(character, character.activeBuildId);
    const ids = skills.map(skill => skill.id);
    expect(ids).toContain("astral-projectile");
    expect(ids).toContain("pulse-bolt");
    expect(ids).toContain("scout-drone-deployment");
    expect(ids).not.toContain("siege-turret-deployment");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("exposes the Guardian invocation skill only for its selected specialization", () => {
    let character = { ...createCharacterState(), level: 15 };
    character = unlockClass(character, "guardian");
    character = unlockSpecialization(character, "guardian", "defense");
    character = selectSpecialization(character, "guardian", "defense");
    character = setBuildClasses(character, character.activeBuildId, ["guardian"], 1);
    const ids = getSkillsForBuild(character, character.activeBuildId).map(skill => skill.id);
    expect(ids).toContain("oath-sentinel-call");
    expect(ids).not.toContain("war-echo-call");
  });

  it("includes summon skills for all three founding classes", () => {
    const summonSkills = classSkillCatalog.filter(skill => skill.effect.kind === "summon");
    expect(new Set(summonSkills.map(skill => skill.classId))).toEqual(new Set(["arcanist", "technomancer", "guardian"]));
  });

  it("keeps every skill definition globally unique", () => {
    const ids = classSkillCatalog.map(skill => skill.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
