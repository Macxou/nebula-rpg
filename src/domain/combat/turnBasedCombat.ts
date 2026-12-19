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
  enemy: CombatUnit;
  round: number;
  status: "player-turn" | "victory" | "defeat";
}

export type PlayerCombatAction = "attack" | "defend";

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
  enemy: CombatUnit
): TurnBasedCombatState {
  validateUnit(player, "Player");
  validateUnit(enemy, "Enemy");
  if (!isPositive(player.health) || !isPositive(enemy.health)) {
    throw new RangeError("Player and enemy must be alive when combat starts");
  }
  summons.forEach((summon, index) => validateUnit(summon, "Summon " + index));

  const ids = [player.id, enemy.id, ...summons.map((summon) => summon.id)];
  if (new Set(ids).size !== ids.length) throw new Error("Combat unit ids must be unique");

  return {
    player: { ...player },
    summons: summons.map((summon) => ({ ...summon })),
    enemy: { ...enemy },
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

/**
 * Resolves one complete turn. The player chooses an action; living summons then
 * attack in stable party order; the enemy retaliates only if it survives.
 */
export function resolvePlayerTurn(
  state: TurnBasedCombatState,
  action: PlayerCombatAction
): TurnBasedCombatResult {
  if (state.status !== "player-turn") throw new Error("Combat is not awaiting a player action");
  if (action !== "attack" && action !== "defend") throw new Error("Unsupported combat action");

  let player = state.player;
  let enemy = state.enemy;
  const events: TurnBasedCombatEvent[] = [];
  const round = state.round;
  const guarded = action === "defend";

  if (action === "attack") {
    enemy = applyDamage(enemy, player.attackDamage);
    events.push({ type: "player-attacked", sourceId: player.id, targetId: enemy.id, damage: player.attackDamage, round });
  } else {
    events.push({ type: "player-defended", sourceId: player.id, targetId: player.id, damage: BIG_ZERO, round });
  }

  const summons: CombatUnit[] = [];
  for (const summon of state.summons) {
    if (!isDefeated(summon) && !isDefeated(enemy)) {
      enemy = applyDamage(enemy, summon.attackDamage);
      events.push({ type: "summon-attacked", sourceId: summon.id, targetId: enemy.id, damage: summon.attackDamage, round });
    }
    summons.push({ ...summon });
  }

  if (isDefeated(enemy)) {
    events.push({ type: "victory", sourceId: enemy.id, targetId: enemy.id, damage: BIG_ZERO, round });
    return { state: { ...state, player, summons, enemy, round: round + 1, status: "victory" }, events };
  }

  const incomingDamage = guarded ? multiplyBigValues(enemy.attackDamage, bigValue("0.5")) : enemy.attackDamage;
  player = applyDamage(player, incomingDamage);
  events.push({ type: "enemy-attacked", sourceId: enemy.id, targetId: player.id, damage: incomingDamage, round });

  if (isDefeated(player)) {
    events.push({ type: "defeat", sourceId: player.id, targetId: player.id, damage: BIG_ZERO, round });
    return { state: { ...state, player, summons, enemy, round: round + 1, status: "defeat" }, events };
  }

  return { state: { ...state, player, summons, enemy, round: round + 1 }, events };
}
