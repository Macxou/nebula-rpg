import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { equipmentCatalog } from "../../content/items/catalog";
import {
  addOwnedItem, calculateCharacterStats, createEquipmentState, EQUIPMENT_SLOTS, equipItem,
  getEquipmentBonuses, getEquipmentSummonModifiers, getEquipmentUpgradeCost, removeOwnedItem, unequipItem, upgradeOwnedItem
} from "./equipment";

describe("inventory and equipment", () => {
  it("defines twelve distinct equipment slots and provides an item for each", () => {
    expect(EQUIPMENT_SLOTS).toHaveLength(12);
    expect(new Set(EQUIPMENT_SLOTS).size).toBe(12);
    for (const slot of EQUIPMENT_SLOTS) {
      expect(equipmentCatalog.some(item => item.slot === slot), slot).toBe(true);
    }
  });

  it("adds owned item instances without duplicating IDs", () => {
    const state = createEquipmentState();
    const next = addOwnedItem(state, { instanceId: "focus-1", definitionId: "arcanist-astral-focus" }, equipmentCatalog);
    expect(next.items).toHaveLength(1);
    expect(() => addOwnedItem(next, { instanceId: "focus-1", definitionId: "arcanist-astral-focus" }, equipmentCatalog)).toThrow("already exists");
    expect(() => addOwnedItem(next, { instanceId: "bad-1", definitionId: "missing" }, equipmentCatalog)).toThrow("Unknown item");
  });

  it("equips owned items by slot and leaves replaced items in inventory", () => {
    let state = createEquipmentState();
    state = addOwnedItem(state, { instanceId: "hood-1", definitionId: "wanderer-hood" }, equipmentCatalog);
    state = addOwnedItem(state, { instanceId: "hood-2", definitionId: "wanderer-hood" }, equipmentCatalog);
    state = equipItem(state, "hood-1", ["arcanist"], equipmentCatalog);
    state = equipItem(state, "hood-2", ["arcanist"], equipmentCatalog);
    expect(state.equippedBySlot.head).toBe("hood-2");
    expect(state.items).toHaveLength(2);
  });

  it("enforces class restrictions and allows shared items", () => {
    let state = addOwnedItem(createEquipmentState(), { instanceId: "focus-1", definitionId: "arcanist-astral-focus" }, equipmentCatalog);
    expect(() => equipItem(state, "focus-1", ["guardian"], equipmentCatalog)).toThrow("incompatible");
    state = addOwnedItem(state, { instanceId: "ring-1", definitionId: "prismatic-ring" }, equipmentCatalog);
    expect(equipItem(state, "ring-1", ["guardian"], equipmentCatalog).equippedBySlot.ring).toBe("ring-1");
  });

  it("aggregates equipment modifiers with base stats", () => {
    let state = createEquipmentState();
    state = addOwnedItem(state, { instanceId: "focus-1", definitionId: "arcanist-astral-focus" }, equipmentCatalog);
    state = addOwnedItem(state, { instanceId: "hood-1", definitionId: "wanderer-hood" }, equipmentCatalog);
    state = equipItem(state, "focus-1", ["arcanist"], equipmentCatalog);
    state = equipItem(state, "hood-1", ["arcanist"], equipmentCatalog);
    const bonuses = getEquipmentBonuses(state, equipmentCatalog);
    expect(bonuses.attackDamage).toEqual(bigValue(8));
    expect(bonuses.maxHealth).toEqual(bigValue(12));
    const stats = calculateCharacterStats({
      attackDamage: bigValue(42), maxHealth: bigValue(120), attackSpeed: bigValue("1.25")
    }, state, equipmentCatalog);
    expect(stats.attackDamage).toEqual(bigValue(50));
    expect(stats.maxHealth).toEqual(bigValue(132));
    expect(stats.attackSpeed).toEqual(bigValue("1.30"));
  });

  it("disables class-restricted base stats after switching to an incompatible class", () => {
    let state = addOwnedItem(createEquipmentState(), { instanceId: "focus-1", definitionId: "arcanist-astral-focus" }, equipmentCatalog);
    state = equipItem(state, "focus-1", ["arcanist"], equipmentCatalog);
    expect(getEquipmentBonuses(state, equipmentCatalog, ["arcanist"]).attackDamage).toEqual(bigValue(8));
    expect(getEquipmentBonuses(state, equipmentCatalog, ["guardian"]).attackDamage).toEqual(bigValue(0));
  });

  it("adds rolled affixes to the equipment stat totals", () => {
    let state = addOwnedItem(createEquipmentState(), {
      instanceId: "affixed-ring",
      definitionId: "prismatic-ring",
      affixes: [
        { id: "power", name: "Puissance", stat: "attackDamage", value: bigValue(7) },
        { id: "haste", name: "Hâte", stat: "attackSpeed", value: bigValue("0.05") }
      ]
    }, equipmentCatalog);
    state = equipItem(state, "affixed-ring", ["arcanist"], equipmentCatalog);
    const bonuses = getEquipmentBonuses(state, equipmentCatalog);
    expect(bonuses.attackDamage).toEqual(bigValue(11));
    expect(bonuses.attackSpeed).toEqual(bigValue("0.08"));
  });

  it("combines equipment summon quantity and stat multipliers", () => {
    let state = addOwnedItem(createEquipmentState(), {
      instanceId: "drone-controller",
      definitionId: "technomancer-drone-controller",
      affixes: [
        { id: "count", name: "Essaim", stat: "summonAdditionalCount", value: bigValue(2) },
        { id: "multiplicity", name: "Multiplicité", stat: "summonCountMultiplier", value: bigValue(3) },
        { id: "health", name: "Vitalité", stat: "summonHealthMultiplier", value: bigValue(1.2) },
        { id: "damage", name: "Force", stat: "summonDamageMultiplier", value: bigValue(1.15) },
        { id: "defense", name: "Égide", stat: "summonDefenseMultiplier", value: bigValue(1.1) },
        { id: "tempo", name: "Cadence", stat: "summonAttackSpeedMultiplier", value: bigValue(1.05) }
      ]
    }, equipmentCatalog);
    state = equipItem(state, "drone-controller", ["technomancer"], equipmentCatalog);
    const modifiers = getEquipmentSummonModifiers(state, equipmentCatalog);
    expect(modifiers.additionalCount).toBe("2");
    expect(modifiers.countMultiplier).toBe("6");
    expect(modifiers.healthMultiplier).toEqual(bigValue(1.2));
    expect(modifiers.damageMultiplier).toEqual(bigValue(1.15));
    expect(modifiers.defenseMultiplier).toEqual(bigValue(1.1));
    expect(modifiers.attackSpeedMultiplier).toBeCloseTo(1.155);
  });

  it("ignores class-restricted summon gear outside the active build", () => {
    let state = addOwnedItem(createEquipmentState(), { instanceId: "astral-focus", definitionId: "astral-summoner-focus" }, equipmentCatalog);
    state = equipItem(state, "astral-focus", ["arcanist"], equipmentCatalog);
    const modifiers = getEquipmentSummonModifiers(state, equipmentCatalog, ["guardian"]);
    expect(modifiers.countMultiplier).toBe("1");
    expect(modifiers.damageMultiplier).toEqual(bigValue(1));
  });

  it("preserves exact summon count affixes beyond Number precision", () => {
    let state = addOwnedItem(createEquipmentState(), {
      instanceId: "huge-drone-controller",
      definitionId: "technomancer-drone-controller",
      affixes: [{
        id: "huge-count", name: "Essaim colossal", stat: "summonAdditionalCount",
        value: bigValue("100000000000000000000"),
        exactIntegerValue: "100000000000000000000"
      }]
    }, equipmentCatalog);
    state = equipItem(state, "huge-drone-controller", ["technomancer"], equipmentCatalog);
    const modifiers = getEquipmentSummonModifiers(state, equipmentCatalog, ["technomancer"]);
    expect(modifiers.additionalCount).toBe("100000000000000000000");
  });

  it("rejects fractional summon count affixes", () => {
    let state = addOwnedItem(createEquipmentState(), {
      instanceId: "fractional-count",
      definitionId: "technomancer-drone-controller",
      affixes: [{ id: "count", name: "Essaim", stat: "summonAdditionalCount", value: bigValue(1.5) }]
    }, equipmentCatalog);
    state = equipItem(state, "fractional-count", ["technomancer"], equipmentCatalog);
    expect(() => getEquipmentSummonModifiers(state, equipmentCatalog)).toThrow("integer");
  });

  it("rejects invalid and duplicate affixes", () => {
    expect(() => addOwnedItem(createEquipmentState(), {
      instanceId: "bad-affix", definitionId: "prismatic-ring",
      affixes: [
        { id: "same", name: "A", stat: "attackDamage", value: bigValue(1) },
        { id: "same", name: "B", stat: "maxHealth", value: bigValue(1) }
      ]
    }, equipmentCatalog)).toThrow("unique");
  });

  it("requires unequipping before removing an item", () => {
    let state = addOwnedItem(createEquipmentState(), { instanceId: "hood-1", definitionId: "wanderer-hood" }, equipmentCatalog);
    state = equipItem(state, "hood-1", ["arcanist"], equipmentCatalog);
    expect(() => removeOwnedItem(state, "hood-1")).toThrow("Unequip");
    state = unequipItem(state, "head");
    expect(removeOwnedItem(state, "hood-1").items).toHaveLength(0);
  });
  it("reinforces owned equipment without losing affixes and scales its combat bonuses", () => {
    const initial = addOwnedItem(createEquipmentState(), {
      instanceId: "reinforced-ring",
      definitionId: "prismatic-ring",
      affixes: [{ id: "power", name: "Puissance", stat: "attackDamage", value: bigValue(2) }]
    }, equipmentCatalog);
    const first = upgradeOwnedItem(initial, "reinforced-ring", equipmentCatalog);
    expect(first.cost).toEqual(bigValue(20));
    expect(first.nextLevel).toBe(1);
    expect(first.state.items[0]?.upgradeLevel).toBe(1);
    expect(first.state.items[0]?.affixes).toEqual(initial.items[0]?.affixes);
    expect(initial.items[0]?.upgradeLevel).toBeUndefined();
    const equipped = equipItem(first.state, "reinforced-ring", ["arcanist"], equipmentCatalog);
    expect(getEquipmentBonuses(equipped, equipmentCatalog).attackDamage).toEqual(bigValue("6.3"));
    expect(getEquipmentUpgradeCost("uncommon", 1)).toEqual(bigValue(80));
  });

  it("keeps discrete summon counts integer while reinforcing continuous summon modifiers", () => {
    let inventory = addOwnedItem(createEquipmentState(), {
      instanceId: "reinforced-controller",
      definitionId: "technomancer-drone-controller",
      affixes: [
        { id: "count", name: "Essaim", stat: "summonAdditionalCount", value: bigValue(2) },
        { id: "damage", name: "Force", stat: "summonDamageMultiplier", value: bigValue(1.2) }
      ]
    }, equipmentCatalog);
    inventory = equipItem(inventory, "reinforced-controller", ["technomancer"], equipmentCatalog);
    const reinforced = upgradeOwnedItem(inventory, "reinforced-controller", equipmentCatalog).state;
    const before = getEquipmentSummonModifiers(inventory, equipmentCatalog);
    const after = getEquipmentSummonModifiers(reinforced, equipmentCatalog);
    expect(after.additionalCount).toBe(before.additionalCount);
    expect(after.countMultiplier).toBe(before.countMultiplier);
    expect(after.damageMultiplier).not.toEqual(before.damageMultiplier);
  });

  it("uses rarity-scaled reinforcement costs and rejects invalid upgrade levels", () => {
    expect(getEquipmentUpgradeCost("mythic", 0)).toEqual(bigValue(750));
    expect(getEquipmentUpgradeCost("transcendent", 0)).toEqual(bigValue(1800));
    expect(() => getEquipmentUpgradeCost("common", -1)).toThrow("non-negative safe integer");
    expect(() => addOwnedItem(createEquipmentState(), {
      instanceId: "invalid-level", definitionId: "wanderer-hood", upgradeLevel: -1
    }, equipmentCatalog)).toThrow("non-negative safe integer");
  });

});
