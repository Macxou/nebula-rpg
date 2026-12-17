import type { CharacterState } from "../../domain/character/character";
import type { ClassId } from "./catalog";
import { arcanistSkills } from "./arcanist";
import { technomancerSkills } from "./technomancer";
import { guardianSkills } from "./guardian";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const classSkillCatalog: SkillDefinition[] = [
  ...arcanistSkills,
  ...technomancerSkills,
  ...guardianSkills
];

export function getSkillsForBuild(character: CharacterState, buildId: string): SkillDefinition[] {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  return build.classIds.flatMap((classId: ClassId) => {
    const specializationId = character.classProgress[classId]?.activeSpecializationId;
    return classSkillCatalog.filter(skill =>
      skill.classId === classId && (!skill.specializationId || skill.specializationId === specializationId)
    );
  });
}
