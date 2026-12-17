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

  it("provides complete Guardian kits for Defense, Berserker and Control", () => {
    let character = createCharacterState();
    character = unlockClass(character, "guardian");
    const cases = [
      { specialization: "defense", expected: ["oath-sentinel-call", "iron-wall"], absent: ["war-echo-call", "intimidating-roar"] },
      { specialization: "berserker", expected: ["war-echo-call", "rage-cleave"], absent: ["oath-sentinel-call", "intimidating-roar"] },
      { specialization: "control", expected: ["intimidating-roar", "ground-breaker"], absent: ["oath-sentinel-call", "war-echo-call"] }
    ];
    for (const entry of cases) {
      const configured = {
        ...character,
        classProgress: {
          ...character.classProgress,
          guardian: { unlockedSpecializationIds: [entry.specialization], activeSpecializationId: entry.specialization }
        }
      };
      const build = setBuildClasses(configured, configured.activeBuildId, ["guardian"], 1);
      const skills = getSkillsForBuild(build, build.activeBuildId);
      for (const id of entry.expected) expect(skills.map(skill => skill.id)).toContain(id);
      for (const id of entry.absent) expect(skills.map(skill => skill.id)).not.toContain(id);
      expect(skills.map(skill => skill.id)).toContain("shield-breaker");
    }
  });

  it("provides complete Technomancer kits for Drones, Artillery and Support", () => {
    let character = createCharacterState();
    character = unlockClass(character, "technomancer");
    const cases = [
      { specialization: "drones", expected: ["scout-drone-call", "micro-missile-swarm"], absent: ["siege-turret-deploy", "nanite-barrier"] },
      { specialization: "artillery", expected: ["siege-turret-deploy", "orbital-barrage"], absent: ["scout-drone-call", "nanite-barrier"] },
      { specialization: "support", expected: ["nanite-barrier", "disruptor-pulse"], absent: ["scout-drone-call", "siege-turret-deploy"] }
    ];
    for (const entry of cases) {
      const configured = {
        ...character,
        classProgress: {
          ...character.classProgress,
          technomancer: { unlockedSpecializationIds: [entry.specialization], activeSpecializationId: entry.specialization }
        }
      };
      const build = setBuildClasses(configured, configured.activeBuildId, ["technomancer"], 1);
      const skills = getSkillsForBuild(build, build.activeBuildId);
      for (const id of entry.expected) expect(skills.map(skill => skill.id)).toContain(id);
      for (const id of entry.absent) expect(skills.map(skill => skill.id)).not.toContain(id);
      expect(skills.map(skill => skill.id)).toContain("technomancer-pulse");
    }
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
