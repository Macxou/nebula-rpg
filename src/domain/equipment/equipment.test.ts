import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { equipmentCatalog } from "../../content/items/catalog";
import {
  addOwnedItem, calculateCharacterStats, createEquipmentState, equipItem,
  getEquipmentBonuses, removeOwnedItem, unequipItem
} from "./equipment";

describe("inventory and equipment", () => {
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
});
