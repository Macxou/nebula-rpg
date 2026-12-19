import { getMaximumWorldTier, getCurrentEnemy, selectWorldTier, selectZone } from "../../domain/world/world";
import { reviveCombat } from "../../domain/combat/combat";
import type { GameState } from "./game";
import { applyEquipmentToCombat, createEquippedCombat } from "./stats";

export function selectGameZone(state: GameState, zoneId: string): GameState {
  const world = selectZone(state.world, zoneId, state.character);
  return {
    ...state,
    world,
    combat: createEquippedCombat(state, state.character, getCurrentEnemy(world), state.combat.playerHp)
  };
}

export function selectGameWorldTier(state: GameState, worldTier: number): GameState {
  const world = selectWorldTier(state.world, worldTier, state.character.level);
  return {
    ...state,
    world,
    combat: createEquippedCombat(state, state.character, getCurrentEnemy(world), state.combat.playerHp)
  };
}

export function reviveGame(state: GameState): GameState {
  if (!state.combat.playerDefeated) return state;

  return {
    ...state,
    combat: applyEquipmentToCombat(
      state,
      reviveCombat(state.character, getCurrentEnemy(state.world))
    )
  };
}

export function maximumWorldTier(state: GameState): number {
  return getMaximumWorldTier(state.character.level);
}
