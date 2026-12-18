import { BIG_ZERO, addBigValues, bigValue, compareBigValues, multiplyBigValues, subtractBigValues, type BigValue } from "../combat/bigValue";
import { addOwnedItem, countAffixValueToIntegerString, getEquipmentBonuses, getEquipmentSummonModifiers, removeOwnedItem, type AffixDefinition, type EquipmentDefinition, type EquipmentState, type ItemRarity, type RolledItemAffix } from "../equipment/equipment";
import type { ClassId } from "../../content/classes/catalog";

export interface LootDrop {
  instanceId: string;
  definitionId: string;
  sourceId: string;
  obtainedAtSequence: number;
  recycled?: boolean;
  recycleCreditsAwarded?: BigValue;
}
export interface RecycledLootItem {
  instanceId: string;
  definitionId: string;
  rarity: ItemRarity;
  creditsAwarded: BigValue;
  sourceId: string;
  recycledAtSequence: number;
}
export interface LootState {
  credits: BigValue;
  drops: LootDrop[];
  nextDropSequence: number;
  autoRecycleEnabled?: boolean;
  autoRecycleCommon?: boolean;
  autoRecycleUncommon?: boolean;
  autoDismantleInferiorEnabled?: boolean;
  dismantleRarities?: ItemRarity[];
  recycledItems?: RecycledLootItem[];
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
const RECYCLE_CREDITS_BY_RARITY: Record<ItemRarity, number> = {
  common: 5, uncommon: 12, rare: 30, epic: 75, legendary: 200, mythic: 500, transcendent: 1250
};
export function getRecycleValue(rarity: ItemRarity): BigValue {
  return bigValue(RECYCLE_CREDITS_BY_RARITY[rarity]);
}
export function createLootState(): LootState {
  return {
    credits: bigValue(0), drops: [], nextDropSequence: 1,
    autoRecycleEnabled: false, autoRecycleCommon: false, autoRecycleUncommon: false,
    autoDismantleInferiorEnabled: false, dismantleRarities: ["common", "uncommon", "rare", "epic", "legendary", "mythic", "transcendent"],
    recycledItems: []
  };
}
export type EquipmentComparison = "inferior" | "superior" | "equivalent" | "mixed" | "uncomparable";

/** Compares a candidate against the currently equipped item in its slot, including summon modifiers and affixes. */
export function compareOwnedEquipment(
  instanceId: string,
  inventory: EquipmentState,
  catalog: readonly EquipmentDefinition[],
  activeClassIds: readonly ClassId[]
): EquipmentComparison {
  const owned = inventory.items.find(item => item.instanceId === instanceId);
  if (!owned) return "uncomparable";
  const definition = catalog.find(item => item.id === owned.definitionId);
  if (!definition || (definition.classRestrictions?.length && !definition.classRestrictions.some(id => activeClassIds.includes(id)))) return "uncomparable";
  const currentId = inventory.equippedBySlot[definition.slot];
  if (!currentId || currentId === instanceId) return "uncomparable";
  const candidateInventory = { ...inventory, equippedBySlot: { ...inventory.equippedBySlot, [definition.slot]: instanceId } };
  const before = getEquipmentBonuses(inventory, catalog, activeClassIds);
  const after = getEquipmentBonuses(candidateInventory, catalog, activeClassIds);
  const beforeSummons = getEquipmentSummonModifiers(inventory, catalog, activeClassIds);
  const afterSummons = getEquipmentSummonModifiers(candidateInventory, catalog, activeClassIds);
  const comparisons = [
    compareBigValues(after.attackDamage, before.attackDamage),
    compareBigValues(after.maxHealth, before.maxHealth),
    compareBigValues(after.attackSpeed, before.attackSpeed),
    BigInt(afterSummons.additionalCount) === BigInt(beforeSummons.additionalCount) ? 0 : BigInt(afterSummons.additionalCount) > BigInt(beforeSummons.additionalCount) ? 1 : -1,
    BigInt(afterSummons.countMultiplier) === BigInt(beforeSummons.countMultiplier) ? 0 : BigInt(afterSummons.countMultiplier) > BigInt(beforeSummons.countMultiplier) ? 1 : -1,
    compareBigValues(afterSummons.healthMultiplier, beforeSummons.healthMultiplier),
    compareBigValues(afterSummons.damageMultiplier, beforeSummons.damageMultiplier),
    compareBigValues(afterSummons.defenseMultiplier, beforeSummons.defenseMultiplier),
    afterSummons.attackSpeedMultiplier === beforeSummons.attackSpeedMultiplier ? 0 : afterSummons.attackSpeedMultiplier > beforeSummons.attackSpeedMultiplier ? 1 : -1
  ];
  if (comparisons.every(value => value === 0)) return "equivalent";
  if (comparisons.every(value => value <= 0)) return "inferior";
  if (comparisons.every(value => value >= 0)) return "superior";
  return "mixed";
}

export interface RecycleReward {
  state: LootState;
  inventory: EquipmentState;
  creditsAwarded: BigValue;
}
export function recycleOwnedItems(
  state: LootState,
  inventory: EquipmentState,
  instanceIds: readonly string[],
  catalog: readonly EquipmentDefinition[]
): RecycleReward {
  if (instanceIds.length === 0) throw new Error("At least one item must be selected for recycling");
  if (new Set(instanceIds).size !== instanceIds.length) throw new Error("An item cannot be recycled more than once");
  const equippedIds = new Set(Object.values(inventory.equippedBySlot).filter((id): id is string => !!id));
  const selected = instanceIds.map(instanceId => {
    const owned = inventory.items.find(item => item.instanceId === instanceId);
    if (!owned) throw new Error("Item is not owned: " + instanceId);
    if (equippedIds.has(instanceId)) throw new Error("Equipped items cannot be recycled");
    const definition = catalog.find(item => item.id === owned.definitionId);
    if (!definition) throw new Error("Unknown item definition: " + owned.definitionId);
    return { owned, definition, credits: getRecycleValue(definition.rarity) };
  });

  // Validate the entire selection before changing either state: the operation is atomic.
  let nextInventory = inventory;
  let creditsAwarded = BIG_ZERO;
  const previousHistory = state.recycledItems ?? [];
  const recycledItems = [...previousHistory];
  const recycledById = new Map<string, BigValue>();
  for (const [index, item] of selected.entries()) {
    nextInventory = removeOwnedItem(nextInventory, item.owned.instanceId);
    creditsAwarded = addBigValues(creditsAwarded, item.credits);
    recycledById.set(item.owned.instanceId, item.credits);
    recycledItems.push({
      instanceId: item.owned.instanceId,
      definitionId: item.definition.id,
      rarity: item.definition.rarity,
      creditsAwarded: item.credits,
      sourceId: state.drops.find(drop => drop.instanceId === item.owned.instanceId)?.sourceId ?? "inventory",
      recycledAtSequence: previousHistory.length + index
    });
  }
  return {
    state: {
      ...state,
      credits: addBigValues(state.credits, creditsAwarded),
      recycledItems,
      drops: state.drops.map(drop => {
        const value = recycledById.get(drop.instanceId);
        return value ? { ...drop, recycled: true, recycleCreditsAwarded: value } : drop;
      })
    },
    inventory: nextInventory,
    creditsAwarded
  };
}

export function recycleOwnedItem(
  state: LootState,
  inventory: EquipmentState,
  instanceId: string,
  catalog: readonly EquipmentDefinition[]
): RecycleReward {
  return recycleOwnedItems(state, inventory, [instanceId], catalog);
}
function seededUnit(seed: number): number {
  let value = seed >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return (value >>> 0) / 0x100000000;
}
function seededBigIntInclusive(seed: number, minimum: bigint, maximum: bigint): bigint {
  if (minimum < 0n || maximum < minimum) throw new RangeError("Invalid integer affix range");
  const range = maximum - minimum + 1n;
  if (range === 1n) return minimum;
  const bitLength = range.toString(2).length;
  const mask = (1n << BigInt(bitLength)) - 1n;
  const chunkCount = Math.ceil(bitLength / 32);
  for (let attempt = 0; ; attempt += 1) {
    let state = (seed ^ Math.imul(attempt + 1, 0x9e3779b9)) >>> 0;
    let candidate = 0n;
    for (let chunk = 0; chunk < chunkCount; chunk += 1) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      candidate = (candidate << 32n) | BigInt(state);
    }
    candidate &= mask;
    if (candidate < range) return minimum + candidate;
  }
}

const AFFIX_COUNT_BY_RARITY = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5, transcendent: 6 } as const;

export function affixCountForRarity(rarity: EquipmentDefinition["rarity"]): number {
  return AFFIX_COUNT_BY_RARITY[rarity];
}

/** Deterministic weighted affix selection without replacement. */
export function rollItemAffixes(seed: number, rarity: EquipmentDefinition["rarity"], catalog: readonly AffixDefinition[]): RolledItemAffix[] {
  const count = Math.min(affixCountForRarity(rarity), catalog.length);
  const pool = [...catalog];
  const result: RolledItemAffix[] = [];
  for (let index = 0; index < count; index += 1) {
    const totalWeight = pool.reduce((sum, affix) => sum + affix.weight, 0);
    if (!Number.isFinite(totalWeight) || totalWeight <= 0) break;
    let cursor = seededUnit((seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0) * totalWeight;
    const selectedIndex = pool.findIndex(affix => { cursor -= affix.weight; return cursor < 0; });
    if (selectedIndex < 0) break;
    const [selected] = pool.splice(selectedIndex, 1);
    const unit = seededUnit((seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0);
    let amount: BigValue;
    let exactIntegerValue: string | undefined;
    if (selected.stat === "summonAdditionalCount" || selected.stat === "summonCountMultiplier") {
      const allowZero = selected.stat === "summonAdditionalCount";
      const min = BigInt(countAffixValueToIntegerString(selected.minValue, selected.id + " minimum", allowZero));
      const max = BigInt(countAffixValueToIntegerString(selected.maxValue, selected.id + " maximum", allowZero));
      exactIntegerValue = seededBigIntInclusive((seed ^ Math.imul(index + 1, 0xc2b2ae35)) >>> 0, min, max).toString();
      amount = bigValue(exactIntegerValue);
    } else {
      const range = subtractBigValues(selected.maxValue, selected.minValue);
      amount = addBigValues(selected.minValue, multiplyBigValues(range, bigValue(unit)));
    }
    result.push({ id: selected.id, name: selected.name, stat: selected.stat, value: amount, exactIntegerValue });
  }
  return result;
}

/** Deterministic reward roll: one weighted item at most, plus a seeded credit amount. */
export function rollLoot(
  state: LootState,
  inventory: EquipmentState,
  table: LootTable,
  sourceId: string,
  seed: number,
  catalog: readonly EquipmentDefinition[],
  affixCatalog: readonly AffixDefinition[] = [],
  activeClassIds: readonly ClassId[] = ["arcanist"]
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
      const definition = catalog.find(item => item.id === selected.definitionId);
      if (!definition) throw new Error("Loot table references unknown item: " + selected.definitionId);
      for (const affix of affixCatalog) {
        if (!affix.id.trim() || !affix.name.trim() || !Number.isFinite(affix.weight) || affix.weight < 0 ||
            compareBigValues(affix.minValue, BIG_ZERO) < 0 || compareBigValues(affix.maxValue, affix.minValue) < 0) {
          throw new RangeError("Invalid affix catalog definition: " + affix.id);
        }
      }
      const sequence = state.nextDropSequence;
      const instanceId = "loot-" + sequence;
      if (inventory.items.some(item => item.instanceId === instanceId)) throw new Error("Loot item ID already exists: " + instanceId);
      const drop: LootDrop = { instanceId, definitionId: selected.definitionId, sourceId, obtainedAtSequence: sequence };
      const affixes = rollItemAffixes(seed ^ 0x27d4eb2d, definition.rarity, affixCatalog);
      const shouldAutoRecycle = state.autoRecycleEnabled === true &&
        ((definition.rarity === "common" && state.autoRecycleCommon === true) ||
         (definition.rarity === "uncommon" && state.autoRecycleUncommon === true));
      const candidateInventory = addOwnedItem(inventory, { instanceId, definitionId: drop.definitionId, affixes }, catalog);
      const shouldAutoDismantleInferior = state.autoDismantleInferiorEnabled === true &&
        (state.dismantleRarities ?? ["common", "uncommon", "rare", "epic", "legendary", "mythic", "transcendent"]).includes(definition.rarity) &&
        compareOwnedEquipment(instanceId, candidateInventory, catalog, activeClassIds) === "inferior";
      const shouldRecycleDrop = shouldAutoRecycle || shouldAutoDismantleInferior;
      const recycleCredits = shouldRecycleDrop ? getRecycleValue(definition.rarity) : undefined;
      const recordedDrop: LootDrop = shouldRecycleDrop
        ? { ...drop, recycled: true, recycleCreditsAwarded: recycleCredits }
        : drop;
      if (shouldRecycleDrop && recycleCredits) {
        nextState.credits = addBigValues(nextState.credits, recycleCredits);
        nextState.recycledItems = [...(state.recycledItems ?? []), {
          instanceId, definitionId: definition.id, rarity: definition.rarity,
          creditsAwarded: recycleCredits, sourceId, recycledAtSequence: state.recycledItems?.length ?? 0
        }];
      } else {
        nextInventory = candidateInventory;
      }
      drops.push(recordedDrop);
      nextState.drops = [...state.drops, recordedDrop];
      nextState.nextDropSequence = sequence + 1;
    }
  }
  return { state: nextState, inventory: nextInventory, creditsAwarded, drops };
}
