import {
  addBigValues, bigValue, minBigValues, multiplyBigValues, type BigValue
} from "../../domain/shared/bigValue";
import { createCharacterState, getPlayerStats, grantSharedExperience, type CharacterState } from "../../domain/character/character";
import {
  advanceWorldEncounter, createWorldState, getCurrentEnemy, getMaximumWorldTier,
  selectWorldTier, selectZone, unlockAvailableZones, type WorldState
} from "../../domain/world/world";
import { createCombatState, reviveCombat } from "../../domain/combat/combat";
import { createExplorationState, transitionExplorationArea, updateExplorationPosition, type ExplorationAreaId, type ExplorationPosition, type ExplorationState } from "../../domain/world/exploration";
import { createTurnBasedCombat, resolvePlayerTurn, type TurnBasedCombatState, type CombatUnit, type PlayerCombatAction, type TurnBasedCombatEvent } from "../../domain/combat/turnBasedCombat";
import { createStarterSummonCombatUnit } from "../../domain/summons/summons";
import { generateLoot, type LootItem, type EquipmentSlot } from "../../domain/equipment/loot";
import { createEmptySalvageInventory, dismantleInventoryItem, equipInventoryItem, getEquipmentBonuses, type EquipmentLoadout, type SalvageInventory } from "../../domain/equipment/equipment";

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
  exploration: ExplorationState;
}

export function createInitialGameState(seed = 1): GameState {
  const character = createCharacterState();
  const world = createWorldState(seed);
  return {
    character, world,
    combat: createCombatState(character, getCurrentEnemy(world)),
    credits: bigValue(0),
    totalEnemiesDefeated: 0,
    inventory: [],
    nextItemId: 1,
    equipment: {},
    materials: createEmptySalvageInventory(),
    exploration: createExplorationState()
  };
}

function applyEquipment(state: GameState, combat: GameState["combat"]): GameState["combat"] {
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

function createEquippedCombat(
  state: GameState,
  character: CharacterState,
  enemy: ReturnType<typeof getCurrentEnemy>,
  currentPlayerHp?: BigValue
): GameState["combat"] {
  const combat = createCombatState(character, enemy);
  return applyEquipment(state, {
    ...combat,
    playerHp: currentPlayerHp ?? combat.playerHp
  });
}
export function equipGameItem(state: GameState, itemId: string): GameState {
  const result = equipInventoryItem(state.inventory, state.equipment, itemId);
  if (result.kind !== "success") return state;
  const next = { ...state, equipment: result.value.loadout };
  return { ...next, combat: applyEquipment(next, state.combat) };
}

export function unequipGameItem(state: GameState, slot: EquipmentSlot): GameState {
  if (!state.equipment[slot]) return state;
  const equipment = { ...state.equipment };
  delete equipment[slot];
  const next = { ...state, equipment };
  return { ...next, combat: applyEquipment(next, state.combat) };
}

export function dismantleGameItem(state: GameState, itemId: string): GameState {
  const result = dismantleInventoryItem(state.inventory, state.equipment, state.materials, itemId);
  return result.kind === "success"
    ? { ...state, inventory: result.value.inventory, materials: result.value.materials }
    : state;
}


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

/** Copies the authoritative turn-based combat result into the persisted game state. */
export function syncTurnBasedCombatState(state: GameState, battle: TurnBasedCombatState): GameState {
  if (battle.enemies.length !== 1) {
    throw new Error("Persisted turn-based encounters currently support exactly one enemy");
  }
  const primaryEnemy = battle.enemies[0];
  if (!primaryEnemy) throw new Error("A persisted encounter must contain a primary enemy");
  if (primaryEnemy.id !== state.combat.enemyId) throw new Error("Combat target does not match the saved world encounter");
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

/** Applies persistent rewards once, after the turn-based engine has confirmed victory. */
export function rewardTurnBasedVictory(state: GameState): GameState {
  if (!state.combat.enemyDefeated) throw new Error("Turn-based victory must be confirmed before rewards are granted");

  const defeatedEnemy = getCurrentEnemy(state.world);
  const character = grantSharedExperience(state.character, defeatedEnemy.experienceReward);
  const worldAfterEncounter = advanceWorldEncounter(unlockAvailableZones(state.world, character.level));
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

/** Application use case: resolve one player turn and atomically persist its outcome/rewards. */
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

export function selectGameZone(state: GameState, zoneId: string): GameState {
  const world = selectZone(state.world, zoneId, state.character);
  return { ...state, world, combat: createEquippedCombat(state, state.character, getCurrentEnemy(world), state.combat.playerHp) };
}
export function selectGameWorldTier(state: GameState, worldTier: number): GameState {
  const world = selectWorldTier(state.world, worldTier, state.character.level);
  return { ...state, world, combat: createEquippedCombat(state, state.character, getCurrentEnemy(world), state.combat.playerHp) };
}
export function reviveGame(state: GameState): GameState {
  if (!state.combat.playerDefeated) return state;
  return { ...state, combat: applyEquipment(state, reviveCombat(state.character, getCurrentEnemy(state.world))) };
}
export function maximumWorldTier(state: GameState): number {
  return getMaximumWorldTier(state.character.level);
}

/** Changes the active exploration map and places the player at its authored entry point. */
export function transitionGameExplorationArea(state: GameState, areaId: ExplorationAreaId): GameState {
  const combatZoneId = areaId === "wild-marches" ? "wild-marches" : "forgotten-sanctuary";
  const world = selectZone(state.world, combatZoneId, state.character);
  const next = { ...state, world, exploration: transitionExplorationArea(state.exploration, areaId) };
  return {
    ...next,
    combat: createEquippedCombat(next, state.character, getCurrentEnemy(world), state.combat.playerHp)
  };
}

/** Stores the latest world position without changing combat or progression state. */
export function updateGameExplorationPosition(state: GameState, position: ExplorationPosition): GameState {
  return { ...state, exploration: updateExplorationPosition(state.exploration, position) };
}
