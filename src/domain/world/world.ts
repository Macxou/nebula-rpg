import { BIG_ZERO, bigValue, compareBigValues, multiplyBigValues } from "../combat/bigValue";
import type { BigValue } from "../combat/bigValue";
import { createRandomState, nextRandom, type RandomState } from "../random/seededRandom";

export interface BossPhaseDefinition {
  id: string;
  name: string;
  /** Enter this phase when remaining boss health reaches this percentage or lower. */
  healthThresholdPercent: number;
  enemyDamageMultiplier: number;
  attackSpeedMultiplier: number;
  /** Multiplier applied to all player and summon damage while this phase is active. */
  damageTakenMultiplier?: number;
}
export interface EnemyDefinition {
  id: string;
  name: string;
  level: number;
  rarity: "normal" | "elite" | "boss";
  health: BigValue;
  damage: BigValue;
  attacksPerSecond: number;
  experienceReward: BigValue;
  lootTableId: string;
  bossPhases?: BossPhaseDefinition[];
}
export interface ZoneDefinition {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  enemyIds: string[];
  /** Alternate enemies used for same-tier retries, not normal encounter progression. */
  enemyVariantIds?: string[];
}
export interface WorldState {
  activeZoneId: string;
  encounterIndex: number;
  unlockedZoneIds: string[];
  /** Optional active variant; omitted for ordinary progression encounters and legacy saves. */
  encounterEnemyId?: string;
  /** Persisted PRNG state used for deterministic encounter retries. Optional for legacy saves. */
  randomState?: RandomState;
  /** Optional for compatibility with existing saves; omitted means tier 1. */
  worldTier?: number;
}

function validateCatalog(zones: readonly ZoneDefinition[], enemies?: readonly EnemyDefinition[]): void {
  if (zones.length === 0) throw new Error("World requires at least one zone");
  const zoneIds = new Set<string>();
  const enemyIds = new Set<string>();
  for (const enemy of enemies ?? []) {
    if (!enemy.id.trim() || enemyIds.has(enemy.id)) throw new Error("Enemy IDs must be unique and non-empty");
    enemyIds.add(enemy.id);
    if (!enemy.name.trim() || !Number.isSafeInteger(enemy.level) || enemy.level < 1) throw new Error("Enemy name and positive level are required");
    if (enemy.rarity !== "normal" && enemy.rarity !== "elite" && enemy.rarity !== "boss") throw new Error("Invalid enemy rarity: " + enemy.id);
    if (compareBigValues(enemy.health, BIG_ZERO) <= 0 || compareBigValues(enemy.damage, BIG_ZERO) < 0 ||
        compareBigValues(enemy.experienceReward, BIG_ZERO) < 0) throw new RangeError("Enemy health must be positive; damage and experience non-negative");
    if (!Number.isFinite(enemy.attacksPerSecond) || enemy.attacksPerSecond <= 0) throw new RangeError("Enemy attack speed must be positive and finite");
    if (!enemy.lootTableId.trim()) throw new Error("Enemy loot table ID is required");
    if (enemy.bossPhases?.length && enemy.rarity !== "boss") throw new Error("Only bosses can define boss phases: " + enemy.id);
    const phaseIds = new Set<string>();
    let previousThreshold = 101;
    for (const phase of enemy.bossPhases ?? []) {
      if (!phase.id.trim() || phaseIds.has(phase.id) || !phase.name.trim()) throw new Error("Boss phase IDs and names must be unique and non-empty");
      phaseIds.add(phase.id);
      if (!Number.isFinite(phase.healthThresholdPercent) || phase.healthThresholdPercent <= 0 ||
          phase.healthThresholdPercent >= 100 || phase.healthThresholdPercent >= previousThreshold) {
        throw new RangeError("Boss phase thresholds must be strictly descending percentages between zero and one hundred");
      }
      if (!Number.isFinite(phase.enemyDamageMultiplier) || phase.enemyDamageMultiplier <= 0 ||
          !Number.isFinite(phase.attackSpeedMultiplier) || phase.attackSpeedMultiplier <= 0 ||
          (phase.damageTakenMultiplier !== undefined && (!Number.isFinite(phase.damageTakenMultiplier) || phase.damageTakenMultiplier <= 0))) {
        throw new RangeError("Boss phase multipliers must be positive and finite");
      }
      previousThreshold = phase.healthThresholdPercent;
    }
  }
  for (const zone of zones) {
    if (!zone.id.trim() || zoneIds.has(zone.id)) throw new Error("Zone IDs must be unique and non-empty");
    zoneIds.add(zone.id);
    if (!zone.name.trim() || !zone.description.trim()) throw new Error("Zone name and description are required");
    if (!Number.isSafeInteger(zone.requiredLevel) || zone.requiredLevel < 1) throw new RangeError("Zone required level must be a positive safe integer");
    if (zone.enemyIds.length === 0) throw new Error("A zone must contain at least one encounter");
    const allEnemyIds = [...zone.enemyIds, ...(zone.enemyVariantIds ?? [])];
    if (new Set(allEnemyIds).size !== allEnemyIds.length) throw new Error("A zone cannot repeat an enemy ID");
    if (enemies && allEnemyIds.some(id => !enemyIds.has(id))) throw new Error("Zone references an unknown enemy");
  }
  if (!zones.some(zone => zone.requiredLevel === 1)) throw new Error("World requires at least one level-one zone");
}

const DEFAULT_WORLD_RANDOM_SEED = 0x4e454255;

export function createWorldState(
  zones: readonly ZoneDefinition[],
  randomSeed: number = DEFAULT_WORLD_RANDOM_SEED
): WorldState {
  validateCatalog(zones);
  const firstZone = [...zones].sort((a, b) => a.requiredLevel - b.requiredLevel)[0];
  return {
    activeZoneId: firstZone.id,
    encounterIndex: 0,
    unlockedZoneIds: [firstZone.id],
    randomState: createRandomState(randomSeed),
    worldTier: 1
  };
}

export function isWorldState(
  value: unknown,
  zones: readonly ZoneDefinition[],
  enemies: readonly EnemyDefinition[]
): value is WorldState {
  try {
    validateCatalog(zones, enemies);
  } catch {
    return false;
  }
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.activeZoneId !== "string" ||
      !Number.isSafeInteger(record.encounterIndex) ||
      (record.encounterIndex as number) < 0 ||
      !Array.isArray(record.unlockedZoneIds) ||
      !record.unlockedZoneIds.every(id => typeof id === "string")) return false;
  const zone = zones.find(item => item.id === record.activeZoneId);
  const knownZoneIds = new Set(zones.map(item => item.id));
  return !!zone &&
    (record.encounterIndex as number) < zone.enemyIds.length &&
    record.unlockedZoneIds.length > 0 &&
    new Set(record.unlockedZoneIds).size === record.unlockedZoneIds.length &&
    record.unlockedZoneIds.every(id => knownZoneIds.has(id)) &&
    record.unlockedZoneIds.includes(record.activeZoneId) &&
    (record.encounterEnemyId === undefined ||
      (typeof record.encounterEnemyId === "string" &&
       (zone.enemyVariantIds ?? []).includes(record.encounterEnemyId) &&
       enemies.some(enemy => enemy.id === record.encounterEnemyId))) &&
    (record.randomState === undefined ||
      (Number.isInteger(record.randomState) &&
       (record.randomState as number) >= 0 &&
       (record.randomState as number) <= 0xffff_ffff)) &&
    (record.worldTier === undefined ||
      (Number.isSafeInteger(record.worldTier) && (record.worldTier as number) >= 1));
}

export function unlockAvailableZones(
  state: WorldState,
  characterLevel: number,
  zones: readonly ZoneDefinition[]
): WorldState {
  if (!Number.isSafeInteger(characterLevel) || characterLevel < 1) throw new RangeError("Character level must be a positive safe integer");
  const unlocked = new Set(state.unlockedZoneIds);
  for (const zone of zones) if (zone.requiredLevel <= characterLevel) unlocked.add(zone.id);
  if (!unlocked.has(state.activeZoneId)) {
    const first = [...zones].sort((a, b) => a.requiredLevel - b.requiredLevel).find(zone => unlocked.has(zone.id));
    if (!first) throw new Error("No unlocked zone is available");
    return { ...state, activeZoneId: first.id, encounterIndex: 0, encounterEnemyId: undefined, unlockedZoneIds: zones.filter(zone => unlocked.has(zone.id)).map(zone => zone.id) };
  }
  const normalized = zones.filter(zone => unlocked.has(zone.id)).map(zone => zone.id);
  return { ...state, unlockedZoneIds: normalized };
}

/**
 * One additional world tier is unlocked every ten character levels.
 * Tier 1 is available from the start; progression has no configured ceiling.
 */
export function getMaximumWorldTier(characterLevel: number): number {
  if (!Number.isSafeInteger(characterLevel) || characterLevel < 1) {
    throw new RangeError("Character level must be a positive safe integer");
  }
  return Math.floor((characterLevel - 1) / 10) + 1;
}

export function selectWorldTier(
  state: WorldState,
  worldTier: number,
  characterLevel: number
): WorldState {
  if (!Number.isSafeInteger(worldTier) || worldTier < 1) {
    throw new RangeError("World tier must be a positive safe integer");
  }
  const maximum = getMaximumWorldTier(characterLevel);
  if (worldTier > maximum) {
    throw new Error("World tier is locked: " + worldTier);
  }
  return { ...state, worldTier, encounterIndex: 0, encounterEnemyId: undefined };
}

function powerBigValue(base: BigValue, exponent: number): BigValue {
  let result = bigValue(1);
  let factor = base;
  let remaining = exponent;
  while (remaining > 0) {
    if (remaining % 2 === 1) result = multiplyBigValues(result, factor);
    remaining = Math.floor(remaining / 2);
    if (remaining > 0) factor = multiplyBigValues(factor, factor);
  }
  return result;
}

export function selectZone(
  state: WorldState,
  zoneId: string,
  characterLevel: number,
  zones: readonly ZoneDefinition[]
): WorldState {
  if (!Number.isSafeInteger(characterLevel) || characterLevel < 1) throw new RangeError("Character level must be a positive safe integer");
  const zone = zones.find(item => item.id === zoneId);
  if (!zone) throw new Error("Unknown zone: " + zoneId);
  if (zone.requiredLevel > characterLevel || !state.unlockedZoneIds.includes(zoneId)) {
    throw new Error("Zone is locked: " + zoneId);
  }
  return { ...state, activeZoneId: zoneId, encounterIndex: 0, encounterEnemyId: undefined };
}

export function advanceWorldEncounter(
  state: WorldState,
  zones: readonly ZoneDefinition[]
): WorldState {
  const zone = zones.find(item => item.id === state.activeZoneId);
  if (!zone || zone.enemyIds.length === 0) throw new Error("Active zone has no encounters");
  if (!Number.isSafeInteger(state.encounterIndex) || state.encounterIndex < 0 || state.encounterIndex >= zone.enemyIds.length) {
    throw new RangeError("Encounter index is outside the active zone");
  }
  return { ...state, encounterIndex: (state.encounterIndex + 1) % zone.enemyIds.length, encounterEnemyId: undefined };
}

export function getCurrentEnemy(
  state: WorldState,
  zones: readonly ZoneDefinition[],
  enemies: readonly EnemyDefinition[]
): EnemyDefinition {
  const zone = zones.find(item => item.id === state.activeZoneId);
  if (!zone || zone.enemyIds.length === 0) throw new Error("Active zone has no encounters");
  if (!Number.isSafeInteger(state.encounterIndex) || state.encounterIndex < 0 || state.encounterIndex >= zone.enemyIds.length) {
    throw new RangeError("Encounter index is outside the active zone");
  }
  if (!state.unlockedZoneIds.includes(zone.id)) throw new Error("Active zone is locked");
  const enemyId = state.encounterEnemyId ?? zone.enemyIds[state.encounterIndex];
  if (state.encounterEnemyId && !(zone.enemyVariantIds ?? []).includes(state.encounterEnemyId)) throw new Error("Active enemy variant does not belong to the active zone");
  const enemy = enemies.find(item => item.id === enemyId);
  if (!enemy) throw new Error("Zone references unknown enemy: " + enemyId);
  const worldTier = state.worldTier ?? 1;
  if (!Number.isSafeInteger(worldTier) || worldTier < 1) {
    throw new RangeError("World tier must be a positive safe integer");
  }
  if (worldTier === 1) return enemy;

  // Separate exponential curves preserve the challenge/reward balance while
  // BigValue exponentiation keeps the calculation logarithmic in the tier.
  const tierOffset = worldTier - 1;
  return {
    ...enemy,
    health: multiplyBigValues(enemy.health, powerBigValue(bigValue(1.45), tierOffset)),
    damage: multiplyBigValues(enemy.damage, powerBigValue(bigValue(1.25), tierOffset)),
    experienceReward: multiplyBigValues(enemy.experienceReward, powerBigValue(bigValue(1.35), tierOffset))
  };
}


/**
 * Picks a different enemy from the active zone with the same rarity.
 * The injected random source keeps the selection deterministic in tests.
 */
export function selectRandomEnemyInSameTier(
  state: WorldState,
  zones: readonly ZoneDefinition[],
  enemies: readonly EnemyDefinition[],
  random?: () => number
): WorldState {
  const current = getCurrentEnemy(state, zones, enemies);
  const zone = zones.find(item => item.id === state.activeZoneId);
  if (!zone) throw new Error("Unknown active zone: " + state.activeZoneId);
  const candidates = [...zone.enemyIds, ...(zone.enemyVariantIds ?? [])]
    .filter(id => id !== current.id)
    .filter(id => enemies.find(enemy => enemy.id === id)?.rarity === current.rarity);
  if (candidates.length === 0) {
    throw new Error("No alternate enemy exists in the active zone for tier: " + current.rarity);
  }
  const sample = random
    ? { value: random(), nextState: state.randomState }
    : nextRandom(state.randomState ?? createRandomState(DEFAULT_WORLD_RANDOM_SEED));
  const roll = sample.value;
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new RangeError("Random source must return a finite value in the [0, 1) range");
  }
  const selectedId = candidates[Math.floor(roll * candidates.length)]!;
  const nextWorldState = { ...state, randomState: sample.nextState };
  return zone.enemyIds.includes(selectedId)
    ? { ...nextWorldState, encounterIndex: zone.enemyIds.indexOf(selectedId), encounterEnemyId: undefined }
    : { ...nextWorldState, encounterEnemyId: selectedId };
}
