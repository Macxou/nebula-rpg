import {
  BIG_ZERO, addBigValues, compareBigValues, type BigValue
} from "../combat/bigValue";
import type { ClassId } from "../../content/classes/catalog";

export const EQUIPMENT_SLOTS = [
  "weapon", "head", "chest", "hands", "legs", "feet", "amulet", "ring"
] as const;
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type EquipmentStat = "attackDamage" | "maxHealth" | "attackSpeed";
export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface EquipmentDefinition {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: ItemRarity;
  classRestrictions?: ClassId[];
  statModifiers: Partial<Record<EquipmentStat, BigValue>>;
}
export interface RolledItemAffix {
  id: string;
  name: string;
  stat: EquipmentStat;
  value: BigValue;
}
export interface AffixDefinition {
  id: string;
  name: string;
  stat: EquipmentStat;
  minValue: BigValue;
  maxValue: BigValue;
  weight: number;
}
export interface OwnedItem {
  instanceId: string;
  definitionId: string;
  affixes?: RolledItemAffix[];
}
export interface EquipmentState {
  items: OwnedItem[];
  equippedBySlot: Partial<Record<EquipmentSlot, string>>;
}
export interface CharacterBaseStats {
  attackDamage: BigValue;
  maxHealth: BigValue;
  attackSpeed: BigValue;
}
export interface CharacterStats extends CharacterBaseStats {}

export function createEquipmentState(): EquipmentState {
  return { items: [], equippedBySlot: {} };
}

export function addOwnedItem(
  state: EquipmentState,
  item: OwnedItem,
  catalog: readonly EquipmentDefinition[]
): EquipmentState {
  if (!item.instanceId.trim()) throw new Error("Item instance ID is required");
  if (state.items.some(existing => existing.instanceId === item.instanceId)) {
    throw new Error("Item instance already exists: " + item.instanceId);
  }
  if (!catalog.some(definition => definition.id === item.definitionId)) {
    throw new Error("Unknown item definition: " + item.definitionId);
  }
  const affixIds = new Set<string>();
  for (const affix of item.affixes ?? []) {
    if (!affix.id.trim() || !affix.name.trim() || affixIds.has(affix.id)) throw new Error("Item affix IDs and names must be unique and non-empty");
    if (!["attackDamage", "maxHealth", "attackSpeed"].includes(affix.stat)) throw new Error("Unknown affix stat: " + affix.stat);
    if (compareBigValues(affix.value, BIG_ZERO) < 0) throw new RangeError("Item affix values cannot be negative");
    affixIds.add(affix.id);
  }
  return { ...state, items: [...state.items, { ...item, affixes: item.affixes ? [...item.affixes] : undefined }] };
}

export function equipItem(
  state: EquipmentState,
  instanceId: string,
  activeClassIds: readonly ClassId[],
  catalog: readonly EquipmentDefinition[]
): EquipmentState {
  const owned = state.items.find(item => item.instanceId === instanceId);
  if (!owned) throw new Error("Item is not owned: " + instanceId);
  const definition = catalog.find(item => item.id === owned.definitionId);
  if (!definition) throw new Error("Unknown item definition: " + owned.definitionId);
  if (
    definition.classRestrictions?.length &&
    !definition.classRestrictions.some(classId => activeClassIds.includes(classId))
  ) {
    throw new Error("Item is incompatible with the active class build");
  }
  return {
    ...state,
    equippedBySlot: { ...state.equippedBySlot, [definition.slot]: instanceId }
  };
}

export function unequipItem(state: EquipmentState, slot: EquipmentSlot): EquipmentState {
  if (!state.equippedBySlot[slot]) return state;
  const equippedBySlot = { ...state.equippedBySlot };
  delete equippedBySlot[slot];
  return { ...state, equippedBySlot };
}

export function removeOwnedItem(state: EquipmentState, instanceId: string): EquipmentState {
  if (Object.values(state.equippedBySlot).includes(instanceId)) {
    throw new Error("Unequip item before removing it");
  }
  const items = state.items.filter(item => item.instanceId !== instanceId);
  if (items.length === state.items.length) return state;
  return { ...state, items };
}

export function getEquipmentBonuses(
  state: EquipmentState,
  catalog: readonly EquipmentDefinition[]
): CharacterStats {
  let attackDamage = BIG_ZERO;
  let maxHealth = BIG_ZERO;
  let attackSpeed = BIG_ZERO;

  for (const instanceId of Object.values(state.equippedBySlot)) {
    if (!instanceId) continue;
    const owned = state.items.find(item => item.instanceId === instanceId);
    if (!owned) throw new Error("Equipped item is missing from inventory: " + instanceId);
    const definition = catalog.find(item => item.id === owned.definitionId);
    if (!definition) throw new Error("Unknown equipped item definition: " + owned.definitionId);
    attackDamage = addBigValues(attackDamage, definition.statModifiers.attackDamage ?? BIG_ZERO);
    maxHealth = addBigValues(maxHealth, definition.statModifiers.maxHealth ?? BIG_ZERO);
    attackSpeed = addBigValues(attackSpeed, definition.statModifiers.attackSpeed ?? BIG_ZERO);
    for (const affix of owned.affixes ?? []) {
      if (affix.stat === "attackDamage") attackDamage = addBigValues(attackDamage, affix.value);
      else if (affix.stat === "maxHealth") maxHealth = addBigValues(maxHealth, affix.value);
      else if (affix.stat === "attackSpeed") attackSpeed = addBigValues(attackSpeed, affix.value);
    }
  }

  return { attackDamage, maxHealth, attackSpeed };
}

export function calculateCharacterStats(
  base: CharacterBaseStats,
  equipment: EquipmentState,
  catalog: readonly EquipmentDefinition[]
): CharacterStats {
  const bonuses = getEquipmentBonuses(equipment, catalog);
  return {
    attackDamage: addBigValues(base.attackDamage, bonuses.attackDamage),
    maxHealth: addBigValues(base.maxHealth, bonuses.maxHealth),
    attackSpeed: addBigValues(base.attackSpeed, bonuses.attackSpeed)
  };
}
