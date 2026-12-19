import { describe, expect, it } from "vitest";
import { toNumber } from "../shared/bigValue";
import { createStarterSummonCombatUnit, STARTER_SUMMON } from "./summons";

describe("starter summon", () => {
  it("creates a deterministic combat unit for the first automatic invocation", () => {
    const summon = createStarterSummonCombatUnit();
    expect(summon.id).toBe(STARTER_SUMMON.id);
    expect(summon.name).toBe("Flammèche");
    expect(toNumber(summon.health)).toBe(60);
    expect(toNumber(summon.attackDamage)).toBe(12);
  });
});
