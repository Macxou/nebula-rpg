import { bigValue, multiplyBigValues, type BigValue } from "../shared/bigValue";
import type { CharacterState } from "../character/character";

export interface EnemyDefinition {
  id: string;
  name: string;
  level: number;
  rarity: "normal" | "elite" | "boss";
  health: BigValue;
  damage: BigValue;
  attacksPerSecond: number;
  experienceReward: BigValue;
  creditsReward: BigValue;
}
export interface ZoneDefinition {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  enemyIds: readonly string[];
}
export interface WorldState {
  activeZoneId: string;
  unlockedZoneIds: string[];
  worldTier: number;
  encounterIndex: number;
  randomState: number;
}

export const enemyCatalog: readonly EnemyDefinition[] = [
  { id: "sanctuary-scout", name: "Éclaireur du sanctuaire", level: 1, rarity: "normal", health: bigValue(240), damage: bigValue(8), attacksPerSecond: 0.5, experienceReward: bigValue(25), creditsReward: bigValue(5) },
  { id: "astral-wraith", name: "Spectre astral", level: 2, rarity: "normal", health: bigValue(420), damage: bigValue(12), attacksPerSecond: 0.55, experienceReward: bigValue(45), creditsReward: bigValue(7) },
  { id: "fractured-sentinel", name: "Sentinelle fracturée", level: 3, rarity: "elite", health: bigValue(700), damage: bigValue(16), attacksPerSecond: 0.55, experienceReward: bigValue(75), creditsReward: bigValue(10) },
  { id: "sanctuary-vanguard", name: "Avant-garde du sanctuaire", level: 3, rarity: "elite", health: bigValue(760), damage: bigValue(15), attacksPerSecond: 0.6, experienceReward: bigValue(80), creditsReward: bigValue(10) },
  { id: "sanctuary-warden", name: "Gardien du sanctuaire", level: 4, rarity: "boss", health: bigValue(1300), damage: bigValue(22), attacksPerSecond: 0.3, experienceReward: bigValue(110), creditsReward: bigValue(20) },
  { id: "marches-stalker", name: "Rôdeur des Marches", level: 1, rarity: "normal", health: bigValue(280), damage: bigValue(9), attacksPerSecond: 0.55, experienceReward: bigValue(28), creditsReward: bigValue(6) },
  { id: "marches-spore", name: "Spore des hautes herbes", level: 2, rarity: "normal", health: bigValue(390), damage: bigValue(11), attacksPerSecond: 0.5, experienceReward: bigValue(40), creditsReward: bigValue(7) },
  { id: "marches-sentinel", name: "Sentinelle des Marches", level: 3, rarity: "elite", health: bigValue(680), damage: bigValue(15), attacksPerSecond: 0.45, experienceReward: bigValue(72), creditsReward: bigValue(11) },
  { id: "thorn-stalker", name: "Traqueur d'épines", level: 5, rarity: "normal", health: bigValue(900), damage: bigValue(15), attacksPerSecond: 0.7, experienceReward: bigValue(110), creditsReward: bigValue(14) },
  { id: "crystal-spore", name: "Spore cristalline", level: 5, rarity: "normal", health: bigValue(1000), damage: bigValue(14), attacksPerSecond: 0.75, experienceReward: bigValue(115), creditsReward: bigValue(14) },
  { id: "crystal-hunter", name: "Chasseur cristallin", level: 6, rarity: "elite", health: bigValue(1250), damage: bigValue(18), attacksPerSecond: 0.75, experienceReward: bigValue(145), creditsReward: bigValue(18) },
  { id: "verdant-reaper", name: "Faucheur verdoyant", level: 6, rarity: "elite", health: bigValue(1350), damage: bigValue(17), attacksPerSecond: 0.8, experienceReward: bigValue(155), creditsReward: bigValue(18) },
  { id: "garden-colossus", name: "Colosse des jardins", level: 7, rarity: "boss", health: bigValue(2200), damage: bigValue(24), attacksPerSecond: 0.35, experienceReward: bigValue(260), creditsReward: bigValue(30) },
  { id: "void-forger", name: "Forgeron du Néant", level: 10, rarity: "normal", health: bigValue(1500), damage: bigValue(22), attacksPerSecond: 0.8, experienceReward: bigValue(320), creditsReward: bigValue(24) },
  { id: "void-harvester", name: "Moissonneur du Néant", level: 10, rarity: "normal", health: bigValue(1650), damage: bigValue(20), attacksPerSecond: 0.85, experienceReward: bigValue(335), creditsReward: bigValue(24) },
  { id: "rift-guardian", name: "Gardien de la faille", level: 12, rarity: "elite", health: bigValue(2100), damage: bigValue(25), attacksPerSecond: 0.9, experienceReward: bigValue(460), creditsReward: bigValue(30) },
  { id: "rift-executioner", name: "Exécuteur de la faille", level: 12, rarity: "elite", health: bigValue(2300), damage: bigValue(23), attacksPerSecond: 0.95, experienceReward: bigValue(480), creditsReward: bigValue(30) },
  { id: "abyssal-engine", name: "Moteur abyssal", level: 15, rarity: "boss", health: bigValue(3500), damage: bigValue(30), attacksPerSecond: 0.3, experienceReward: bigValue(850), creditsReward: bigValue(50) }
];

export const zoneCatalog: readonly ZoneDefinition[] = [
  { id: "forgotten-sanctuary", name: "Sanctuaire oublié", description: "Les premières traces d'une civilisation astrale.", requiredLevel: 1, enemyIds: ["sanctuary-scout", "astral-wraith", "fractured-sentinel", "sanctuary-vanguard", "sanctuary-warden"] },
  { id: "wild-marches", name: "Marches sauvages", description: "Une région frontalière où rôdent des créatures inconnues.", requiredLevel: 1, enemyIds: ["marches-stalker", "marches-spore", "marches-sentinel"] },
  { id: "fractured-gardens", name: "Jardins fracturés", description: "Une végétation cristalline a dévoré les anciennes ruines.", requiredLevel: 5, enemyIds: ["thorn-stalker", "crystal-spore", "crystal-hunter", "verdant-reaper", "garden-colossus"] },
  { id: "void-forge", name: "Forge du Néant", description: "Une forge dimensionnelle maintient la faille ouverte.", requiredLevel: 10, enemyIds: ["void-forger", "void-harvester", "rift-guardian", "rift-executioner", "abyssal-engine"] }
];

export function createWorldState(seed: number): WorldState {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new RangeError("World seed must be an unsigned 32-bit integer");
  return { activeZoneId: zoneCatalog[0].id, unlockedZoneIds: [zoneCatalog[0].id, "wild-marches"], worldTier: 1, encounterIndex: 0, randomState: seed };
}

export function getMaximumWorldTier(characterLevel: number): number {
  if (!Number.isSafeInteger(characterLevel) || characterLevel < 1) throw new RangeError("Character level must be a positive safe integer");
  return Math.floor((characterLevel - 1) / 10) + 1;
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

export function scaleEnemyForTier(enemy: EnemyDefinition, worldTier: number): EnemyDefinition {
  if (!Number.isSafeInteger(worldTier) || worldTier < 1) throw new RangeError("World tier must be a positive safe integer");
  const offset = worldTier - 1;
  if (offset === 0) return enemy;
  return {
    ...enemy,
    health: multiplyBigValues(enemy.health, powerBigValue(bigValue("1.25"), offset)),
    damage: multiplyBigValues(enemy.damage, powerBigValue(bigValue("1.1"), offset)),
    experienceReward: multiplyBigValues(enemy.experienceReward, powerBigValue(bigValue("1.35"), offset)),
    creditsReward: multiplyBigValues(enemy.creditsReward, powerBigValue(bigValue("1.2"), offset))
  };
}

export function getZone(zoneId: string): ZoneDefinition {
  const zone = zoneCatalog.find(item => item.id === zoneId);
  if (!zone) throw new Error("Unknown zone: " + zoneId);
  return zone;
}
export function getCurrentEnemy(world: WorldState): EnemyDefinition {
  const zone = getZone(world.activeZoneId);
  const enemyId = zone.enemyIds[world.encounterIndex % zone.enemyIds.length];
  const enemy = enemyCatalog.find(item => item.id === enemyId);
  if (!enemy) throw new Error("Zone references unknown enemy: " + enemyId);
  return scaleEnemyForTier(enemy, world.worldTier);
}
export function unlockAvailableZones(world: WorldState, characterLevel: number): WorldState {
  const unlocked = new Set(world.unlockedZoneIds);
  for (const zone of zoneCatalog) if (characterLevel >= zone.requiredLevel) unlocked.add(zone.id);
  return { ...world, unlockedZoneIds: zoneCatalog.filter(zone => unlocked.has(zone.id)).map(zone => zone.id) };
}
export function selectZone(world: WorldState, zoneId: string, character: CharacterState): WorldState {
  const zone = getZone(zoneId);
  if (!world.unlockedZoneIds.includes(zoneId) || character.level < zone.requiredLevel) throw new Error("Zone is locked: " + zoneId);
  return { ...world, activeZoneId: zoneId, encounterIndex: 0 };
}
export function selectWorldTier(world: WorldState, worldTier: number, characterLevel: number): WorldState {
  if (!Number.isSafeInteger(worldTier) || worldTier < 1) throw new RangeError("World tier must be a positive safe integer");
  if (worldTier > getMaximumWorldTier(characterLevel)) throw new Error("World tier is locked: " + worldTier);
  return { ...world, worldTier, encounterIndex: 0 };
}
export function advanceWorldEncounter(world: WorldState): WorldState {
  const zone = getZone(world.activeZoneId);
  return { ...world, encounterIndex: (world.encounterIndex + 1) % zone.enemyIds.length };
}
