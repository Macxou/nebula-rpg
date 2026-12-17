import { BIG_ZERO, bigValue, compareBigValues, subtractBigValues, type BigValue } from "./bigValue";

export interface EnemyCombatProfile {
  health: BigValue;
  damage: BigValue;
}

export interface CombatState {
  elapsedMs: number;
  playerHp: BigValue;
  playerMaxHp: BigValue;
  enemyHp: BigValue;
  enemyMaxHp: BigValue;
  playerDamage: BigValue;
  enemyDamage: BigValue;
  attacksPerSecond: number;
  nextAttackAtMs: number;
  attackCount: number;
  defeated: boolean;
}

export interface CombatEvent {
  id: number;
  type: "player-hit" | "enemy-defeated" | "enemy-hit" | "player-defeated" | "skill-cast";
  damage: BigValue;
  atMs: number;
  skillId?: string;
}

export function createCombatState(enemy: EnemyCombatProfile = { health: bigValue(900), damage: bigValue(25) }): CombatState {
  return {
    elapsedMs: 0,
    playerHp: bigValue(120),
    playerMaxHp: bigValue(120),
    enemyHp: enemy.health,
    enemyMaxHp: enemy.health,
    playerDamage: bigValue(42),
    enemyDamage: enemy.damage,
    attacksPerSecond: 1.25,
    nextAttackAtMs: 800,
    attackCount: 0,
    defeated: false
  };
}

/**
 * Deterministic combat step. Damage and health remain scientific BigValues
 * throughout simulation; only attack timing uses JavaScript numbers.
 */
export function advanceCombat(state: CombatState, elapsedMs: number): {
  state: CombatState;
  events: CombatEvent[];
} {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("elapsedMs must be a finite non-negative number");
  }
  if (!Number.isFinite(state.elapsedMs + elapsedMs)) {
    throw new RangeError("Combat elapsed time overflow");
  }
  if (!Number.isFinite(state.attacksPerSecond) || state.attacksPerSecond <= 0) {
    throw new RangeError("attacksPerSecond must be positive and finite");
  }
  if (compareBigValues(state.playerDamage, BIG_ZERO) < 0) {
    throw new RangeError("playerDamage cannot be negative");
  }

  const next = { ...state, elapsedMs: state.elapsedMs + elapsedMs };
  const events: CombatEvent[] = [];
  const interval = 1000 / next.attacksPerSecond;

  while (!next.defeated && next.nextAttackAtMs <= next.elapsedMs) {
    next.attackCount += 1;
    const remainingHp = subtractBigValues(next.enemyHp, next.playerDamage);
    next.enemyHp = compareBigValues(remainingHp, BIG_ZERO) <= 0 ? BIG_ZERO : remainingHp;
    const defeated = compareBigValues(next.enemyHp, BIG_ZERO) === 0;
    events.push({
      id: next.attackCount,
      type: defeated ? "enemy-defeated" : "player-hit",
      damage: next.playerDamage,
      atMs: next.nextAttackAtMs
    });
    next.nextAttackAtMs += interval;
    if (!Number.isFinite(next.nextAttackAtMs)) throw new RangeError("Next attack timestamp overflow");
    if (defeated) next.defeated = true;
  }

  return { state: next, events };
}

export function changeAttackSpeed(state: CombatState, nextAps: number): CombatState {
  if (!Number.isFinite(nextAps) || nextAps <= 0) {
    throw new RangeError("attacksPerSecond must be positive and finite");
  }
  const oldInterval = 1000 / state.attacksPerSecond;
  const newInterval = 1000 / nextAps;
  const remaining = Math.max(0, state.nextAttackAtMs - state.elapsedMs);
  const progress = 1 - remaining / oldInterval;
  return {
    ...state,
    attacksPerSecond: nextAps,
    nextAttackAtMs: state.elapsedMs + newInterval * (1 - progress)
  };
}
