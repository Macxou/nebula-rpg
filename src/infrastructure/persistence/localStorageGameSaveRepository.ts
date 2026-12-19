import type { GameState } from "../../application/game/game";
import type { GameSaveLoadResult, GameSaveRepository, PersistedGameSave } from "../../application/persistence/gameSaveRepository";
import { createEmptySalvageInventory } from "../../domain/equipment/equipment";
import { createExplorationState, EXPLORATION_AREAS } from "../../domain/world/exploration";

export const GAME_SAVE_STORAGE_KEY = "nebula-rpg.game-save";
export const GAME_SAVE_VERSION = 4 as const;
type StoragePort = Pick<Storage, "getItem" | "setItem">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function isBigValue(value: unknown): boolean {
  return isRecord(value) && isFiniteNonNegative(value.mantissa) && Number.isSafeInteger(value.exponent);
}
function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function isLootItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const slots = ["mainHand", "offHand", "head", "chest", "gloves", "legs", "boots", "amulet", "ring1", "ring2", "artifact", "relic"];
  const rarities = ["common", "uncommon", "rare", "epic", "legendary", "mythic", "divine"];
  return typeof value.id === "string" && value.id.length > 0 && typeof value.name === "string" && value.name.length > 0
    && slots.includes(String(value.slot)) && rarities.includes(String(value.rarity))
    && Number.isSafeInteger(value.itemLevel) && (value.itemLevel as number) >= 1
    && isBigValue(value.attackBonus) && isBigValue(value.healthBonus);
}
function isGameState(value: unknown, version: 1 | 2 | 3 | 4): value is GameState {
  if (!isRecord(value)) return false;
  const character = value.character;
  const world = value.world;
  const combat = value.combat;
  if (!isRecord(character) || !isRecord(world) || !isRecord(combat)) return false;
  const validClasses = ["arcanist", "technomancer", "guardian"];
  if (!Number.isSafeInteger(character.level) || (character.level as number) < 1
    || !isBigValue(character.experience) || !validClasses.includes(String(character.activeClassId))
    || !Array.isArray(character.unlockedClassIds) || !character.unlockedClassIds.every((id) => validClasses.includes(String(id)))) return false;
  if (typeof world.activeZoneId !== "string" || !isStringArray(world.unlockedZoneIds)
    || !Number.isSafeInteger(world.worldTier) || (world.worldTier as number) < 1
    || !Number.isSafeInteger(world.encounterIndex) || (world.encounterIndex as number) < 0
    || !Number.isSafeInteger(world.randomState) || (world.randomState as number) < 0 || (world.randomState as number) > 0xffff_ffff) return false;
  const bigValueFields = ["playerHp", "playerMaxHp", "playerDamage", "playerRegenerationPerSecond", "enemyHp", "enemyMaxHp", "enemyDamage"];
  if (!bigValueFields.every((field) => isBigValue(combat[field]))) return false;
  const numberFields = ["elapsedMs", "playerAttacksPerSecond", "enemyAttacksPerSecond", "nextPlayerAttackAtMs", "nextEnemyAttackAtMs"];
  if (!numberFields.every((field) => isFiniteNonNegative(combat[field]))) return false;
  if (typeof combat.enemyId !== "string" || typeof combat.enemyDefeated !== "boolean" || typeof combat.playerDefeated !== "boolean"
    || (combat.playerAttacksPerSecond as number) <= 0 || (combat.enemyAttacksPerSecond as number) <= 0) return false;
  const validCore = isBigValue(value.credits) && Number.isSafeInteger(value.totalEnemiesDefeated) && (value.totalEnemiesDefeated as number) >= 0;
  if (!validCore) return false;
  if (version === 1) return true;
  const hasInventory = Array.isArray(value.inventory)
    && value.inventory.every(isLootItem)
    && new Set(value.inventory.map(item => (item as { id: string }).id)).size === value.inventory.length
    && Number.isSafeInteger(value.nextItemId)
    && (value.nextItemId as number) >= 1;
  if (!hasInventory) return false;
  const inventory = value.inventory as Array<{ id: string; slot: string }>;
  const generatedIds = inventory.map(item => /^item-(\d+)$/.exec(item.id)).filter((match): match is RegExpExecArray => match !== null);
  const highestGeneratedId = generatedIds.reduce((highest, match) => Math.max(highest, Number(match[1])), 0);
  if ((value.nextItemId as number) <= highestGeneratedId) return false;
  if (version === 2) return true;

  const slots = ["mainHand", "offHand", "head", "chest", "gloves", "legs", "boots", "amulet", "ring1", "ring2", "artifact", "relic"];
  const equipment = value.equipment;
  if (!isRecord(equipment)) return false;
  const equippedIds = Object.values(equipment);
  if (new Set(equippedIds).size !== equippedIds.length) return false;
  for (const [slot, id] of Object.entries(equipment)) {
    if (!slots.includes(slot) || typeof id !== "string") return false;
    if (!inventory.some(item => item.id === id && item.slot === slot)) return false;
  }
  const materials = value.materials;
  if (!isRecord(materials)
    || !["scrap", "arcaneDust", "primalCore"].every(key => Number.isSafeInteger(materials[key]) && (materials[key] as number) >= 0)) return false;
  if (version === 3) return true;
  const exploration = value.exploration;
  if (!isRecord(exploration)
    || !EXPLORATION_AREAS.includes(exploration.areaId as typeof EXPLORATION_AREAS[number])
    || !isRecord(exploration.position)
    || !Number.isFinite(exploration.position.x)
    || !Number.isFinite(exploration.position.y)
    || !isRecord(exploration.positions)) return false;
  const positions = exploration.positions;
  return EXPLORATION_AREAS.every(area => {
    const position = positions[area];
    return isRecord(position) && Number.isFinite(position.x) && Number.isFinite(position.y);
  });
}

export class LocalStorageGameSaveRepository implements GameSaveRepository {
  constructor(private readonly storage: StoragePort) {}
  load(): GameSaveLoadResult {
    let serialized: string | null;
    try { serialized = this.storage.getItem(GAME_SAVE_STORAGE_KEY); }
    catch { return { kind: "unavailable", reason: "Le stockage local est inaccessible." }; }
    if (serialized === null) return { kind: "empty" };
    let parsed: unknown;
    try { parsed = JSON.parse(serialized); }
    catch { return { kind: "invalid", reason: "Le fichier de sauvegarde n'est pas un JSON valide." }; }
    if (!isRecord(parsed)) {
      return { kind: "invalid", reason: "La structure de sauvegarde est invalide." };
    }
    if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3 && parsed.version !== GAME_SAVE_VERSION) {
      return { kind: "invalid", reason: "Cette version de sauvegarde n'est pas prise en charge." };
    }
    if (!Number.isSafeInteger(parsed.savedAt) || (parsed.savedAt as number) < 0) {
      return { kind: "invalid", reason: "La structure de sauvegarde est invalide." };
    }

    if (parsed.version === 1 && isGameState(parsed.game, 1)) {
      const legacyGame = parsed.game as GameState;
      const migrated: GameState = {
        ...legacyGame,
        world: { ...legacyGame.world, unlockedZoneIds: [...new Set([...legacyGame.world.unlockedZoneIds, "wild-marches"])] },
        inventory: [], nextItemId: 1, equipment: {}, materials: createEmptySalvageInventory(),
        exploration: createExplorationState()
      };
      return { kind: "loaded", save: { version: GAME_SAVE_VERSION, savedAt: parsed.savedAt as number, game: migrated } };
    }
    if (parsed.version === 2 && isGameState(parsed.game, 2)) {
      const legacyGame = parsed.game as GameState;
      const migrated: GameState = {
        ...legacyGame,
        world: { ...legacyGame.world, unlockedZoneIds: [...new Set([...legacyGame.world.unlockedZoneIds, "wild-marches"])] },
        equipment: {}, materials: createEmptySalvageInventory(), exploration: createExplorationState()
      };
      return { kind: "loaded", save: { version: GAME_SAVE_VERSION, savedAt: parsed.savedAt as number, game: migrated } };
    }
    if (parsed.version === 3 && isGameState(parsed.game, 3)) {
      const legacyGame = parsed.game as GameState;
      const migrated: GameState = {
        ...legacyGame,
        world: { ...legacyGame.world, unlockedZoneIds: [...new Set([...legacyGame.world.unlockedZoneIds, "wild-marches"])] },
        exploration: createExplorationState()
      };
      return { kind: "loaded", save: { version: GAME_SAVE_VERSION, savedAt: parsed.savedAt as number, game: migrated } };
    }
    if (parsed.version !== GAME_SAVE_VERSION || !isGameState(parsed.game, 4)) {
      return { kind: "invalid", reason: "Cette version ou structure de sauvegarde n'est pas prise en charge." };
    }
    return { kind: "loaded", save: parsed as unknown as PersistedGameSave };
  }
  save(game: GameState, savedAt: number): void {
    if (!Number.isSafeInteger(savedAt) || savedAt < 0) throw new RangeError("Save timestamp must be a non-negative safe integer");
    const save: PersistedGameSave = { version: GAME_SAVE_VERSION, savedAt, game };
    this.storage.setItem(GAME_SAVE_STORAGE_KEY, JSON.stringify(save));
  }
}
