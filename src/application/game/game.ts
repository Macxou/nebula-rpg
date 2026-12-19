import { bigValue, type BigValue } from "../../domain/shared/bigValue";
import { createCharacterState, type CharacterState } from "../../domain/character/character";
import { createWorldState, getCurrentEnemy, type WorldState } from "../../domain/world/world";
import { createCombatState } from "../../domain/combat/combat";
import { createEmptySalvageInventory, type EquipmentLoadout, type SalvageInventory } from "../../domain/equipment/equipment";
import type { LootItem } from "../../domain/equipment/loot";

export interface GameState {
  character: CharacterState;
  world: WorldState;
  combat: ReturnType<typeof createCombatState>;
  credits: BigValue;
  totalEnemiesDefeated: number;
  inventory: LootItem[];
  nextItemId: number;
  equipment: EquipmentLoadout;
  materials: SalvageInventory;
}

/** Creates the initial aggregate state; feature-specific mutations live in focused use-case modules. */
export function createInitialGameState(seed = 1): GameState {
  const character = createCharacterState();
  const world = createWorldState(seed);

  return {
    character,
    world,
    combat: createCombatState(character, getCurrentEnemy(world)),
    credits: bigValue(0),
    totalEnemiesDefeated: 0,
    inventory: [],
    nextItemId: 1,
    equipment: {},
    materials: createEmptySalvageInventory()
  };
}

// Compatibility facade: existing consumers keep a stable import path.
export {
  equipGameItem,
  unequipGameItem,
  dismantleGameItem
} from "./equipment";
export {
  startTurnBasedEncounter,
  syncTurnBasedCombatState,
  rewardTurnBasedVictory,
  resolveGameTurn
} from "./combat";
export type {
  GameCombatAction,
  GameCombatState,
  GameTurnResult
} from "./combat";
export {
  selectGameZone,
  selectGameWorldTier,
  reviveGame,
  maximumWorldTier
} from "./world";
