import type { BigValue } from "../combat/bigValue";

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
}
export interface ZoneDefinition {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  enemyIds: string[];
}
export interface WorldState {
  activeZoneId: string;
  encounterIndex: number;
  unlockedZoneIds: string[];
}

export function createWorldState(zones: readonly ZoneDefinition[]): WorldState {
  const firstZone = zones.find(zone => zone.requiredLevel <= 1);
  if (!firstZone) throw new Error("World requires at least one level-one zone");
  return { activeZoneId: firstZone.id, encounterIndex: 0, unlockedZoneIds: [firstZone.id] };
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
    const first = zones.find(zone => unlocked.has(zone.id));
    if (!first) throw new Error("No unlocked zone is available");
    return { ...state, activeZoneId: first.id, encounterIndex: 0, unlockedZoneIds: [...unlocked] };
  }
  const normalized = zones.filter(zone => unlocked.has(zone.id)).map(zone => zone.id);
  return { ...state, unlockedZoneIds: normalized };
}

export function selectZone(
  state: WorldState,
  zoneId: string,
  characterLevel: number,
  zones: readonly ZoneDefinition[]
): WorldState {
  const zone = zones.find(item => item.id === zoneId);
  if (!zone) throw new Error("Unknown zone: " + zoneId);
  if (zone.requiredLevel > characterLevel || !state.unlockedZoneIds.includes(zoneId)) {
    throw new Error("Zone is locked: " + zoneId);
  }
  return { ...state, activeZoneId: zoneId, encounterIndex: 0 };
}

export function advanceWorldEncounter(
  state: WorldState,
  zones: readonly ZoneDefinition[]
): WorldState {
  const zone = zones.find(item => item.id === state.activeZoneId);
  if (!zone || zone.enemyIds.length === 0) throw new Error("Active zone has no encounters");
  return { ...state, encounterIndex: (state.encounterIndex + 1) % zone.enemyIds.length };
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
  const enemyId = zone.enemyIds[state.encounterIndex];
  const enemy = enemies.find(item => item.id === enemyId);
  if (!enemy) throw new Error("Zone references unknown enemy: " + enemyId);
  return enemy;
}
