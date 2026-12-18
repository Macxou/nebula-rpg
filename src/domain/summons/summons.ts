import { BIG_ZERO, bigValue, compareBigValues, multiplyBigValues, type BigValue } from "../combat/bigValue";
import type { ClassId } from "../../content/classes/catalog";

export interface SummonStats {
  health: BigValue;
  damage: BigValue;
  defense: BigValue;
  attacksPerSecond: number;
}

export interface SummonDefinition {
  id: string;
  classId: ClassId;
  specializationId: string;
  name: string;
  description: string;
  baseCount: string;
  baseStats: SummonStats;
  aggroPriority: number;
  durationMs?: number;
}

export interface SummonScalingModifiers {
  additionalCount: string;
  countMultiplier: string;
  healthMultiplier: BigValue;
  damageMultiplier: BigValue;
  defenseMultiplier: BigValue;
  attackSpeedMultiplier: number;
}

export interface SummonGroup {
  instanceId: string;
  definitionId: string;
  classId: ClassId;
  count: string;
  statsPerUnit: SummonStats;
  currentHealth: BigValue;
  aggregateHealth: BigValue;
  aggroPriority: number;
  aggregateDamagePerAttack: BigValue;
  nextAttackAtMs: number;
  expiresAtMs?: number;
}

export const DEFAULT_SUMMON_SCALING: SummonScalingModifiers = {
  additionalCount: "0",
  countMultiplier: "1",
  healthMultiplier: bigValue(1),
  damageMultiplier: bigValue(1),
  defenseMultiplier: bigValue(1),
  attackSpeedMultiplier: 1
};

/** Initial summon content for every founding class; values are tuning placeholders. */
export const summonCatalog: readonly SummonDefinition[] = [
  {
    id: "astral-familiar", classId: "arcanist", specializationId: "summoning",
    name: "Familier astral", description: "Une entité astrale qui attaque en cadence avec son invocateur.",
    baseCount: "1", baseStats: { health: bigValue(120), damage: bigValue(18), defense: bigValue(5), attacksPerSecond: 1.2 }, aggroPriority: 0, durationMs: 20000
  },
  {
    id: "astral-guardian", classId: "arcanist", specializationId: "summoning",
    name: "Gardien de constellation", description: "Un protecteur astral résistant qui frappe plus lentement.",
    baseCount: "1", baseStats: { health: bigValue(260), damage: bigValue(12), defense: bigValue(18), attacksPerSecond: 0.7 }, aggroPriority: 60, durationMs: 30000
  },
  {
    id: "scout-drone", classId: "technomancer", specializationId: "drones",
    name: "Drone éclaireur", description: "Un drone rapide qui maintient une pression offensive constante.",
    baseCount: "2", baseStats: { health: bigValue(85), damage: bigValue(8), defense: bigValue(4), attacksPerSecond: 1.2 }, aggroPriority: 0, durationMs: 25000
  },
  {
    id: "siege-turret", classId: "technomancer", specializationId: "artillery",
    name: "Tourelle de siège", description: "Une tourelle lourde qui concentre ses tirs.",
    baseCount: "1", baseStats: { health: bigValue(200), damage: bigValue(38), defense: bigValue(12), attacksPerSecond: 0.5 }, aggroPriority: 0, durationMs: 30000
  },
  {
    id: "oath-sentinel", classId: "guardian", specializationId: "defense",
    name: "Sentinelle du serment", description: "Une sentinelle qui protège le groupe et riposte.",
    baseCount: "1", baseStats: { health: bigValue(320), damage: bigValue(16), defense: bigValue(25), attacksPerSecond: 0.8 }, aggroPriority: 100, durationMs: 30000
  },
  {
    id: "war-echo", classId: "guardian", specializationId: "berserker",
    name: "Écho de guerre", description: "Un avatar agressif qui convertit la rage en dégâts.",
    baseCount: "1", baseStats: { health: bigValue(170), damage: bigValue(24), defense: bigValue(10), attacksPerSecond: 0.9 }, aggroPriority: 25, durationMs: 18000
  },
  {
    id: "astral-comet", classId: "arcanist", specializationId: "destruction",
    name: "Comète astrale", description: "Un projectile vivant fragile qui concentre ses impacts sur la cible.",
    baseCount: "1", baseStats: { health: bigValue(95), damage: bigValue(42), defense: bigValue(3), attacksPerSecond: 0.65 }, aggroPriority: 0, durationMs: 16000
  },
  {
    id: "chrono-wisp", classId: "arcanist", specializationId: "control",
    name: "Feu follet chronal", description: "Une présence défensive qui maintient une pression régulière.",
    baseCount: "1", baseStats: { health: bigValue(210), damage: bigValue(13), defense: bigValue(16), attacksPerSecond: 0.8 }, aggroPriority: 30, durationMs: 26000
  },
  {
    id: "sentinel-drone", classId: "technomancer", specializationId: "support",
    name: "Drone sentinelle", description: "Un drone de soutien blindé qui détourne une partie de la pression ennemie.",
    baseCount: "1", baseStats: { health: bigValue(230), damage: bigValue(11), defense: bigValue(20), attacksPerSecond: 0.75 }, aggroPriority: 55, durationMs: 28000
  },
  {
    id: "chainbound-warden", classId: "guardian", specializationId: "control",
    name: "Gardien entravé", description: "Un protecteur lourd qui ralentit le rythme du combat par sa présence.",
    baseCount: "1", baseStats: { health: bigValue(280), damage: bigValue(14), defense: bigValue(24), attacksPerSecond: 0.65 }, aggroPriority: 85, durationMs: 30000
  }
];

function parseCount(value: string, label: string, allowZero: boolean): bigint {
  const pattern = allowZero ? /^(0|[1-9]\d*)$/ : /^[1-9]\d*$/;
  if (!pattern.test(value)) throw new RangeError(label + " must be a " + (allowZero ? "non-negative" : "positive") + " decimal integer string");
  return BigInt(value);
}

function validateMultiplier(value: BigValue, label: string, allowZero = false): void {
  if (compareBigValues(value, BIG_ZERO) < 0 || (!allowZero && compareBigValues(value, BIG_ZERO) === 0)) {
    throw new RangeError(label + " must be " + (allowZero ? "non-negative" : "positive"));
  }
}


export function combineSummonScalingModifiers(
  ...sources: readonly Partial<SummonScalingModifiers>[]
): SummonScalingModifiers {
  const result = { ...DEFAULT_SUMMON_SCALING };
  for (const source of sources) {
    if (source.additionalCount !== undefined) {
      const additional = parseCount(source.additionalCount, "Summon additionalCount", true);
      result.additionalCount = (BigInt(result.additionalCount) + additional).toString();
    }
    if (source.countMultiplier !== undefined) {
      const multiplier = parseCount(source.countMultiplier, "Summon countMultiplier", false);
      result.countMultiplier = (BigInt(result.countMultiplier) * multiplier).toString();
    }
    for (const key of ["healthMultiplier", "damageMultiplier", "defenseMultiplier"] as const) {
      const value = source[key];
      if (value === undefined) continue;
      validateMultiplier(value, "Summon " + key);
      result[key] = multiplyBigValues(result[key], value);
    }
    if (source.attackSpeedMultiplier !== undefined) {
      if (!Number.isFinite(source.attackSpeedMultiplier) || source.attackSpeedMultiplier <= 0) {
        throw new RangeError("Summon attack speed multiplier must be positive and finite");
      }
      result.attackSpeedMultiplier *= source.attackSpeedMultiplier;
      if (!Number.isFinite(result.attackSpeedMultiplier)) throw new RangeError("Summon attack speed multiplier overflow");
    }
  }
  return result;
}

function validateDefinition(definition: SummonDefinition): void {
  parseCount(definition.baseCount, "Summon baseCount", false);
  validateMultiplier(definition.baseStats.health, "Summon health");
  validateMultiplier(definition.baseStats.damage, "Summon damage", true);
  validateMultiplier(definition.baseStats.defense, "Summon defense", true);
  if (!Number.isFinite(definition.baseStats.attacksPerSecond) || definition.baseStats.attacksPerSecond <= 0) {
    throw new RangeError("Summon attacksPerSecond must be positive and finite");
  }
  if (!Number.isFinite(definition.aggroPriority) || definition.aggroPriority < 0) {
    throw new RangeError("Summon aggroPriority must be finite and non-negative");
  }
  if (definition.durationMs !== undefined && (!Number.isFinite(definition.durationMs) || definition.durationMs <= 0)) {
    throw new RangeError("Summon duration must be positive and finite");
  }
}

export function resolveSummonGroup(
  definition: SummonDefinition,
  modifiers: SummonScalingModifiers = DEFAULT_SUMMON_SCALING,
  nowMs = 0,
  instanceId = definition.id + ":0"
): SummonGroup {
  validateDefinition(definition);
  if (!Number.isFinite(nowMs) || nowMs < 0) throw new RangeError("Summon start time must be finite and non-negative");
  const baseCount = parseCount(definition.baseCount, "Summon baseCount", false);
  const additionalCount = parseCount(modifiers.additionalCount, "Summon additionalCount", true);
  const countMultiplier = parseCount(modifiers.countMultiplier, "Summon countMultiplier", false);
  const count = ((baseCount + additionalCount) * countMultiplier).toString();

  validateMultiplier(modifiers.healthMultiplier, "Summon health multiplier");
  validateMultiplier(modifiers.damageMultiplier, "Summon damage multiplier", true);
  validateMultiplier(modifiers.defenseMultiplier, "Summon defense multiplier", true);
  if (!Number.isFinite(modifiers.attackSpeedMultiplier) || modifiers.attackSpeedMultiplier <= 0) {
    throw new RangeError("Summon attack speed multiplier must be positive and finite");
  }

  const statsPerUnit: SummonStats = {
    health: multiplyBigValues(definition.baseStats.health, modifiers.healthMultiplier),
    damage: multiplyBigValues(definition.baseStats.damage, modifiers.damageMultiplier),
    defense: multiplyBigValues(definition.baseStats.defense, modifiers.defenseMultiplier),
    attacksPerSecond: definition.baseStats.attacksPerSecond * modifiers.attackSpeedMultiplier
  };
  if (!Number.isFinite(statsPerUnit.attacksPerSecond) || statsPerUnit.attacksPerSecond <= 0) {
    throw new RangeError("Summon attack speed overflow");
  }
  const expiresAtMs = definition.durationMs === undefined ? undefined : nowMs + definition.durationMs;
  if (expiresAtMs !== undefined && !Number.isFinite(expiresAtMs)) throw new RangeError("Summon expiration timestamp overflow");
  const nextAttackAtMs = nowMs + 1000 / statsPerUnit.attacksPerSecond;
  if (!Number.isFinite(nextAttackAtMs) || nextAttackAtMs <= nowMs) throw new RangeError("Summon attack schedule is below simulation time resolution");

  if (!instanceId.trim()) throw new Error("Summon instance ID is required");
  return {
    instanceId,
    definitionId: definition.id,
    classId: definition.classId,
    count,
    statsPerUnit,
    currentHealth: statsPerUnit.health,
    aggregateHealth: multiplyBigValues(statsPerUnit.health, bigValue(count)),
    aggroPriority: definition.aggroPriority,
    aggregateDamagePerAttack: multiplyBigValues(statsPerUnit.damage, bigValue(count)),
    nextAttackAtMs,
    expiresAtMs
  };
}

export function getSummonsForClasses(
  classIds: readonly ClassId[],
  definitions: readonly SummonDefinition[] = summonCatalog
): SummonDefinition[] {
  const active = new Set(classIds);
  return definitions.filter(definition => active.has(definition.classId));
}


/** Restores runtime fields added after save schema 9 without changing existing summon progress. */
export function normalizeSummonGroups(groups: readonly SummonGroup[]): SummonGroup[] {
  return groups.map(group => {
    const definition = summonCatalog.find(item => item.id === group.definitionId && item.classId === group.classId);
    if (!definition) throw new Error("Unknown saved summon definition: " + group.definitionId);
    const currentHealth = group.currentHealth ?? group.statsPerUnit.health;
    const aggroPriority = group.aggroPriority ?? definition.aggroPriority;
    if (compareBigValues(currentHealth, BIG_ZERO) <= 0 ||
        compareBigValues(currentHealth, group.statsPerUnit.health) > 0 ||
        !Number.isFinite(aggroPriority) || aggroPriority < 0) {
      throw new RangeError("Saved summon runtime state is invalid");
    }
    return { ...group, currentHealth, aggroPriority };
  });
}
