import type { CharacterState } from "../../domain/character/character";
import type { ClassId } from "./catalog";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";
import { arcanistSkills } from "./arcanist";
import { technomancerSkills } from "./technomancer";
import { guardianSkills } from "./guardian";

/** Complete class skill catalog; non-playable classes remain hidden by build availability. */
export const classSkillCatalog: readonly SkillDefinition[] = [
  ...arcanistSkills,
  ...technomancerSkills,
  ...guardianSkills
];

export function getSkillsForBuild(
  character: CharacterState,
  buildId: string,
  definitions: readonly SkillDefinition[] = classSkillCatalog
): SkillDefinition[] {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  return definitions.filter(skill => {
    const classId = skill.classId as ClassId;
    if (!build.classIds.includes(classId)) return false;
    if (!skill.specializationId) return true;
    return character.classProgress[classId]?.activeSpecializationId === skill.specializationId;
  });
}
