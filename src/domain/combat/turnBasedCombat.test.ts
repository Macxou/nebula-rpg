import { describe, expect, it } from "vitest";
import { bigValue, toNumber } from "../shared/bigValue";
import {
  createTurnBasedCombat,
  resolvePlayerTurn,
  type CombatUnit
} from "./turnBasedCombat";

function unit(id: string, health: number, attackDamage: number): CombatUnit {
  const maxHealth = bigValue(health);
  return { id, name: id, health: maxHealth, maxHealth, attackDamage: bigValue(attackDamage) };
}

describe("turn-based combat with automatic summons", () => {
  it("resolves player action, summons in party order, then enemy retaliation", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 20),
      [unit("summon-a", 30, 10), unit("summon-b", 30, 15)],
      unit("enemy", 100, 8)
    );
    const result = resolvePlayerTurn(initial, "attack");

    expect(result.events.map((event) => event.type)).toEqual([
      "player-attacked", "summon-attacked", "summon-attacked", "enemy-attacked"
    ]);
    expect(toNumber(result.state.enemy.health)).toBe(55);
    expect(toNumber(result.state.player.health)).toBe(92);
    expect(result.state.round).toBe(2);
    expect(result.state.status).toBe("player-turn");
  });

  it("does not retaliate when the player and summons defeat the enemy", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 20),
      [unit("summon", 30, 15)],
      unit("enemy", 30, 50)
    );
    const result = resolvePlayerTurn(initial, "attack");

    expect(result.state.status).toBe("victory");
    expect(toNumber(result.state.enemy.health)).toBe(0);
    expect(toNumber(result.state.player.health)).toBe(100);
    expect(result.events.map((event) => event.type)).toEqual([
      "player-attacked", "summon-attacked", "victory"
    ]);
  });

  it("skips defeated summons and keeps their state unchanged", () => {
    const defeatedSummon = { ...unit("summon", 30, 20), health: bigValue(0) };
    const initial = createTurnBasedCombat(
      unit("player", 100, 5),
      [defeatedSummon],
      unit("enemy", 100, 10)
    );
    const result = resolvePlayerTurn(initial, "attack");

    expect(result.events.map((event) => event.type)).toEqual(["player-attacked", "enemy-attacked"]);
    expect(toNumber(result.state.summons[0].health)).toBe(0);
  });

  it("reduces the next enemy hit when the player defends", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 5),
      [],
      unit("enemy", 100, 21)
    );
    const result = resolvePlayerTurn(initial, "defend");

    expect(result.events.map((event) => event.type)).toEqual(["player-defended", "enemy-attacked"]);
    expect(toNumber(result.state.player.health)).toBe(89.5);
    expect(toNumber(result.events[1].damage)).toBe(10.5);
    expect(result.state.status).toBe("player-turn");
  });

  it("ends combat when the enemy defeats the player", () => {
    const initial = createTurnBasedCombat(
      unit("player", 10, 1),
      [],
      unit("enemy", 100, 10)
    );
    const result = resolvePlayerTurn(initial, "attack");

    expect(result.state.status).toBe("defeat");
    expect(toNumber(result.state.player.health)).toBe(0);
    expect(result.events[result.events.length - 1]?.type).toBe("defeat");
  });

  it("rejects duplicate ids, defeated player/enemy at start, and actions after combat ends", () => {
    expect(() => createTurnBasedCombat(
      unit("same", 10, 1),
      [unit("same", 10, 1)],
      unit("enemy", 10, 1)
    )).toThrow("unique");

    expect(() => createTurnBasedCombat(
      { ...unit("player", 10, 1), health: bigValue(0) },
      [],
      unit("enemy", 10, 1)
    )).toThrow("alive");

    const initial = createTurnBasedCombat(unit("player", 10, 10), [], unit("enemy", 1, 1));
    const victory = resolvePlayerTurn(initial, "attack").state;
    expect(() => resolvePlayerTurn(victory, "attack")).toThrow("not awaiting");
  });
});
