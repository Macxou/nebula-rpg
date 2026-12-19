import {
  dismantleInventoryItem,
  equipInventoryItem,
  type EquipmentLoadout
} from "../../domain/equipment/equipment";
import type { EquipmentSlot } from "../../domain/equipment/loot";
import type { GameState } from "./game";
import { applyEquipmentToCombat } from "./stats";

export function equipGameItem(state: GameState, itemId: string): GameState {
  const result = equipInventoryItem(state.inventory, state.equipment, itemId);
  if (result.kind !== "success") return state;

  const next = { ...state, equipment: result.value.loadout };
  return { ...next, combat: applyEquipmentToCombat(next, state.combat) };
}

export function unequipGameItem(state: GameState, slot: EquipmentSlot): GameState {
  if (!state.equipment[slot]) return state;

  const equipment: EquipmentLoadout = { ...state.equipment };
  delete equipment[slot];
  const next = { ...state, equipment };
  return { ...next, combat: applyEquipmentToCombat(next, state.combat) };
}

export function dismantleGameItem(state: GameState, itemId: string): GameState {
  const result = dismantleInventoryItem(state.inventory, state.equipment, state.materials, itemId);

  return result.kind === "success"
    ? { ...state, inventory: result.value.inventory, materials: result.value.materials }
    : state;
}
