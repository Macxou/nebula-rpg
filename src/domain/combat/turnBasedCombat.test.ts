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
      [unit("enemy", 100, 8)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" });

    expect(result.events.map((event) => event.type)).toEqual([
      "player-attacked", "summon-attacked", "summon-attacked", "enemy-attacked"
    ]);
    expect(toNumber(result.state.enemies[0].health)).toBe(55);
    expect(toNumber(result.state.player.health)).toBe(92);
    expect(result.state.round).toBe(2);
    expect(result.state.status).toBe("player-turn");
  });

  it("does not retaliate when the player and summons defeat the final enemy", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 20),
      [unit("summon", 30, 15)],
      [unit("enemy", 30, 50)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" });

    expect(result.state.status).toBe("victory");
    expect(toNumber(result.state.enemies[0].health)).toBe(0);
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
      [unit("enemy", 100, 10)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" });

    expect(result.events.map((event) => event.type)).toEqual(["player-attacked", "enemy-attacked"]);
    expect(toNumber(result.state.summons[0].health)).toBe(0);
  });

  it("reduces every enemy hit when the player defends", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 5),
      [],
      [unit("enemy-a", 100, 21), unit("enemy-b", 100, 11)]
    );
    const result = resolvePlayerTurn(initial, { type: "defend" });

    expect(result.events.map((event) => event.type)).toEqual([
      "player-defended", "enemy-attacked", "enemy-attacked"
    ]);
    expect(toNumber(result.state.player.health)).toBeCloseTo(84, 8);
    expect(toNumber(result.events[1].damage)).toBe(10.5);
    expect(toNumber(result.events[2].damage)).toBe(5.5);
    expect(result.state.status).toBe("player-turn");
  });

  it("ends combat when the enemy defeats the player", () => {
    const initial = createTurnBasedCombat(
      unit("player", 10, 1),
      [],
      [unit("enemy", 100, 10)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" });

    expect(result.state.status).toBe("defeat");
    expect(toNumber(result.state.player.health)).toBe(0);
    expect(result.events[result.events.length - 1]?.type).toBe("defeat");
  });

  it("focuses the selected enemy, then retargets the first living enemy", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 25),
      [unit("summon-a", 30, 10), unit("summon-b", 30, 10)],
      [unit("enemy-a", 20, 2), unit("enemy-b", 100, 3)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy-a" });

    expect(result.events.map((event) => [event.type, event.targetId])).toEqual([
      ["player-attacked", "enemy-a"],
      ["summon-attacked", "enemy-b"],
      ["summon-attacked", "enemy-b"],
      ["enemy-attacked", "player"],
    ]);
    expect(toNumber(result.state.enemies[0].health)).toBe(0);
    expect(toNumber(result.state.enemies[1].health)).toBe(80);
  });

  it("rejects duplicate ids, invalid targets, defeated player/enemy at start, and actions after combat ends", () => {
    expect(() => createTurnBasedCombat(
      unit("same", 10, 1),
      [unit("same", 10, 1)],
      [unit("enemy", 10, 1)]
    )).toThrow("unique");

    expect(() => createTurnBasedCombat(
      { ...unit("player", 10, 1), health: bigValue(0) },
      [],
      [unit("enemy", 10, 1)]
    )).toThrow("alive");

    expect(() => createTurnBasedCombat(
      unit("player", 10, 1),
      [],
      [ { ...unit("enemy", 10, 1), health: bigValue(0) } ]
    )).toThrow("alive");

    const initial = createTurnBasedCombat(unit("player", 10, 10), [], [unit("enemy", 1, 1)]);
    const victory = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" }).state;
    expect(() => resolvePlayerTurn(victory, { type: "attack", targetId: "enemy" })).toThrow("not awaiting");
    expect(() => resolvePlayerTurn(initial, { type: "attack", targetId: "missing" })).toThrow("target");
  });
});
