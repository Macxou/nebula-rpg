import type { CharacterState } from "./character";
import type { ClassId } from "../../content/classes/catalog";
import type { ProcDefinition } from "../combat/events";
import { BIG_ZERO, compareBigValues, multiplyBigValues } from "../combat/bigValue";
import { DEFAULT_SUMMON_SCALING, type SummonScalingModifiers } from "../summons/summons";
import { multiplyBigValues } from "../combat/bigValue";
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


export function getBuildSummonModifiers(
  character: CharacterState,
  buildId: string,
  catalog: readonly PassiveDefinition[]
): SummonScalingModifiers {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  const result = { ...DEFAULT_SUMMON_SCALING };
  for (const passiveId of build.passiveIds) {
    const passive = catalog.find(item => item.id === passiveId);
    if (!passive) throw new Error("Unknown selected passive: " + passiveId);
    if (!build.classIds.includes(passive.classId) || !passive.summonModifiers) continue;
    const bonus = passive.summonModifiers;
    if (bonus.additionalCount !== undefined) {
      if (!/^(0|[1-9]\\d*)$/.test(bonus.additionalCount)) throw new RangeError("Summon additionalCount must be a non-negative integer string");
      result.additionalCount = (BigInt(result.additionalCount) + BigInt(bonus.additionalCount)).toString();
    }
    if (bonus.countMultiplier !== undefined) {
      if (!/^[1-9]\\d*$/.test(bonus.countMultiplier)) throw new RangeError("Summon countMultiplier must be a positive integer string");
      result.countMultiplier = (BigInt(result.countMultiplier) * BigInt(bonus.countMultiplier)).toString();
    }
    for (const key of ["healthMultiplier", "damageMultiplier", "defenseMultiplier"] as const) {
      const multiplier = bonus[key];
      if (multiplier === undefined) continue;
      if (!Number.isFinite(multiplier.mantissa) || !Number.isSafeInteger(multiplier.exponent) || multiplier.mantissa <= 0) {
        throw new RangeError("Summon stat multiplier must be positive and finite");
      }
      result[key] = multiplyBigValues(result[key], multiplier);
    }
    if (bonus.attackSpeedMultiplier !== undefined) {
      if (!Number.isFinite(bonus.attackSpeedMultiplier) || bonus.attackSpeedMultiplier <= 0) {
        throw new RangeError("Summon attack speed multiplier must be positive and finite");
      }
      result.attackSpeedMultiplier *= bonus.attackSpeedMultiplier;
      if (!Number.isFinite(result.attackSpeedMultiplier)) throw new RangeError("Summon attack speed multiplier overflow");
    }
  }
  return result;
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


/** Combines summon bonuses multiplicatively; integer quantity modifiers remain exact decimal strings. */
export function getBuildSummonScalingModifiers(
  character: CharacterState,
  buildId: string,
  catalog: readonly PassiveDefinition[]
): SummonScalingModifiers {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  let additionalCount = BigInt(DEFAULT_SUMMON_SCALING.additionalCount);
  let countMultiplier = BigInt(DEFAULT_SUMMON_SCALING.countMultiplier);
  let healthMultiplier = DEFAULT_SUMMON_SCALING.healthMultiplier;
  let damageMultiplier = DEFAULT_SUMMON_SCALING.damageMultiplier;
  let defenseMultiplier = DEFAULT_SUMMON_SCALING.defenseMultiplier;
  let attackSpeedMultiplier = DEFAULT_SUMMON_SCALING.attackSpeedMultiplier;

  for (const passiveId of build.passiveIds) {
    const passive = catalog.find(item => item.id === passiveId);
    if (!passive) throw new Error("Unknown selected passive: " + passiveId);
    if (!build.classIds.includes(passive.classId) || !passive.summonModifiers) continue;
    const modifiers = passive.summonModifiers;
    if (modifiers.additionalCount !== undefined) {
      if (!/^(0|[1-9]\\d*)$/.test(modifiers.additionalCount)) throw new RangeError("Summon additionalCount must be a non-negative decimal integer");
      additionalCount += BigInt(modifiers.additionalCount);
    }
    if (modifiers.countMultiplier !== undefined) {
      if (!/^[1-9]\\d*$/.test(modifiers.countMultiplier)) throw new RangeError("Summon countMultiplier must be a positive decimal integer");
      countMultiplier *= BigInt(modifiers.countMultiplier);
    }
    if (modifiers.healthMultiplier !== undefined) {
      if (compareBigValues(modifiers.healthMultiplier, BIG_ZERO) <= 0) throw new RangeError("Summon health multiplier must be positive");
      healthMultiplier = multiplyBigValues(healthMultiplier, modifiers.healthMultiplier);
    }
    if (modifiers.damageMultiplier !== undefined) {
      if (compareBigValues(modifiers.damageMultiplier, BIG_ZERO) < 0) throw new RangeError("Summon damage multiplier must be non-negative");
      damageMultiplier = multiplyBigValues(damageMultiplier, modifiers.damageMultiplier);
    }
    if (modifiers.defenseMultiplier !== undefined) {
      if (compareBigValues(modifiers.defenseMultiplier, BIG_ZERO) < 0) throw new RangeError("Summon defense multiplier must be non-negative");
      defenseMultiplier = multiplyBigValues(defenseMultiplier, modifiers.defenseMultiplier);
    }
    if (modifiers.attackSpeedMultiplier !== undefined) {
      if (!Number.isFinite(modifiers.attackSpeedMultiplier) || modifiers.attackSpeedMultiplier <= 0) throw new RangeError("Summon attack speed multiplier must be positive and finite");
      attackSpeedMultiplier *= modifiers.attackSpeedMultiplier;
      if (!Number.isFinite(attackSpeedMultiplier) || attackSpeedMultiplier <= 0) throw new RangeError("Combined summon attack speed multiplier overflow");
    }
  }

  return {
    additionalCount: additionalCount.toString(),
    countMultiplier: countMultiplier.toString(),
    healthMultiplier,
    damageMultiplier,
    defenseMultiplier,
    attackSpeedMultiplier
  };
}
