import {
  addBigValues,
  bigValue,
  minBigValues,
  multiplyBigValues
} from "../../domain/shared/bigValue";
import { getPlayerStats, grantSharedExperience } from "../../domain/character/character";
import {
  advanceWorldEncounter,
  getCurrentEnemy,
  unlockAvailableZones
} from "../../domain/world/world";
import {
  createTurnBasedCombat,
  resolvePlayerTurn,
  type CombatUnit,
  type PlayerCombatAction,
  type TurnBasedCombatState,
  type TurnBasedCombatEvent
} from "../../domain/combat/turnBasedCombat";
import { createStarterSummonCombatUnit } from "../../domain/summons/summons";
import { generateLoot } from "../../domain/equipment/loot";
import { getEquipmentBonuses } from "../../domain/equipment/equipment";
import type { GameState } from "./game";
import { createEquippedCombat } from "./stats";

export function startTurnBasedEncounter(state: GameState): TurnBasedCombatState {
  if (state.combat.playerDefeated) throw new Error("The player must be revived before starting an encounter");
  if (state.combat.enemyDefeated) throw new Error("Victory rewards must be granted before starting another encounter");

  const enemy = getCurrentEnemy(state.world);
  if (state.combat.enemyId !== enemy.id) throw new Error("Saved enemy does not match the current world encounter");

  const player: CombatUnit = {
    id: "player",
    name: "Voyageur",
    health: state.combat.playerHp,
    maxHealth: state.combat.playerMaxHp,
    attackDamage: state.combat.playerDamage
  };
  const target: CombatUnit = {
    id: enemy.id,
    name: enemy.name,
    health: state.combat.enemyHp,
    maxHealth: state.combat.enemyMaxHp,
    attackDamage: enemy.damage
  };

  return createTurnBasedCombat(player, [createStarterSummonCombatUnit()], [target]);
}

/** Projects the authoritative turn-based result into the persisted game state. */
export function syncTurnBasedCombatState(state: GameState, battle: TurnBasedCombatState): GameState {
  if (battle.enemies.length !== 1) {
    throw new Error("Persisted turn-based encounters currently support exactly one enemy");
  }

  const primaryEnemy = battle.enemies[0];
  if (!primaryEnemy) throw new Error("A persisted encounter must contain a primary enemy");
  if (primaryEnemy.id !== state.combat.enemyId) {
    throw new Error("Combat target does not match the saved world encounter");
  }

  return {
    ...state,
    combat: {
      ...state.combat,
      playerHp: battle.player.health,
      enemyHp: primaryEnemy.health,
      playerDefeated: battle.status === "defeat",
      enemyDefeated: battle.status === "victory",
      elapsedMs: 0,
      nextPlayerAttackAtMs: 0,
      nextEnemyAttackAtMs: 0
    }
  };
}

/** Grants persistent rewards after the turn-based engine confirms victory. */
export function rewardTurnBasedVictory(state: GameState): GameState {
  if (!state.combat.enemyDefeated) {
    throw new Error("Turn-based victory must be confirmed before rewards are granted");
  }

  const defeatedEnemy = getCurrentEnemy(state.world);
  const character = grantSharedExperience(state.character, defeatedEnemy.experienceReward);
  const worldAfterEncounter = advanceWorldEncounter(
    unlockAvailableZones(state.world, character.level)
  );
  const loot = generateLoot(defeatedEnemy, state.world.randomState, state.nextItemId);
  const world = { ...worldAfterEncounter, randomState: loot.randomState };
  const inventory = loot.item ? [...state.inventory, loot.item] : state.inventory;
  const credits = addBigValues(state.credits, defeatedEnemy.creditsReward);
  const equipmentHealth = getEquipmentBonuses(inventory, state.equipment).health;
  const effectiveMaxHp = addBigValues(getPlayerStats(character.level).maxHealth, equipmentHealth);
  const healedHp = minBigValues(
    effectiveMaxHp,
    addBigValues(state.combat.playerHp, multiplyBigValues(effectiveMaxHp, bigValue("0.25")))
  );

  const rewarded: GameState = {
    ...state,
    character,
    world,
    credits,
    inventory,
    nextItemId: loot.nextItemId,
    totalEnemiesDefeated: state.totalEnemiesDefeated + 1
  };

  return {
    ...rewarded,
    combat: createEquippedCombat(rewarded, character, getCurrentEnemy(world), healedHp)
  };
}

export type GameCombatAction = PlayerCombatAction;
export type GameCombatState = TurnBasedCombatState;

export interface GameTurnResult {
  game: GameState;
  battle: TurnBasedCombatState | null;
  events: TurnBasedCombatEvent[];
  outcome: "ongoing" | "victory" | "defeat";
}

/** Resolves one player turn and applies victory rewards as one application operation. */
export function resolveGameTurn(
  state: GameState,
  battle: TurnBasedCombatState,
  action: GameCombatAction
): GameTurnResult {
  const result = resolvePlayerTurn(battle, action);
  const persisted = syncTurnBasedCombatState(state, result.state);

  if (result.state.status === "victory") {
    return {
      game: rewardTurnBasedVictory(persisted),
      battle: null,
      events: result.events,
      outcome: "victory"
    };
  }

  return {
    game: persisted,
    battle: result.state,
    events: result.events,
    outcome: result.state.status === "defeat" ? "defeat" : "ongoing"
  };
}
