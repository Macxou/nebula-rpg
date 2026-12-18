import type { GameState } from "../../application/game/game";
import type { GameSaveLoadResult, GameSaveRepository, PersistedGameSave } from "../../application/persistence/gameSaveRepository";

export const GAME_SAVE_STORAGE_KEY = "nebula-rpg.game-save";
export const GAME_SAVE_VERSION = 1 as const;

type StoragePort = Pick<Storage, "getItem" | "setItem">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isBigValue(value: unknown): boolean {
  return isRecord(value)
    && isFiniteNonNegative(value.mantissa)
    && Number.isSafeInteger(value.exponent);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const character = value.character;
  const world = value.world;
  const combat = value.combat;

  if (!isRecord(character) || !isRecord(world) || !isRecord(combat)) return false;

  const validClasses = ["arcanist", "technomancer", "guardian"];
  if (
    !Number.isSafeInteger(character.level) || (character.level as number) < 1
    || !isBigValue(character.experience)
    || !validClasses.includes(String(character.activeClassId))
    || !Array.isArray(character.unlockedClassIds)
    || !character.unlockedClassIds.every((id) => validClasses.includes(String(id)))
  ) return false;

  if (
    typeof world.activeZoneId !== "string"
    || !isStringArray(world.unlockedZoneIds)
    || !Number.isSafeInteger(world.worldTier) || (world.worldTier as number) < 1
    || !Number.isSafeInteger(world.encounterIndex) || (world.encounterIndex as number) < 0
    || !Number.isSafeInteger(world.randomState) || (world.randomState as number) < 0 || (world.randomState as number) > 0xffff_ffff
  ) return false;

  const bigValueFields = [
    "playerHp", "playerMaxHp", "playerDamage", "playerRegenerationPerSecond",
    "enemyHp", "enemyMaxHp", "enemyDamage"
  ];
  if (!bigValueFields.every((field) => isBigValue(combat[field]))) return false;

  const numberFields = [
    "elapsedMs", "playerAttacksPerSecond", "enemyAttacksPerSecond",
    "nextPlayerAttackAtMs", "nextEnemyAttackAtMs"
  ];
  if (!numberFields.every((field) => isFiniteNonNegative(combat[field]))) return false;
  if (
    typeof combat.enemyId !== "string"
    || typeof combat.enemyDefeated !== "boolean"
    || typeof combat.playerDefeated !== "boolean"
    || (combat.playerAttacksPerSecond as number) <= 0
    || (combat.enemyAttacksPerSecond as number) <= 0
  ) return false;

  return isBigValue(value.credits)
    && Number.isSafeInteger(value.totalEnemiesDefeated)
    && (value.totalEnemiesDefeated as number) >= 0;
}

export class LocalStorageGameSaveRepository implements GameSaveRepository {
  constructor(private readonly storage: StoragePort) {}

  load(): GameSaveLoadResult {
    let serialized: string | null;
    try {
      serialized = this.storage.getItem(GAME_SAVE_STORAGE_KEY);
    } catch {
      return { kind: "unavailable", reason: "Le stockage local est inaccessible." };
    }

    if (serialized === null) return { kind: "empty" };

    let parsed: unknown;
    try {
      parsed = JSON.parse(serialized);
    } catch {
      return { kind: "invalid", reason: "Le fichier de sauvegarde n'est pas un JSON valide." };
    }

    if (!isRecord(parsed) || parsed.version !== GAME_SAVE_VERSION) {
      return { kind: "invalid", reason: "Cette version de sauvegarde n'est pas prise en charge." };
    }
    if (!Number.isSafeInteger(parsed.savedAt) || !isGameState(parsed.game)) {
      return { kind: "invalid", reason: "La structure de sauvegarde est invalide." };
    }

    return { kind: "loaded", save: parsed as unknown as PersistedGameSave };
  }

  save(game: GameState, savedAt: number): void {
    if (!Number.isSafeInteger(savedAt) || savedAt < 0) {
      throw new RangeError("Save timestamp must be a non-negative safe integer");
    }

    const save: PersistedGameSave = { version: GAME_SAVE_VERSION, savedAt, game };
    this.storage.setItem(GAME_SAVE_STORAGE_KEY, JSON.stringify(save));
  }
}
