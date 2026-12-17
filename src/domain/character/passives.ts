import type { CharacterState } from "./character";
import type { ClassId } from "../../content/classes/catalog";
import type { ProcDefinition } from "../combat/events";
import { addBigValues, bigValue, multiplyBigValues } from "../combat/bigValue";
import { DEFAULT_SUMMON_SCALING, type SummonScalingModifiers } from "../summons/summons";
import {
  DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS,
  type CombatSpecializationModifiers
} from "../skills/skillCombat";

export interface PassiveDefinition {
  id: string;
  classId: ClassId;
  name: string;
  description: string;
  pointCost: number;
  prerequisiteIds?: string[];
  modifiers: Partial<CombatSpecializationModifiers>;
  procDefinitions?: ProcDefinition[];
  summonModifiers?: Partial<SummonScalingModifiers>;
}

export function getAvailablePassivePoints(
  character: CharacterState,
  buildId: string,
  catalog: readonly PassiveDefinition[]
): number {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  const spent = build.passiveIds.reduce((total, id) => {
    const passive = catalog.find(item => item.id === id);
    if (!passive) throw new Error("Unknown selected passive: " + id);
    return total + passive.pointCost;
  }, 0);
  return Math.max(0, character.level - 1 - spent);
}

export function setBuildPassives(
  character: CharacterState,
  buildId: string,
  passiveIds: string[],
  catalog: readonly PassiveDefinition[]
): CharacterState {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  if (new Set(passiveIds).size !== passiveIds.length) throw new Error("A passive cannot be selected more than once");
  const selected = passiveIds.map(id => {
    const passive = catalog.find(item => item.id === id);
    if (!passive) throw new Error("Unknown passive: " + id);
    if (!build.classIds.includes(passive.classId)) {
      throw new Error("Passive is incompatible with the active class build: " + id);
    }
    if (!Number.isInteger(passive.pointCost) || passive.pointCost <= 0) {
      throw new RangeError("Passive point cost must be a positive integer");
    }
    return passive;
  });
  const selectedIds = new Set(passiveIds);
  for (const passive of selected) {
    for (const prerequisiteId of passive.prerequisiteIds ?? []) {
      if (!selectedIds.has(prerequisiteId)) {
        throw new Error("Passive prerequisite is missing: " + prerequisiteId);
      }
    }
  }
  const spent = selected.reduce((total, passive) => total + passive.pointCost, 0);
  const budget = Math.max(0, character.level - 1);
  if (spent > budget) throw new Error("Not enough passive points");
  return {
    ...character,
    builds: {
      ...character.builds,
      [buildId]: { ...build, passiveIds: [...passiveIds] }
    }
  };
}

export function getBuildPassiveModifiers(
  character: CharacterState,
  buildId: string,
  catalog: readonly PassiveDefinition[]
): CombatSpecializationModifiers {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  const result = { ...DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS };
  for (const passiveId of build.passiveIds) {
    const passive = catalog.find(item => item.id === passiveId);
    if (!passive) throw new Error("Unknown selected passive: " + passiveId);
    if (!build.classIds.includes(passive.classId)) continue;
    for (const key of Object.keys(passive.modifiers) as (keyof CombatSpecializationModifiers)[]) {
      const multiplier = passive.modifiers[key];
      if (multiplier === undefined) continue;
      if (!Number.isFinite(multiplier) || multiplier <= 0) throw new RangeError("Passive modifier must be positive and finite");
      result[key] *= multiplier;
      if (!Number.isFinite(result[key])) throw new RangeError("Combined passive modifier overflow");
    }
  }
  return result;
}

export function combineCombatModifiers(
  specialization: CombatSpecializationModifiers,
  passives: CombatSpecializationModifiers
): CombatSpecializationModifiers {
  const combined = { ...specialization };
  for (const key of Object.keys(combined) as (keyof CombatSpecializationModifiers)[]) {
    const value = specialization[key] * passives[key];
    if (!Number.isFinite(value) || value <= 0) throw new RangeError("Combined combat modifier must be positive and finite");
    combined[key] = value;
  }
  return combined;
}

export function getBuildProcDefinitions(
  character: CharacterState,
  buildId: string,
  catalog: readonly PassiveDefinition[]
): ProcDefinition[] {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  return build.passiveIds.flatMap(passiveId => {
    const passive = catalog.find(item => item.id === passiveId);
    if (!passive) throw new Error("Unknown selected passive: " + passiveId);
    return build.classIds.includes(passive.classId) ? passive.procDefinitions ?? [] : [];
  });
}
