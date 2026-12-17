import { bigValue, addBigValues, type BigValue } from "../combat/bigValue";
import { levelForExperience } from "../progression/experience";
import { classCatalog, classSlotProgression, type ClassDefinition, type ClassId } from "../../content/classes/catalog";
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
      arcanist: { unlockedSpecializationIds: ["destruction"], activeSpecializationId: "destruction" },
      technomancer: { unlockedSpecializationIds: [] },
      guardian: { unlockedSpecializationIds: [] }
    },
    builds: { [initialBuild.id]: initialBuild }, activeBuildId: initialBuild.id
  };
}

export function grantSharedExperience(character: CharacterState, amount: BigValue): CharacterState {
  if (amount.mantissa < 0) throw new RangeError("Experience gain cannot be negative");
  const experience = addBigValues(character.experience, amount);
  return unlockAvailableClasses({ ...character, experience, level: levelForExperience(experience) });
}

/** Unlocks classes from the shared hero level; class-specific mastery remains independent. */
export function unlockAvailableClasses(
  character: CharacterState,
  catalog: readonly ClassDefinition[] = classCatalog
): CharacterState {
  const unlocked = new Set(character.unlockedClassIds);
  for (const definition of catalog) {
    if (definition.unlockLevel !== undefined && character.level >= definition.unlockLevel) unlocked.add(definition.id);
  }
  if (unlocked.size === character.unlockedClassIds.length) return character;
  return {
    ...character,
    unlockedClassIds: [
      ...character.unlockedClassIds,
      ...catalog.filter(definition => unlocked.has(definition.id) && !character.unlockedClassIds.includes(definition.id)).map(definition => definition.id)
    ]
  };
}

/** Returns the active class-slot count unlocked by the shared hero level. */
export function getMaxActiveClasses(
  level: number,
  progression: readonly { level: number; slots: number }[] = classSlotProgression
): number {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError("Character level must be a positive safe integer");
  if (progression.length === 0) throw new RangeError("Class slot progression cannot be empty");
  let previousLevel = 0;
  let previousSlots = 0;
  let result = 1;
  for (const milestone of progression) {
    if (!Number.isSafeInteger(milestone.level) || milestone.level <= previousLevel ||
        !Number.isInteger(milestone.slots) || milestone.slots < 1 || milestone.slots > 3 ||
        milestone.slots <= previousSlots) {
      throw new RangeError("Class slot milestones must have increasing levels and slot counts from one to three");
    }
    if (previousLevel === 0 && milestone.slots !== 1) throw new RangeError("The first class slot milestone must unlock one slot");
    if (level >= milestone.level) result = milestone.slots;
    previousLevel = milestone.level;
    previousSlots = milestone.slots;
  }
  return result;
}

export function unlockClass(character: CharacterState, classId: ClassId): CharacterState {
  if (character.unlockedClassIds.includes(classId)) return character;
  return { ...character, unlockedClassIds: [...character.unlockedClassIds, classId] };
}

/** Unlocks every specialization whose level threshold has been reached for an unlocked class. */
export function unlockAvailableSpecializations(
  character: CharacterState,
  catalog: ClassDefinition[] = classCatalog
): CharacterState {
  let nextProgress = character.classProgress;
  let changed = false;
  for (const classId of character.unlockedClassIds) {
    const definition = catalog.find(item => item.id === classId);
    if (!definition) continue;
    const current = nextProgress[classId];
    if (!current) continue;
    const unlocked = new Set(current.unlockedSpecializationIds);
    for (const specialization of definition.specializations) {
      if (specialization.unlockLevel <= character.level) unlocked.add(specialization.id);
    }
    const unlockedSpecializationIds = definition.specializations
      .filter(specialization => unlocked.has(specialization.id))
      .map(specialization => specialization.id);
    const activeSpecializationId = current.activeSpecializationId && unlocked.has(current.activeSpecializationId)
      ? current.activeSpecializationId
      : unlockedSpecializationIds[0];
    if (unlockedSpecializationIds.length !== current.unlockedSpecializationIds.length ||
        activeSpecializationId !== current.activeSpecializationId) {
      if (!changed) nextProgress = { ...nextProgress };
      nextProgress = {
        ...nextProgress,
        [classId]: { ...current, unlockedSpecializationIds, activeSpecializationId }
      };
      changed = true;
    }
  }
  return changed ? { ...character, classProgress: nextProgress } : character;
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
  const specialization = definition?.specializations.find(item => item.id === specializationId);
  if (!specialization) throw new Error("Unknown specialization: " + specializationId);
  if (character.level < specialization.unlockLevel) {
    throw new Error("Specialization is locked until level " + specialization.unlockLevel);
  }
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
