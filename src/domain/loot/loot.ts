import { addBigValues, bigValue, type BigValue } from "../combat/bigValue";
import { addOwnedItem, type EquipmentDefinition, type EquipmentState } from "../equipment/equipment";

export interface LootDrop {
  instanceId: string;
  definitionId: string;
  sourceId: string;
  obtainedAtSequence: number;
}
export interface LootState {
  credits: BigValue;
  drops: LootDrop[];
  nextDropSequence: number;
}
export interface LootTableEntry {
  definitionId: string;
  weight: number;
}
export interface LootTable {
  id: string;
  creditsMin: number;
  creditsMax: number;
  entries: LootTableEntry[];
}
export interface LootReward {
  state: LootState;
  inventory: EquipmentState;
  creditsAwarded: BigValue;
  drops: LootDrop[];
}
export function createLootState(): LootState {
  return { credits: bigValue(0), drops: [], nextDropSequence: 1 };
}
function seededUnit(seed: number): number {
  let value = seed >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return (value >>> 0) / 0x100000000;
}
/** Deterministic reward roll: one weighted item at most, plus a seeded credit amount. */
export function rollLoot(
  state: LootState,
  inventory: EquipmentState,
  table: LootTable,
  sourceId: string,
  seed: number,
  catalog: readonly EquipmentDefinition[]
): LootReward {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new RangeError("Loot seed must be a non-negative safe integer");
  if (!Number.isInteger(table.creditsMin) || !Number.isInteger(table.creditsMax) || table.creditsMin < 0 || table.creditsMax < table.creditsMin) {
    throw new RangeError("Invalid loot credit range");
  }
  if (!table.id.trim() || !sourceId.trim()) throw new Error("Loot table and source IDs are required");
  if (!Number.isSafeInteger(state.nextDropSequence) || state.nextDropSequence < 1) throw new RangeError("Loot sequence must be a positive safe integer");
  if (state.drops.some((drop, index) => !drop.instanceId || state.drops.findIndex(other => other.instanceId === drop.instanceId) !== index)) {
    throw new Error("Loot state contains duplicate or invalid drop IDs");
  }
  if (table.entries.some(entry => !Number.isFinite(entry.weight) || entry.weight < 0)) throw new RangeError("Loot weights must be finite and non-negative");
  const totalWeight = table.entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (!Number.isFinite(totalWeight)) throw new RangeError("Loot weight total overflow");
  const creditsAwarded = bigValue(table.creditsMin + Math.floor(seededUnit(seed) * (table.creditsMax - table.creditsMin + 1)));
  const nextState: LootState = {
    ...state,
    credits: addBigValues(state.credits, creditsAwarded)
  };
  let nextInventory = inventory;
  const drops: LootDrop[] = [];
  if (totalWeight > 0) {
    let cursor = seededUnit(seed ^ 0x9e3779b9) * totalWeight;
    const selected = table.entries.find(entry => {
      cursor -= entry.weight;
      return cursor < 0;
    });
    if (selected) {
      if (!catalog.some(definition => definition.id === selected.definitionId)) {
        throw new Error("Loot table references unknown item: " + selected.definitionId);
      }
      const sequence = state.nextDropSequence;
      const instanceId = "loot-" + sequence;
      if (inventory.items.some(item => item.instanceId === instanceId)) throw new Error("Loot item ID already exists: " + instanceId);
      const drop: LootDrop = { instanceId, definitionId: selected.definitionId, sourceId, obtainedAtSequence: sequence };
      nextInventory = addOwnedItem(nextInventory, { instanceId, definitionId: drop.definitionId }, catalog);
      drops.push(drop);
      nextState.drops = [...state.drops, drop];
      nextState.nextDropSequence = sequence + 1;
    }
  }
  return { state: nextState, inventory: nextInventory, creditsAwarded, drops };
}
