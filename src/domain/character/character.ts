import { bigValue, addBigValues, type BigValue } from "../combat/bigValue";
import { levelForExperience } from "../progression/experience";
import { classCatalog, type ClassDefinition, type ClassId } from "../../content/classes/catalog";
import type { SkillDefinition } from "../skills/automaticSkill";

export interface ClassProgress { unlockedSpecializationIds: string[]; activeSpecializationId?: string; }
export interface CharacterBuild {
  id: string; name: string; classIds: ClassId[]; skillSlots: (string | null)[]; skillLoadoutConfigured?: boolean; passiveIds: string[];
}
export interface CharacterState {
  level: number;
  experience: BigValue;
  unlockedClassIds: ClassId[];
  classProgress: Record<ClassId, ClassProgress>;
  builds: Record<string, CharacterBuild>;
  activeBuildId: string;
}

export function createCharacterState(): CharacterState {
  const initialBuild: CharacterBuild = {
    id: "arcanist-default", name: "Arcaniste", classIds: ["arcanist"],
    skillSlots: [null, null, null, null, null, null], skillLoadoutConfigured: false, passiveIds: []
  };
  return {
    level: 1, experience: bigValue(0), unlockedClassIds: ["arcanist"],
    classProgress: {
      arcanist: { unlockedSpecializationIds: ["destruction"] },
      technomancer: { unlockedSpecializationIds: [] },
      guardian: { unlockedSpecializationIds: [] }
    },
    builds: { [initialBuild.id]: initialBuild }, activeBuildId: initialBuild.id
  };
}

export function grantSharedExperience(character: CharacterState, amount: BigValue): CharacterState {
  if (amount.mantissa < 0) throw new RangeError("Experience gain cannot be negative");
  const experience = addBigValues(character.experience, amount);
  return { ...character, experience, level: levelForExperience(experience) };
}
export function unlockClass(character: CharacterState, classId: ClassId): CharacterState {
  if (character.unlockedClassIds.includes(classId)) return character;
  return { ...character, unlockedClassIds: [...character.unlockedClassIds, classId] };
}

/** Free class switch; progression supplies the active class-slot count. */
export function setBuildClasses(character: CharacterState, buildId: string, classIds: ClassId[], maxActiveClasses: number): CharacterState {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  if (!Number.isInteger(maxActiveClasses) || maxActiveClasses < 1 || maxActiveClasses > 3) throw new RangeError("maxActiveClasses must be from 1 to 3");
  if (classIds.length < 1 || classIds.length > maxActiveClasses) throw new Error("Active class count exceeds unlocked class slots");
  if (new Set(classIds).size !== classIds.length) throw new Error("A class cannot occupy multiple slots");
  for (const classId of classIds) if (!character.unlockedClassIds.includes(classId)) throw new Error("Class is locked: " + classId);
  return { ...character, builds: { ...character.builds, [buildId]: { ...build, classIds: [...classIds] } } };
}

export function createBuild(
  character: CharacterState,
  buildId: string,
  name: string,
  classIds: ClassId[],
  maxActiveClasses: number
): CharacterState {
  if (!buildId.trim() || !name.trim()) throw new Error("Build ID and name are required");
  if (character.builds[buildId]) throw new Error("Build already exists: " + buildId);
  const temporary = {
    ...character,
    builds: { ...character.builds, [buildId]: {
      id: buildId, name, classIds: [], skillSlots: [null, null, null, null, null, null], skillLoadoutConfigured: false, passiveIds: []
    }}
  };
  return setBuildClasses(temporary, buildId, classIds, maxActiveClasses);
}


/** Replaces the six ordered skill slots of a build. Empty slots are valid and disable a skill. */
export function setBuildSkillSlots(
  character: CharacterState,
  buildId: string,
  skillIds: (string | null)[],
  definitions: readonly SkillDefinition[]
): CharacterState {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  if (skillIds.length !== 6) throw new RangeError("A build must contain exactly six skill slots");
  const selected = skillIds.filter((id): id is string => id !== null);
  if (new Set(selected).size !== selected.length) throw new Error("A skill cannot occupy multiple slots");
  for (const skillId of selected) {
    const definition = definitions.find(skill => skill.id === skillId);
    if (!definition) throw new Error("Unknown skill: " + skillId);
    if (!build.classIds.includes(definition.classId as ClassId)) {
      throw new Error("Skill is incompatible with the active class build: " + skillId);
    }
  }
  return {
    ...character,
    builds: {
      ...character.builds,
      [buildId]: { ...build, skillSlots: [...skillIds], skillLoadoutConfigured: true }
    }
  };
}

export function setActiveBuild(character: CharacterState, buildId: string): CharacterState {
  if (!character.builds[buildId]) throw new Error("Unknown build: " + buildId);
  return { ...character, activeBuildId: buildId };
}

export function unlockSpecialization(
  character: CharacterState,
  classId: ClassId,
  specializationId: string,
  catalog: ClassDefinition[] = classCatalog
): CharacterState {
  if (!character.unlockedClassIds.includes(classId)) throw new Error("Class is locked: " + classId);
  const definition = catalog.find(item => item.id === classId);
  if (!definition?.specializations.some(item => item.id === specializationId)) throw new Error("Unknown specialization: " + specializationId);
  const progress = character.classProgress[classId];
  if (progress.unlockedSpecializationIds.includes(specializationId)) return character;
  return {
    ...character,
    classProgress: {
      ...character.classProgress,
      [classId]: { ...progress, unlockedSpecializationIds: [...progress.unlockedSpecializationIds, specializationId] }
    }
  };
}

export function selectSpecialization(character: CharacterState, classId: ClassId, specializationId: string, catalog: ClassDefinition[] = classCatalog): CharacterState {
  if (!character.unlockedClassIds.includes(classId)) throw new Error("Class is locked: " + classId);
  const definition = catalog.find(item => item.id === classId);
  if (!definition?.specializations.some(item => item.id === specializationId)) throw new Error("Unknown specialization: " + specializationId);
  const progress = character.classProgress[classId];
  if (!progress.unlockedSpecializationIds.includes(specializationId)) throw new Error("Specialization is not unlocked: " + specializationId);
  return {
    ...character,
    classProgress: { ...character.classProgress, [classId]: { ...progress, activeSpecializationId: specializationId } }
  };
}
