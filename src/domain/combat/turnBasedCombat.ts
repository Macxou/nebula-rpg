import {
  BIG_ZERO,
  bigValue,
  compareBigValues,
  multiplyBigValues,
  subtractBigValues,
  type BigValue
} from "../shared/bigValue";

export interface CombatUnit {
  id: string;
  name: string;
  health: BigValue;
  maxHealth: BigValue;
  attackDamage: BigValue;
}

export interface TurnBasedCombatState {
  player: CombatUnit;
  summons: readonly CombatUnit[];
  enemies: readonly CombatUnit[];
  round: number;
  status: "player-turn" | "victory" | "defeat";
}

export type PlayerCombatAction =
  | { type: "attack"; targetId: string }
  | { type: "defend" };

export interface TurnBasedCombatEvent {
  type: "player-attacked" | "summon-attacked" | "player-defended" | "enemy-attacked" | "victory" | "defeat";
  sourceId: string;
  targetId: string;
  damage: BigValue;
  round: number;
}

export interface TurnBasedCombatResult {
  state: TurnBasedCombatState;
  events: TurnBasedCombatEvent[];
}

function isPositive(value: BigValue): boolean {
  return compareBigValues(value, BIG_ZERO) > 0;
}

function validateUnit(unit: CombatUnit, label: string): void {
  if (!unit.id.trim() || !unit.name.trim()) throw new TypeError(label + " must have an id and a name");
  if (!isPositive(unit.maxHealth) || !isPositive(unit.attackDamage)) {
    throw new RangeError(label + " maximum health and attack damage must be positive");
  }
  if (compareBigValues(unit.health, BIG_ZERO) < 0 || compareBigValues(unit.health, unit.maxHealth) > 0) {
    throw new RangeError(label + " health must be between zero and maximum health");
  }
}

export function createTurnBasedCombat(
  player: CombatUnit,
  summons: readonly CombatUnit[],
  enemies: readonly CombatUnit[]
): TurnBasedCombatState {
  validateUnit(player, "Player");
  if (!isPositive(player.health)) throw new RangeError("Player must be alive when combat starts");
  if (enemies.length === 0) throw new RangeError("Combat must start with at least one enemy");

  summons.forEach((summon, index) => validateUnit(summon, "Summon " + index));
  enemies.forEach((enemy, index) => {
    validateUnit(enemy, "Enemy " + index);
    if (!isPositive(enemy.health)) throw new RangeError("Enemies must be alive when combat starts");
  });

  const ids = [player.id, ...summons.map((summon) => summon.id), ...enemies.map((enemy) => enemy.id)];
  if (new Set(ids).size !== ids.length) throw new Error("Combat unit ids must be unique");

  return {
    player: { ...player },
    summons: summons.map((summon) => ({ ...summon })),
    enemies: enemies.map((enemy) => ({ ...enemy })),
    round: 1,
    status: "player-turn"
  };
}

function applyDamage(target: CombatUnit, damage: BigValue): CombatUnit {
  const remaining = compareBigValues(target.health, damage) <= 0
    ? BIG_ZERO
    : subtractBigValues(target.health, damage);
  return { ...target, health: remaining };
}

function isDefeated(unit: CombatUnit): boolean {
  return compareBigValues(unit.health, BIG_ZERO) === 0;
}

function firstLivingEnemy(enemies: readonly CombatUnit[]): CombatUnit | undefined {
  return enemies.find((enemy) => !isDefeated(enemy));
}

/**
 * Resolves one complete turn. The player selects a target; living summons focus
 * that target while it remains alive, then move to the first living enemy.
 * Every surviving enemy retaliates in stable encounter order.
 */
export function resolvePlayerTurn(
  state: TurnBasedCombatState,
  action: PlayerCombatAction
): TurnBasedCombatResult {
  if (state.status !== "player-turn") throw new Error("Combat is not awaiting a player action");
  if (action.type !== "attack" && action.type !== "defend") throw new Error("Unsupported combat action");

  let player = state.player;
  let enemies = state.enemies.map((enemy) => ({ ...enemy }));
  const events: TurnBasedCombatEvent[] = [];
  const round = state.round;
  const guarded = action.type === "defend";
  let focusedTargetId: string | undefined;

  if (action.type === "attack") {
    const targetIndex = enemies.findIndex((enemy) => enemy.id === action.targetId && !isDefeated(enemy));
    if (targetIndex < 0) throw new Error("Attack target is not alive in this encounter");
    const target = enemies[targetIndex];
    enemies[targetIndex] = applyDamage(target, player.attackDamage);
    focusedTargetId = target.id;
    events.push({ type: "player-attacked", sourceId: player.id, targetId: target.id, damage: player.attackDamage, round });
  } else {
    focusedTargetId = firstLivingEnemy(enemies)?.id;
    events.push({ type: "player-defended", sourceId: player.id, targetId: player.id, damage: BIG_ZERO, round });
  }

  const summons = state.summons.map((summon) => ({ ...summon }));
  for (let index = 0; index < summons.length; index += 1) {
    const summon = summons[index];
    if (isDefeated(summon)) continue;

    const target = enemies.find((enemy) => enemy.id === focusedTargetId && !isDefeated(enemy))
      ?? firstLivingEnemy(enemies);
    if (!target) break;

    const targetIndex = enemies.findIndex((enemy) => enemy.id === target.id);
    enemies[targetIndex] = applyDamage(target, summon.attackDamage);
    focusedTargetId = target.id;
    events.push({ type: "summon-attacked", sourceId: summon.id, targetId: target.id, damage: summon.attackDamage, round });
  }

  if (!firstLivingEnemy(enemies)) {
    const defeatedEnemyId = focusedTargetId ?? enemies[0].id;
    events.push({ type: "victory", sourceId: defeatedEnemyId, targetId: defeatedEnemyId, damage: BIG_ZERO, round });
    return { state: { ...state, player, summons, enemies, round: round + 1, status: "victory" }, events };
  }

  for (const enemy of enemies) {
    if (isDefeated(enemy)) continue;
    const incomingDamage = guarded
      ? multiplyBigValues(enemy.attackDamage, bigValue("0.5"))
      : enemy.attackDamage;
    player = applyDamage(player, incomingDamage);
    events.push({ type: "enemy-attacked", sourceId: enemy.id, targetId: player.id, damage: incomingDamage, round });
    if (isDefeated(player)) break;
  }

  if (isDefeated(player)) {
    events.push({ type: "defeat", sourceId: player.id, targetId: player.id, damage: BIG_ZERO, round });
    return { state: { ...state, player, summons, enemies, round: round + 1, status: "defeat" }, events };
  }

  return { state: { ...state, player, summons, enemies, round: round + 1 }, events };
}
