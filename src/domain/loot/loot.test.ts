import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createEquipmentState } from "../equipment/equipment";
import { equipmentCatalog, starterLootTable } from "../../content/items/catalog";
import { createLootState, rollLoot } from "./loot";

describe("loot rewards", () => {
  it("awards deterministic credits and one weighted equipment drop", () => {
    const reward = rollLoot(createLootState(), createEquipmentState(), starterLootTable, "sentinel", 42, equipmentCatalog);
    expect(reward.creditsAwarded.mantissa).toBeGreaterThan(0);
    expect(reward.drops).toHaveLength(1);
    expect(reward.inventory.items).toHaveLength(1);
    expect(reward.state.drops[0].instanceId).toBe("loot-1");
    expect(rollLoot(createLootState(), createEquipmentState(), starterLootTable, "sentinel", 42, equipmentCatalog)).toEqual(reward);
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
});
