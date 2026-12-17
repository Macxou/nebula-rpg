import { describe, expect, it } from "vitest";
import { bigValue, compareBigValues } from "./bigValue";
import { advanceCombat, changeAttackSpeed, createCombatState } from "./combat";

describe("combat simulation", () => {
  it("creates encounters from their own enemy combat profile", () => {
    const state = createCombatState({ health: bigValue("1e500"), damage: bigValue(77) });
    expect(state.enemyHp).toEqual(bigValue("1e500"));
    expect(state.enemyMaxHp).toEqual(bigValue("1e500"));
    expect(state.enemyDamage).toEqual(bigValue(77));
  });

  it("uses attack speed to determine attack cadence", () => {
    const start = createCombatState();
    const result = advanceCombat(start, 800);
    expect(result.state.attackCount).toBe("1");
    expect(result.events[0]?.atMs).toBe(800);
    expect(advanceCombat(result.state, 799).state.attackCount).toBe("1");
    expect(advanceCombat(result.state, 800).state.attackCount).toBe("2");
  });

  it("preserves relative progress when attack speed changes", () => {
    const start = { ...createCombatState(), elapsedMs: 400, nextAttackAtMs: 800 };
    const faster = changeAttackSpeed(start, 2);
    expect(faster.nextAttackAtMs).toBe(650);
  });

  it("stops attacking after an enemy is defeated", () => {
    const start = { ...createCombatState(), enemyHp: bigValue(42) };
    const result = advanceCombat(start, 10_000);
    expect(result.state.defeated).toBe(true);
    expect(result.state.attackCount).toBe("1");
    expect(result.events).toHaveLength(1);
    expect(compareBigValues(result.state.enemyHp, bigValue(0))).toBe(0);
    expect(result.events[0]?.damage).toEqual(bigValue(42));
  });

  it("supports damage and health far beyond Number.MAX_VALUE", () => {
    const huge = bigValue("9e400");
    const start = { ...createCombatState(), playerDamage: huge, enemyHp: bigValue("1e400") };
    const result = advanceCombat(start, 800);
    expect(result.state.defeated).toBe(true);
    expect(result.events[0]?.damage).toEqual(huge);
  });

  it("rejects invalid elapsed time", () => {
    expect(() => advanceCombat(createCombatState(), -1)).toThrow(RangeError);
  });

  it("increments attack counts beyond Number.MAX_SAFE_INTEGER exactly", () => {
    const start = {
      ...createCombatState(),
      attackCount: "9007199254740991",
      nextAttackAtMs: 0,
      enemyHp: bigValue("1e100"),
      playerDamage: bigValue(1)
    };
    const result = advanceCombat(start, 1);
    expect(result.state.attackCount).toBe("9007199254740992");
    expect(result.events[0]?.id).toBe("9007199254740992");
  });

});