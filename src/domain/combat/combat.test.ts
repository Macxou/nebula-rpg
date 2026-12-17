import { describe, expect, it } from "vitest";
import { advanceCombat, changeAttackSpeed, createCombatState } from "./combat";

describe("combat simulation", () => {
  it("uses attack speed to determine attack cadence", () => {
    const start = createCombatState();
    const result = advanceCombat(start, 800);
    expect(result.state.attackCount).toBe(1);
    expect(result.events[0]?.atMs).toBe(800);
    expect(advanceCombat(result.state, 799).state.attackCount).toBe(1);
    expect(advanceCombat(result.state, 800).state.attackCount).toBe(2);
  });

  it("preserves relative progress when attack speed changes", () => {
    const start = { ...createCombatState(), elapsedMs: 400, nextAttackAtMs: 800 };
    const faster = changeAttackSpeed(start, 2);
    expect(faster.nextAttackAtMs).toBe(650);
  });

  it("stops attacking after an enemy is defeated", () => {
    const start = { ...createCombatState(), enemyHp: 42 };
    const result = advanceCombat(start, 10_000);
    expect(result.state.defeated).toBe(true);
    expect(result.state.attackCount).toBe(1);
    expect(result.events).toHaveLength(1);
  });

  it("rejects invalid elapsed time", () => {
    expect(() => advanceCombat(createCombatState(), -1)).toThrow(RangeError);
  });
});