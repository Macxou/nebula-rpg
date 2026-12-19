import {
  addBigValues,
  minBigValues,
  type BigValue
} from "../../domain/shared/bigValue";
import { getPlayerStats, type CharacterState } from "../../domain/character/character";
import { createCombatState } from "../../domain/combat/combat";
import { getCurrentEnemy } from "../../domain/world/world";
import { getEquipmentBonuses } from "../../domain/equipment/equipment";
import type { GameState } from "./game";

export function applyEquipmentToCombat(
  state: GameState,
  combat: GameState["combat"]
): GameState["combat"] {
  const base = getPlayerStats(state.character.level);
  const bonus = getEquipmentBonuses(state.inventory, state.equipment);
  const maxHealth = addBigValues(base.maxHealth, bonus.health);

  return {
    ...combat,
    playerHp: minBigValues(combat.playerHp, maxHealth),
    playerMaxHp: maxHealth,
    playerDamage: addBigValues(base.attackDamage, bonus.attack),
    playerAttacksPerSecond: base.attacksPerSecond,
    playerRegenerationPerSecond: base.regenerationPerSecond
  };
}

export function createEquippedCombat(
  state: GameState,
  character: CharacterState,
  enemy: ReturnType<typeof getCurrentEnemy>,
  currentPlayerHp?: BigValue
): GameState["combat"] {
  const combat = createCombatState(character, enemy);
  return applyEquipmentToCombat(state, {
    ...combat,
    playerHp: currentPlayerHp ?? combat.playerHp
  });
}
