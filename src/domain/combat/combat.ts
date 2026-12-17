export interface CombatState {
  elapsedMs: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  playerDamage: number;
  enemyDamage: number;
  attacksPerSecond: number;
  nextAttackAtMs: number;
  attackCount: number;
  defeated: boolean;
}

export interface CombatEvent {
  id: number;
  type: "player-hit" | "enemy-defeated";
  damage: number;
  atMs: number;
}

export function createCombatState(): CombatState {
  return {
    elapsedMs: 0,
    playerHp: 120,
    playerMaxHp: 120,
    enemyHp: 360,
    enemyMaxHp: 360,
    playerDamage: 42,
    enemyDamage: 7,
    attacksPerSecond: 1.25,
    nextAttackAtMs: 800,
    attackCount: 0,
    defeated: false
  };
}

/**
 * Deterministic combat step. Attack cadence is derived from APS, not render FPS.
 * The caller owns persistence and scheduling; this function has no side effects.
 */
export function advanceCombat(state: CombatState, elapsedMs: number): {
  state: CombatState;
  events: CombatEvent[];
} {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("elapsedMs must be a finite non-negative number");
  }
  if (!Number.isFinite(state.attacksPerSecond) || state.attacksPerSecond <= 0) {
    throw new RangeError("attacksPerSecond must be positive and finite");
  }

  const next = { ...state, elapsedMs: state.elapsedMs + elapsedMs };
  const events: CombatEvent[] = [];
  const interval = 1000 / next.attacksPerSecond;

  while (!next.defeated && next.nextAttackAtMs <= next.elapsedMs) {
    next.attackCount += 1;
    next.enemyHp = Math.max(0, next.enemyHp - next.playerDamage);
    events.push({
      id: next.attackCount,
      type: next.enemyHp === 0 ? "enemy-defeated" : "player-hit",
      damage: next.playerDamage,
      atMs: next.nextAttackAtMs
    });
    next.nextAttackAtMs += interval;
    if (next.enemyHp === 0) next.defeated = true;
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