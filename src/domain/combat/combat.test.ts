import { describe, expect, it } from "vitest";
import { bigValue, toNumber } from "../shared/bigValue";
import { createCharacterState } from "../character/character";
import { enemyCatalog } from "../world/world";
import { advanceCombat, createCombatState } from "./combat";

describe("event-driven combat", () => {
  it("resolves the first player attack at the configured event time", () => {
    const combat = createCombatState(createCharacterState(), enemyCatalog[0]);
    const result = advanceCombat(combat, 800);
    expect(result.events.map(event => event.type)).toEqual(["player-hit"]);
    expect(result.state.enemyHp).toEqual(bigValue(198));
    expect(result.consumedMs).toBe(800);
  });
  it("regenerates between events and applies enemy attacks", () => {
    const combat = createCombatState(createCharacterState(), enemyCatalog[0]);
    const result = advanceCombat(combat, 2_000);
    expect(result.events.map(event => event.type)).toEqual(["player-hit", "player-hit", "enemy-hit"]);
    expect(result.events.map(event => event.atMs)).toEqual([800, 1600, 2000]);
    expect(result.state.playerHp).toEqual(bigValue(142));
  });
  it("resolves a simultaneous player kill before the enemy counterattack", () => {
    const combat = { ...createCombatState(createCharacterState(), enemyCatalog[0]), enemyHp: bigValue(42), nextEnemyAttackAtMs: 800 };
    const result = advanceCombat(combat, 800);
    expect(result.events.map(event => event.type)).toEqual(["player-hit", "enemy-defeated"]);
    expect(result.state.enemyDefeated).toBe(true);
    expect(result.state.playerHp).toEqual(result.state.playerMaxHp);
  });
  it("produces equivalent combat state when elapsed time is split into smaller steps", () => {
    const initial = createCombatState(createCharacterState(), enemyCatalog[0]);
    const whole = advanceCombat(initial, 3_700).state;
    let split = initial;
    for (let index = 0; index < 37; index += 1) split = advanceCombat(split, 100).state;
    expect(split.enemyHp).toEqual(whole.enemyHp);
    expect(toNumber(split.playerHp)).toBeCloseTo(toNumber(whole.playerHp), 8);
    expect(split.elapsedMs).toBeCloseTo(whole.elapsedMs);
    expect(split.nextPlayerAttackAtMs).toBe(whole.nextPlayerAttackAtMs);
    expect(split.nextEnemyAttackAtMs).toBe(whole.nextEnemyAttackAtMs);
  });
});
