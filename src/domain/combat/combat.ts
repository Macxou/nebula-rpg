import {
  BIG_ZERO, addBigValues, bigValue, compareBigValues, minBigValues,
  multiplyBigValues, subtractBigValues, type BigValue
} from "../shared/bigValue";
import { getPlayerStats, type CharacterState } from "../character/character";
import type { EnemyDefinition } from "../world/world";

export interface CombatState {
  enemyId: string;
  elapsedMs: number;
  playerHp: BigValue;
  playerMaxHp: BigValue;
  playerDamage: BigValue;
  playerAttacksPerSecond: number;
  playerRegenerationPerSecond: BigValue;
  enemyHp: BigValue;
  enemyMaxHp: BigValue;
  enemyDamage: BigValue;
  enemyAttacksPerSecond: number;
  nextPlayerAttackAtMs: number;
  nextEnemyAttackAtMs: number;
  enemyDefeated: boolean;
  playerDefeated: boolean;
}
export interface CombatEvent {
  type: "player-hit" | "enemy-hit" | "enemy-defeated" | "player-defeated";
  atMs: number;
  damage: BigValue;
  enemyId: string;
}
export interface CombatStepResult { state: CombatState; events: CombatEvent[]; consumedMs: number; }

export function createCombatState(character: CharacterState, enemy: EnemyDefinition, currentPlayerHp?: BigValue): CombatState {
  const player = getPlayerStats(character.level);
  return {
    enemyId: enemy.id, elapsedMs: 0,
    playerHp: currentPlayerHp ? minBigValues(currentPlayerHp, player.maxHealth) : player.maxHealth,
    playerMaxHp: player.maxHealth, playerDamage: player.attackDamage,
    playerAttacksPerSecond: player.attacksPerSecond, playerRegenerationPerSecond: player.regenerationPerSecond,
    enemyHp: enemy.health, enemyMaxHp: enemy.health, enemyDamage: enemy.damage,
    enemyAttacksPerSecond: enemy.attacksPerSecond,
    nextPlayerAttackAtMs: 800, nextEnemyAttackAtMs: 1000 / enemy.attacksPerSecond,
    enemyDefeated: false, playerDefeated: false
  };
}

function applyDamage(currentHp: BigValue, damage: BigValue): BigValue {
  return compareBigValues(currentHp, damage) <= 0 ? BIG_ZERO : subtractBigValues(currentHp, damage);
}
function regeneratePlayer(combat: CombatState, elapsedMs: number): BigValue {
  if (elapsedMs <= 0) return combat.playerHp;
  const regeneration = multiplyBigValues(combat.playerRegenerationPerSecond, bigValue(elapsedMs / 1000));
  return minBigValues(combat.playerMaxHp, addBigValues(combat.playerHp, regeneration));
}

/** Advances directly between attack events; it does not simulate individual frames. */
export function advanceCombat(combatState: CombatState, elapsedMs: number): CombatStepResult {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError("Combat elapsed time must be non-negative");
  if (combatState.enemyDefeated || combatState.playerDefeated || elapsedMs === 0) {
    return { state: combatState, events: [], consumedMs: 0 };
  }
  const startMs = combatState.elapsedMs;
  const endMs = startMs + elapsedMs;
  let state = { ...combatState };
  const events: CombatEvent[] = [];

  while (state.elapsedMs < endMs && !state.enemyDefeated && !state.playerDefeated) {
    const nextEventAtMs = Math.min(state.nextPlayerAttackAtMs, state.nextEnemyAttackAtMs);
    const playerDue = state.nextPlayerAttackAtMs === nextEventAtMs;
    const enemyDue = state.nextEnemyAttackAtMs === nextEventAtMs;
    const targetTime = Math.min(nextEventAtMs, endMs);
    const timePassed = targetTime - state.elapsedMs;
    state = { ...state, elapsedMs: targetTime, playerHp: regeneratePlayer(state, timePassed) };
    if (nextEventAtMs > endMs) break;

    if (playerDue) {
      state = {
        ...state,
        enemyHp: applyDamage(state.enemyHp, state.playerDamage),
        nextPlayerAttackAtMs: state.nextPlayerAttackAtMs + 1000 / state.playerAttacksPerSecond
      };
      events.push({ type: "player-hit", atMs: state.elapsedMs, damage: state.playerDamage, enemyId: state.enemyId });
      if (state.enemyHp.mantissa === 0) {
        state = { ...state, enemyDefeated: true };
        events.push({ type: "enemy-defeated", atMs: state.elapsedMs, damage: BIG_ZERO, enemyId: state.enemyId });
      }
    }

    if (!state.enemyDefeated && enemyDue) {
      state = {
        ...state,
        playerHp: applyDamage(state.playerHp, state.enemyDamage),
        nextEnemyAttackAtMs: state.nextEnemyAttackAtMs + 1000 / state.enemyAttacksPerSecond
      };
      events.push({ type: "enemy-hit", atMs: state.elapsedMs, damage: state.enemyDamage, enemyId: state.enemyId });
      if (state.playerHp.mantissa === 0) {
        state = { ...state, playerDefeated: true };
        events.push({ type: "player-defeated", atMs: state.elapsedMs, damage: BIG_ZERO, enemyId: state.enemyId });
      }
    }
  }
  return { state, events, consumedMs: state.elapsedMs - startMs };
}

export function reviveCombat(character: CharacterState, enemy: EnemyDefinition): CombatState {
  return createCombatState(character, enemy);
}
