import { describe, expect, it } from "vitest";
import { createCombatState } from "../../domain/combat/combat";
import { createStarterEquipmentState } from "../../content/items/catalog";
import { applyEquipmentStatsToCombat } from "./applyEquipmentStatsToCombat";

describe("equipment combat integration", () => {
  it("applies equipped bonuses to damage, health and attack speed", () => {
    const combat = applyEquipmentStatsToCombat(createCombatState(), createStarterEquipmentState(), ["arcanist"]);
    expect(combat.playerDamage).toBe(57);
    expect(combat.playerMaxHp).toBe(156);
    expect(combat.attacksPerSecond).toBeCloseTo(1.33);
  });

  it("preserves current HP ratio when maximum health changes", () => {
    const base = { ...createCombatState(), playerHp: 60 };
    const combat = applyEquipmentStatsToCombat(base, createStarterEquipmentState(), ["arcanist"]);
    expect(combat.playerHp / combat.playerMaxHp).toBeCloseTo(0.5);
  });
});
