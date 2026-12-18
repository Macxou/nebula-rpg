import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { combineSummonScalingModifiers, DEFAULT_SUMMON_SCALING, getSummonsForClasses, resolveSummonGroup, summonCatalog } from "./summons";

describe("summon scaling", () => {
  it("combines passive and equipment bonuses multiplicatively", () => {
    const combined = combineSummonScalingModifiers(
      { additionalCount: "1", countMultiplier: "2", healthMultiplier: bigValue(1.2) },
      { additionalCount: "2", countMultiplier: "3", damageMultiplier: bigValue(1.15), attackSpeedMultiplier: 1.1 }
    );
    expect(combined.additionalCount).toBe("3");
    expect(combined.countMultiplier).toBe("6");
    expect(combined.healthMultiplier).toEqual(bigValue(1.2));
    expect(combined.damageMultiplier).toEqual(bigValue(1.15));
    expect(combined.attackSpeedMultiplier).toBe(1.1);
  });

  it("provides summon archetypes for all founding classes", () => {
    expect(new Set(summonCatalog.map(item => item.classId))).toEqual(new Set(["arcanist", "technomancer", "guardian"]));
    expect(getSummonsForClasses(["technomancer"]).map(item => item.id)).toContain("scout-drone");
  });

  it("provides at least one summon archetype for every playable class specialization", async () => {
    const { classCatalog } = await import("../../content/classes/catalog");
    for (const definition of classCatalog.filter(item => item.playable)) {
      for (const specialization of definition.specializations) {
        expect(summonCatalog.some(summon =>
          summon.classId === definition.id && summon.specializationId === specialization.id
        )).toBe(true);
      }
    }
  });

  it("keeps quantity bonuses separate from per-unit stat bonuses", () => {
    const familiar = summonCatalog.find(item => item.id === "astral-familiar")!;
    const group = resolveSummonGroup(familiar, {
      ...DEFAULT_SUMMON_SCALING,
      additionalCount: "2",
      countMultiplier: "3",
      healthMultiplier: bigValue(2),
      damageMultiplier: bigValue(1.5)
    });
    expect(group.count).toBe("9");
    expect(group.statsPerUnit.health).toEqual(bigValue(240));
    expect(group.statsPerUnit.damage).toEqual(bigValue(27));
    expect(group.aggregateHealth).toEqual(bigValue(2160));
    expect(group.aggregateDamagePerAttack).toEqual(bigValue(243));
  });

  it("aggregates large summon groups without allocating one object per summon", () => {
    const drone = summonCatalog.find(item => item.id === "scout-drone")!;
    const group = resolveSummonGroup(drone, {
      ...DEFAULT_SUMMON_SCALING,
      additionalCount: "999999999999999999999999",
      countMultiplier: "100000000000000000000"
    });
    expect(group.count).toBe("100000000000000000000000100000000000000000000");
    expect(group.aggregateDamagePerAttack.exponent).toBeGreaterThan(40);
  });

  it("supports zero damage or defense multipliers but rejects invalid counts", () => {
    const familiar = summonCatalog[0]!;
    const group = resolveSummonGroup(familiar, {
      ...DEFAULT_SUMMON_SCALING, damageMultiplier: bigValue(0), defenseMultiplier: bigValue(0)
    });
    expect(group.statsPerUnit.damage).toEqual(bigValue(0));
    expect(group.statsPerUnit.defense).toEqual(bigValue(0));
    expect(() => resolveSummonGroup(familiar, { ...DEFAULT_SUMMON_SCALING, additionalCount: "-1" })).toThrow("non-negative");
    expect(() => resolveSummonGroup(familiar, { ...DEFAULT_SUMMON_SCALING, countMultiplier: "0" })).toThrow("positive");
  });

  it("validates attack cadence and summon lifetime", () => {
    const familiar = summonCatalog[0]!;
    expect(() => resolveSummonGroup({ ...familiar, baseStats: { ...familiar.baseStats, attacksPerSecond: 0 } })).toThrow("attacksPerSecond");
    expect(() => resolveSummonGroup({ ...familiar, durationMs: 0 })).toThrow("duration");
    expect(() => resolveSummonGroup(familiar, DEFAULT_SUMMON_SCALING, Number.POSITIVE_INFINITY)).toThrow("start time");
  });
});
