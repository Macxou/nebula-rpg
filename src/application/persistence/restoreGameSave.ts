import { type CombatState } from "../../domain/combat/combat";
import { unlockAvailableClasses, unlockAvailableSpecializations, type CharacterState } from "../../domain/character/character";
import { createStarterEquipmentState } from "../../content/items/catalog";
import { createLootState, type LootState } from "../../domain/loot/loot";
import { createSkillCombatState, ensureSkillCombatResources, type SkillCombatState } from "../../domain/skills/skillCombat";
import { applyEquipmentStatsToCombat } from "../equipment/applyEquipmentStatsToCombat";
import { levelForExperience } from "../../domain/progression/experience";
import { unlockAvailableZones, type WorldState } from "../../domain/world/world";
import { zoneCatalog } from "../../content/world/zones";
import {
  isLegacyGameSaveState,
  isEquipmentGameSaveState,
  isLootGameSaveState,
  isPreviousGameSaveState,
  isSkillGameSaveState,
  isWorldGameSaveState,
  isGameSaveState,
  migrateLegacyCombat
} from "../../infrastructure/persistence/gameSaveValidation";
import { type EquipmentState } from "../../domain/equipment/equipment";

export interface StoredGameSave {
  schemaVersion: number;
  savedAt: number;
  state: unknown;
}

export interface GameSaveSnapshot {
  combat: CombatState;
  character: CharacterState;
  inventory: EquipmentState;
  loot: LootState;
  skillCombat: SkillCombatState;
  world: WorldState;
  offlineElapsedMs: number;
}

export interface GameSaveDefaults {
  combat: CombatState;
  character: CharacterState;
  inventory: EquipmentState;
  loot: LootState;
  skillCombat: SkillCombatState;
  world: WorldState;
}

function restoreCharacter(character: CharacterState): CharacterState {
  return unlockAvailableSpecializations(unlockAvailableClasses({
    ...character,
    level: levelForExperience(character.experience)
  }));
}

function usesCurrentSchema(schemaVersion: number): boolean {
  return schemaVersion >= 7 && schemaVersion <= 10;
}

/** Restores a persisted save without depending on React or a storage implementation. */
export function restoreGameSave(
  envelope: StoredGameSave | null,
  defaults: GameSaveDefaults,
  nowMs: number
): GameSaveSnapshot {
  let combat = defaults.combat;
  let character = defaults.character;
  let inventory = defaults.inventory;
  let loot = defaults.loot;
  let skillCombat = defaults.skillCombat;
  let world = defaults.world;

  if (envelope?.schemaVersion === 1 && isLegacyGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = createStarterEquipmentState();
    combat = applyEquipmentStatsToCombat(
      migrateLegacyCombat(state.combat),
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    loot = createLootState();
    skillCombat = createSkillCombatState(0.625, character.unlockedClassIds);
  } else if (envelope?.schemaVersion === 2 && isEquipmentGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    combat = applyEquipmentStatsToCombat(
      migrateLegacyCombat(state.combat),
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    loot = createLootState();
    skillCombat = createSkillCombatState(0.625, character.unlockedClassIds);
  } else if (envelope?.schemaVersion === 3 && isLootGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    loot = state.loot;
    combat = applyEquipmentStatsToCombat(
      migrateLegacyCombat(state.combat),
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    skillCombat = createSkillCombatState(0.625, character.unlockedClassIds);
  } else if (envelope?.schemaVersion === 4 && isPreviousGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    loot = state.loot;
    combat = applyEquipmentStatsToCombat(
      state.combat,
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    skillCombat = createSkillCombatState(0.625, character.unlockedClassIds);
  } else if (envelope?.schemaVersion === 5 && isSkillGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    loot = state.loot;
    combat = applyEquipmentStatsToCombat(
      state.combat,
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    skillCombat = state.skillCombat;
  } else if (envelope?.schemaVersion === 6 && isWorldGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    loot = state.loot;
    combat = applyEquipmentStatsToCombat(
      state.combat,
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    skillCombat = state.skillCombat;
    world = state.world;
  } else if (envelope && usesCurrentSchema(envelope.schemaVersion) && isGameSaveState(envelope.state)) {
    const state = envelope.state;
    character = restoreCharacter(state.character);
    inventory = state.inventory;
    loot = state.loot;
    combat = applyEquipmentStatsToCombat(
      state.combat,
      inventory,
      character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
    );
    skillCombat = ensureSkillCombatResources(state.skillCombat, character.unlockedClassIds);
    world = state.world;
  }

  character = unlockAvailableSpecializations(character);
  world = unlockAvailableZones(world, character.level, zoneCatalog);

  const storedPendingOfflineMs = envelope && usesCurrentSchema(envelope.schemaVersion) &&
    isGameSaveState(envelope.state)
    ? envelope.state.pendingOfflineMs
    : 0;
  const elapsedSinceSaveMs = envelope ? Math.max(0, nowMs - envelope.savedAt) : 0;

  return {
    combat,
    character,
    inventory,
    loot,
    skillCombat,
    world,
    offlineElapsedMs: storedPendingOfflineMs + elapsedSinceSaveMs
  };
}
