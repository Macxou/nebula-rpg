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

  it("does not retaliate when the player and summons defeat the encounter", () => {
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

  it("reduces only the first enemy retaliation when the player defends", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 5),
      [],
      [unit("enemy-a", 100, 21), unit("enemy-b", 100, 20)]
    );
    const result = resolvePlayerTurn(initial, { type: "defend" });

    expect(result.events.map((event) => event.type)).toEqual([
      "player-defended", "enemy-attacked", "enemy-attacked"
    ]);
    expect(result.events.filter((event) => event.type === "enemy-attacked").map((event) => toNumber(event.damage)))
      .toEqual([10.5, 20]);
    expect(toNumber(result.state.player.health)).toBe(69.5);
  });

  it("lets the player select a target while summons focus the first living enemy", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 20),
      [unit("summon-a", 30, 10), unit("summon-b", 30, 15)],
      [unit("enemy-a", 20, 4), unit("enemy-b", 40, 8)]
    );
    const result = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy-a" });

    expect(result.events.map((event) => [event.type, event.targetId])).toEqual([
      ["player-attacked", "enemy-a"],
      ["summon-attacked", "enemy-b"],
      ["summon-attacked", "enemy-b"],
      ["enemy-attacked", "player"]
    ]);
    expect(toNumber(result.state.enemies[0].health)).toBe(0);
    expect(toNumber(result.state.enemies[1].health)).toBe(15);
    expect(toNumber(result.state.player.health)).toBe(92);
  });

  it("rejects an unknown or defeated attack target without mutating the input state", () => {
    const initial = createTurnBasedCombat(
      unit("player", 100, 20),
      [],
      [unit("enemy-a", 10, 5), unit("enemy-b", 10, 5)]
    );
    expect(() => resolvePlayerTurn(initial, { type: "attack", targetId: "missing" }))
      .toThrow("living enemy");
    expect(() => resolvePlayerTurn(initial, { type: "attack", targetId: "enemy-a" }))
      .not.toThrow();
    expect(toNumber(initial.enemies[0].health)).toBe(10);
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

  it("rejects duplicate ids, defeated player/enemies at start, empty encounters and actions after combat ends", () => {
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
      []
    )).toThrow("at least one enemy");

    const initial = createTurnBasedCombat(unit("player", 10, 10), [], [unit("enemy", 1, 1)]);
    const victory = resolvePlayerTurn(initial, { type: "attack", targetId: "enemy" }).state;
    expect(() => resolvePlayerTurn(victory, { type: "defend" })).toThrow("not awaiting");
  });
});
