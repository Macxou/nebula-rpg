import { describe, expect, it } from "vitest";
import { bigValue, bigValueRatioToNumber } from "../../domain/combat/bigValue";
import { createCombatState } from "../../domain/combat/combat";
import { createStarterEquipmentState } from "../../content/items/catalog";
import { applyEquipmentStatsToCombat } from "./applyEquipmentStatsToCombat";

describe("equipment combat integration", () => {
  it("applies equipped bonuses to damage, health and attack speed", () => {
    const combat = applyEquipmentStatsToCombat(createCombatState(), createStarterEquipmentState(), ["arcanist"]);
    expect(combat.playerDamage).toEqual(bigValue(60));
    expect(combat.playerMaxHp).toEqual(bigValue(178));
    expect(combat.attacksPerSecond).toBeCloseTo(1.33);
  });

  it("preserves current HP ratio when maximum health changes", () => {
    const base = { ...createCombatState(), playerHp: bigValue(60) };
    const combat = applyEquipmentStatsToCombat(base, createStarterEquipmentState(), ["arcanist"]);
    expect(bigValueRatioToNumber(combat.playerHp, combat.playerMaxHp)).toBeCloseTo(0.5);
  });

  it("preserves current HP ratios for values above Number.MAX_VALUE", () => {
    const base = {
      ...createCombatState(),
      playerHp: bigValue("5e400"),
      playerMaxHp: bigValue("1e401")
    };
    const combat = applyEquipmentStatsToCombat(base, createStarterEquipmentState(), ["arcanist"]);
    expect(bigValueRatioToNumber(combat.playerHp, combat.playerMaxHp)).toBeCloseTo(0.5);
  });
});
