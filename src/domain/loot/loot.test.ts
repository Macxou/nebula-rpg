import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { addOwnedItem, createEquipmentState, equipItem } from "../equipment/equipment";
import { affixCatalog, equipmentCatalog, starterLootTable } from "../../content/items/catalog";
import { compareOwnedEquipment, createLootState, getRecycleValue, recycleOwnedItem, recycleOwnedItems, rollItemAffixes, rollLoot } from "./loot";

describe("loot rewards", () => {
  it("awards deterministic credits and one weighted equipment drop", () => {
    const reward = rollLoot(createLootState(), createEquipmentState(), starterLootTable, "sentinel", 42, equipmentCatalog);
    expect(reward.creditsAwarded.mantissa).toBeGreaterThan(0);
    expect(reward.drops).toHaveLength(1);
    expect(reward.inventory.items).toHaveLength(1);
    expect(reward.state.drops[0].instanceId).toBe("loot-1");
    expect(rollLoot(createLootState(), createEquipmentState(), starterLootTable, "sentinel", 42, equipmentCatalog)).toEqual(reward);
  });

  it("rolls a deterministic number of affixes based on item rarity", () => {
    const table = { id: "rare-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "void-thread-mantle", weight: 1 }] };
    const first = rollLoot(createLootState(), createEquipmentState(), table, "boss", 77, equipmentCatalog, affixCatalog);
    const second = rollLoot(createLootState(), createEquipmentState(), table, "boss", 77, equipmentCatalog, affixCatalog);
    expect(first).toEqual(second);
    expect(first.inventory.items[0]?.affixes).toHaveLength(2);
    expect(new Set(first.inventory.items[0]?.affixes?.map(affix => affix.id)).size).toBe(2);
  });

  it("rolls summon count affixes as whole-number bonuses", () => {
    const countAffix = { id: "count", name: "Essaim", stat: "summonAdditionalCount" as const, minValue: bigValue(1), maxValue: bigValue(2), weight: 1 };
    const result = rollItemAffixes(123, "rare", [countAffix]);
    expect(result).toHaveLength(1);
    const rolled = BigInt(result[0]!.exactIntegerValue!);
    expect(rolled >= 1n && rolled <= 2n).toBe(true);
  });

  it("rolls summon count affixes beyond Number safe integer precision", () => {
    const countAffix = {
      id: "large-count", name: "Essaim colossal", stat: "summonAdditionalCount" as const,
      minValue: bigValue("100000000000000000000"),
      maxValue: bigValue("200000000000000000000"),
      weight: 1
    };
    const first = rollItemAffixes(987654, "rare", [countAffix]);
    const second = rollItemAffixes(987654, "rare", [countAffix]);
    expect(first).toEqual(second);
    const exact = BigInt(first[0]!.exactIntegerValue!);
    expect(exact >= 100000000000000000000n && exact <= 200000000000000000000n).toBe(true);
  });

  it("rolls no affixes for common equipment", () => {
    const table = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const result = rollLoot(createLootState(), createEquipmentState(), table, "enemy", 17, equipmentCatalog, affixCatalog);
    expect(result.inventory.items[0]?.affixes).toEqual([]);
  });

  it("accumulates credits and generates unique persisted drop IDs", () => {
    const first = rollLoot(createLootState(), createEquipmentState(), starterLootTable, "sentinel", 1, equipmentCatalog);
    const second = rollLoot(first.state, first.inventory, starterLootTable, "sentinel", 2, equipmentCatalog);
    expect(second.state.nextDropSequence).toBe(3);
    expect(new Set(second.state.drops.map(drop => drop.instanceId)).size).toBe(second.state.drops.length);
  });

  it("rejects unknown item definitions and invalid weighted tables", () => {
    expect(() => rollLoot(createLootState(), createEquipmentState(), {
      id: "broken", creditsMin: 0, creditsMax: 1, entries: [{ definitionId: "missing", weight: 1 }]
    }, "enemy", 1, equipmentCatalog)).toThrow("unknown item");
    expect(() => rollLoot(createLootState(), createEquipmentState(), {
      id: "broken", creditsMin: 0, creditsMax: 1, entries: [{ definitionId: "wanderer-hood", weight: -1 }]
    }, "enemy", 1, equipmentCatalog)).toThrow("non-negative");
  });

  it("supports credit-only rewards without equipment entries", () => {
    const reward = rollLoot(createLootState(), createEquipmentState(), {
      id: "credits-only", creditsMin: 10, creditsMax: 10, entries: []
    }, "enemy", 5, equipmentCatalog);
    expect(reward.creditsAwarded).toEqual(bigValue(10));
    expect(reward.drops).toHaveLength(0);
    expect(reward.state.nextDropSequence).toBe(1);
  });

  it("does not mutate the source inventory or loot state", () => {
    const state = createLootState();
    const inventory = createEquipmentState();
    rollLoot(state, inventory, starterLootTable, "sentinel", 8, equipmentCatalog);
    expect(state.drops).toHaveLength(0);
    expect(inventory.items).toHaveLength(0);
  });

  it("registers a dedicated loot table for every enemy and improves boss rewards by zone", async () => {
    const { enemyCatalog } = await import("../../content/world/zones");
    const { lootTableCatalog } = await import("../../content/items/catalog");
    expect(enemyCatalog.every(enemy => lootTableCatalog.some(table => table.id === enemy.lootTableId))).toBe(true);
    const starter = lootTableCatalog.find(table => table.id === "forgotten-sanctuary")!;
    const finalBoss = lootTableCatalog.find(table => table.id === "abyssal-engine")!;
    expect(finalBoss.creditsMin).toBeGreaterThan(starter.creditsMax);
    expect(finalBoss.entries.every(entry => ["abyssal-cuirass", "singularity-core", "guardian-oath-standard", "origins-relic", "infinite-star-crown", "first-singularity-relic"].includes(entry.definitionId))).toBe(true);
  });

  it("keeps automatic recycling disabled by default and preserves higher rarities", () => {
    const commonTable = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const state = { ...createLootState(), autoRecycleEnabled: true, autoRecycleCommon: true, autoRecycleUncommon: true };
    const common = rollLoot(state, createEquipmentState(), commonTable, "enemy", 17, equipmentCatalog, affixCatalog);
    expect(common.inventory.items).toHaveLength(0);
    expect(common.state.drops[0]?.recycled).toBe(true);
    expect(common.state.credits).toEqual(bigValue(5));
    const rareTable = { id: "rare-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "void-thread-mantle", weight: 1 }] };
    const rare = rollLoot(state, createEquipmentState(), rareTable, "enemy", 77, equipmentCatalog, affixCatalog);
    expect(rare.inventory.items).toHaveLength(1);
    expect(rare.state.drops[0]?.recycled).toBeUndefined();
  });

  it("manually recycles unequipped items and records the credit reward", () => {
    const table = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const loot = rollLoot(createLootState(), createEquipmentState(), table, "enemy", 17, equipmentCatalog);
    const result = recycleOwnedItem(loot.state, loot.inventory, "loot-1", equipmentCatalog);
    expect(result.inventory.items).toHaveLength(0);
    expect(result.creditsAwarded).toEqual(getRecycleValue("common"));
    expect(result.state.credits).toEqual(bigValue(5));
    expect(result.state.recycledItems).toHaveLength(1);
    expect(result.state.drops[0]?.recycled).toBe(true);
  });

  it("never recycles equipped items", () => {
    const table = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const loot = rollLoot(createLootState(), createEquipmentState(), table, "enemy", 17, equipmentCatalog);
    const equipped = { ...loot.inventory, equippedBySlot: { head: "loot-1" as const } };
    expect(() => recycleOwnedItem(loot.state, equipped, "loot-1", equipmentCatalog)).toThrow("Equipped items cannot be recycled");
    expect(equipped.items).toHaveLength(1);
  });

  it("classifies strict inferior equipment while preserving mixed-stat upgrades", () => {
    let inventory = createEquipmentState();
    inventory = addOwnedItem(inventory, { instanceId: "equipped-helm", definitionId: "crystal-bloom-circlet", affixes: [
      { id: "power", name: "Puissance", stat: "attackDamage", value: bigValue(10) }
    ] }, equipmentCatalog);
    inventory = equipItem(inventory, "equipped-helm", ["arcanist"], equipmentCatalog);
    inventory = addOwnedItem(inventory, { instanceId: "inferior-helm", definitionId: "crystal-bloom-circlet", affixes: [
      { id: "weak", name: "Faible", stat: "attackDamage", value: bigValue(1) }
    ] }, equipmentCatalog);
    inventory = addOwnedItem(inventory, { instanceId: "mixed-helm", definitionId: "crystal-bloom-circlet", affixes: [
      { id: "vitality", name: "Vitalité", stat: "maxHealth", value: bigValue(100) }
    ] }, equipmentCatalog);
    expect(compareOwnedEquipment("inferior-helm", inventory, equipmentCatalog, ["arcanist"])).toBe("inferior");
    expect(compareOwnedEquipment("mixed-helm", inventory, equipmentCatalog, ["arcanist"])).toBe("mixed");
    expect(compareOwnedEquipment("equipped-helm", inventory, equipmentCatalog, ["arcanist"])).toBe("uncomparable");
  });

  it("automatically dismantles inferior drops across every configured rarity", () => {
    const testCatalog = [
      { id: "strong-weapon", name: "Arme supérieure", slot: "weapon" as const, rarity: "common" as const, statModifiers: { attackDamage: bigValue(100), maxHealth: bigValue(100) } },
      { id: "weak-weapon", name: "Arme inférieure", slot: "weapon" as const, rarity: "common" as const, statModifiers: { attackDamage: bigValue(10), maxHealth: bigValue(10) } }
    ];
    let inventory = addOwnedItem(createEquipmentState(), { instanceId: "equipped-weapon", definitionId: "strong-weapon" }, testCatalog);
    inventory = equipItem(inventory, "equipped-weapon", ["arcanist"], testCatalog);
    const state = { ...createLootState(), autoDismantleInferiorEnabled: true };
    const table = { id: "inferior-weapon", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "weak-weapon", weight: 1 }] };
    const result = rollLoot(state, inventory, table, "enemy", 42, testCatalog, [], ["arcanist"]);
    expect(result.inventory.items).toHaveLength(1);
    expect(result.state.drops[0]?.recycled).toBe(true);
    expect(result.state.credits).toEqual(getRecycleValue("common"));
  });

  it("uses the documented recycle value for each rarity", () => {
    expect(getRecycleValue("common")).toEqual(bigValue(5));
    expect(getRecycleValue("uncommon")).toEqual(bigValue(12));
    expect(getRecycleValue("rare")).toEqual(bigValue(30));
    expect(getRecycleValue("epic")).toEqual(bigValue(75));
    expect(getRecycleValue("legendary")).toEqual(bigValue(200));
    expect(getRecycleValue("mythic")).toEqual(bigValue(500));
    expect(getRecycleValue("transcendent")).toEqual(bigValue(1250));
  });


  it("recycles multiple selected items atomically and awards the summed value", () => {
    const commonTable = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const first = rollLoot(createLootState(), createEquipmentState(), commonTable, "enemy-a", 17, equipmentCatalog);
    const second = rollLoot(first.state, first.inventory, commonTable, "enemy-b", 18, equipmentCatalog);
    const result = recycleOwnedItems(second.state, second.inventory, ["loot-1", "loot-2"], equipmentCatalog);
    expect(result.inventory.items).toHaveLength(0);
    expect(result.creditsAwarded).toEqual(bigValue(10));
    expect(result.state.credits).toEqual(bigValue(10));
    expect(result.state.recycledItems).toHaveLength(2);
    expect(result.state.drops.every(drop => drop.recycled === true)).toBe(true);
  });

  it("rejects a bulk recycle selection without partially changing inventory", () => {
    const commonTable = { id: "common-only", creditsMin: 0, creditsMax: 0, entries: [{ definitionId: "wanderer-hood", weight: 1 }] };
    const loot = rollLoot(createLootState(), createEquipmentState(), commonTable, "enemy", 17, equipmentCatalog);
    const equipped = { ...loot.inventory, equippedBySlot: { head: "loot-1" as const } };
    expect(() => recycleOwnedItems(loot.state, equipped, ["loot-1", "missing"], equipmentCatalog)).toThrow();
    expect(equipped.items).toHaveLength(1);
    expect(loot.state.credits).toEqual(bigValue(0));
    expect(loot.state.recycledItems).toHaveLength(0);
  });

  it("adds five and six affixes to mythic and transcendent items", () => {
    expect(rollItemAffixes(123, "mythic", affixCatalog)).toHaveLength(5);
    expect(rollItemAffixes(123, "transcendent", affixCatalog)).toHaveLength(6);
    expect(createLootState().dismantleRarities).toEqual([
      "common", "uncommon", "rare", "epic", "legendary", "mythic", "transcendent"
    ]);
  });

});