import type { CharacterState } from "./character";
import type { ClassId, ClassDefinition } from "../../content/classes/catalog";
import { classCatalog } from "../../content/classes/catalog";
import { DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS, type CombatSpecializationModifiers } from "../skills/skillCombat";

export interface ClassSynergyDefinition {
  id: string;
  classIds: readonly [ClassId, ClassId];
  name: string;
  description: string;
  modifiers: Partial<CombatSpecializationModifiers>;
}

/** Initial synergy tuning; balance these values with long-run simulations before release. */
export const classSynergyCatalog: readonly ClassSynergyDefinition[] = [
  { id: "astral-overclock", classIds: ["arcanist", "technomancer"], name: "Surcharge astrale", description: "La technologie canalise l’énergie astrale pour accélérer les compétences.", modifiers: { skillDamageMultiplier: 1.08, resourceRegenerationMultiplier: 1.08, cooldownMultiplier: 0.96 } },
  { id: "astral-bulwark", classIds: ["arcanist", "guardian"], name: "Rempart éthéré", description: "La magie renforce les protections tandis que le Gardien absorbe la pression.", modifiers: { shieldStrengthMultiplier: 1.15, enemyDamageMultiplier: 0.92 } },
  { id: "war-machine", classIds: ["technomancer", "guardian"], name: "Machine de guerre", description: "Le Gardien protège les systèmes d’armes pour soutenir leur cadence.", modifiers: { skillDamageMultiplier: 1.05, resourceRegenerationMultiplier: 1.1, cooldownMultiplier: 0.97 } }
];

export interface BuildClassModifierResult { modifiers: CombatSpecializationModifiers; activeSynergies: ClassSynergyDefinition[]; }

/** Combines all active class specializations and each matching pair synergy exactly once. */
export function getBuildClassModifiers(character: CharacterState, buildId: string, definitions: readonly ClassDefinition[] = classCatalog, synergies: readonly ClassSynergyDefinition[] = classSynergyCatalog): BuildClassModifierResult {
  const build = character.builds[buildId];
  if (!build) throw new Error("Unknown build: " + buildId);
  if (build.classIds.length === 0 || new Set(build.classIds).size !== build.classIds.length) throw new Error("Build must contain distinct active classes");
  const result = { ...DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS };
  for (const classId of build.classIds) {
    if (!character.unlockedClassIds.includes(classId)) throw new Error("Class is locked: " + classId);
    const definition = definitions.find(item => item.id === classId);
    if (!definition) throw new Error("Unknown class: " + classId);
    const specializationId = character.classProgress[classId]?.activeSpecializationId;
    if (!specializationId) continue;
    const specialization = definition.specializations.find(item => item.id === specializationId);
    if (!specialization) throw new Error("Unknown active specialization: " + specializationId);
    multiplyModifiers(result, specialization.combatModifiers);
  }
  const activeSynergies = synergies.filter(synergy => synergy.classIds.every(classId =>
    build.classIds.includes(classId) && Boolean(character.classProgress[classId]?.activeSpecializationId)
  ));
  for (const synergy of activeSynergies) multiplyModifiers(result, synergy.modifiers);
  return { modifiers: result, activeSynergies };
}

function multiplyModifiers(target: CombatSpecializationModifiers, source: Partial<CombatSpecializationModifiers>): void {
  for (const key of Object.keys(source) as (keyof CombatSpecializationModifiers)[]) {
    const multiplier = source[key];
    if (multiplier === undefined) continue;
    if (!Number.isFinite(multiplier) || multiplier <= 0) throw new RangeError("Class modifier must be positive and finite");
    const combined = target[key] * multiplier;
    if (!Number.isFinite(combined) || combined <= 0) throw new RangeError("Combined class modifier overflow");
    target[key] = combined;
  }
}
