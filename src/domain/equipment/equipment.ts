import {
  BIG_ZERO, addBigValues, compareBigValues, multiplyBigValues, type BigValue
} from "../combat/bigValue";
import type { ClassId } from "../../content/classes/catalog";
import { DEFAULT_SUMMON_SCALING, type SummonScalingModifiers } from "../summons/summons";

export const EQUIPMENT_SLOTS = [
  "weapon", "head", "chest", "hands", "legs", "feet", "amulet", "ring"
] as const;
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type EquipmentStat =
  | "attackDamage" | "maxHealth" | "attackSpeed"
  | "summonAdditionalCount" | "summonCountMultiplier"
  | "summonHealthMultiplier" | "summonDamageMultiplier"
  | "summonDefenseMultiplier" | "summonAttackSpeedMultiplier";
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
  exactIntegerValue?: string;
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
    if (!["attackDamage", "maxHealth", "attackSpeed", "summonAdditionalCount", "summonCountMultiplier", "summonHealthMultiplier", "summonDamageMultiplier", "summonDefenseMultiplier", "summonAttackSpeedMultiplier"].includes(affix.stat)) throw new Error("Unknown affix stat: " + affix.stat);
    if (compareBigValues(affix.value, BIG_ZERO) < 0) throw new RangeError("Item affix values cannot be negative");
    if (affix.exactIntegerValue !== undefined) {
      if (affix.stat !== "summonAdditionalCount" && affix.stat !== "summonCountMultiplier") {
        throw new Error("Exact integer values are only valid for summon count affixes");
      }
      const pattern = affix.stat === "summonAdditionalCount" ? /^(0|[1-9]\d*)$/ : /^[1-9]\d*$/;
      if (!pattern.test(affix.exactIntegerValue)) throw new RangeError("Exact summon affix value is invalid");
    }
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

export interface DismantleItemReward {
  inventory: EquipmentState;
  creditsAwarded: BigValue;
}

const DISMANTLE_CREDITS_BY_RARITY: Record<ItemRarity, number> = {
  common: 5,
  uncommon: 12,
  rare: 30,
  epic: 75,
  legendary: 200
};

/** Removes one unequipped item and converts it into credits. */
export function dismantleItem(
  state: EquipmentState,
  instanceId: string,
  catalog: readonly EquipmentDefinition[]
): DismantleItemReward {
  const owned = state.items.find(item => item.instanceId === instanceId);
  if (!owned) throw new Error("Item is not owned: " + instanceId);
  const definition = catalog.find(item => item.id === owned.definitionId);
  if (!definition) throw new Error("Unknown item definition: " + owned.definitionId);
  return {
    inventory: removeOwnedItem(state, instanceId),
    creditsAwarded: { mantissa: DISMANTLE_CREDITS_BY_RARITY[definition.rarity], exponent: 0 }
  };
}

export function getEquipmentBonuses(
  state: EquipmentState,
  catalog: readonly EquipmentDefinition[],
  activeClassIds?: readonly ClassId[]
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
    if (activeClassIds && definition.classRestrictions?.length &&
        !definition.classRestrictions.some(classId => activeClassIds.includes(classId))) continue;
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


export function countAffixValueToIntegerString(value: BigValue, label: string, allowZero: boolean): string {
  if (!Number.isFinite(value.mantissa) || !Number.isSafeInteger(value.exponent) || value.mantissa < 0) {
    throw new RangeError(label + " must be a non-negative finite integer");
  }
  if (value.mantissa === 0) {
    if (allowZero) return "0";
    throw new RangeError(label + " must be positive");
  }
  const mantissa = value.mantissa.toString();
  const [whole, fraction = ""] = mantissa.split(".");
  const digits = (whole + fraction).replace(/^0+(?=\d)/, "");
  const power = value.exponent - fraction.length;
  if (power >= 0) return digits + "0".repeat(power);
  const decimalPlaces = -power;
  if (decimalPlaces >= digits.length) throw new RangeError(label + " must be an integer");
  const split = digits.length - decimalPlaces;
  if (/[1-9]/.test(digits.slice(split))) throw new RangeError(label + " must be an integer");
  const result = digits.slice(0, split).replace(/^0+(?=\d)/, "");
  if (!allowZero && /^0+$/.test(result)) throw new RangeError(label + " must be positive");
  return result;
}

function summonMultiplierNumber(value: BigValue, label: string): number {
  if (!Number.isFinite(value.mantissa) || !Number.isSafeInteger(value.exponent) || value.mantissa <= 0) {
    throw new RangeError(label + " must be positive and finite");
  }
  const result = value.mantissa * Math.pow(10, value.exponent);
  if (!Number.isFinite(result) || result <= 0) throw new RangeError(label + " exceeds finite attack-speed representation");
  return result;
}

export function getEquipmentSummonModifiers(
  state: EquipmentState,
  catalog: readonly EquipmentDefinition[],
  activeClassIds?: readonly ClassId[]
): SummonScalingModifiers {
  const result = { ...DEFAULT_SUMMON_SCALING };
  const apply = (stat: EquipmentStat, value: BigValue, exactIntegerValue?: string): void => {
    switch (stat) {
      case "summonAdditionalCount":
        result.additionalCount = (BigInt(result.additionalCount) + BigInt(exactIntegerValue ?? countAffixValueToIntegerString(value, stat, true))).toString();
        break;
      case "summonCountMultiplier":
        result.countMultiplier = (BigInt(result.countMultiplier) * BigInt(exactIntegerValue ?? countAffixValueToIntegerString(value, stat, false))).toString();
        break;
      case "summonHealthMultiplier":
        if (compareBigValues(value, BIG_ZERO) <= 0) throw new RangeError(stat + " must be positive");
        result.healthMultiplier = multiplyBigValues(result.healthMultiplier, value);
        break;
      case "summonDamageMultiplier":
        if (compareBigValues(value, BIG_ZERO) <= 0) throw new RangeError(stat + " must be positive");
        result.damageMultiplier = multiplyBigValues(result.damageMultiplier, value);
        break;
      case "summonDefenseMultiplier":
        if (compareBigValues(value, BIG_ZERO) <= 0) throw new RangeError(stat + " must be positive");
        result.defenseMultiplier = multiplyBigValues(result.defenseMultiplier, value);
        break;
      case "summonAttackSpeedMultiplier":
        result.attackSpeedMultiplier *= summonMultiplierNumber(value, stat);
        if (!Number.isFinite(result.attackSpeedMultiplier)) throw new RangeError(stat + " overflow");
        break;
      default:
        break;
    }
  };

  for (const instanceId of Object.values(state.equippedBySlot)) {
    if (!instanceId) continue;
    const owned = state.items.find(item => item.instanceId === instanceId);
    if (!owned) throw new Error("Equipped item is missing from inventory: " + instanceId);
    const definition = catalog.find(item => item.id === owned.definitionId);
    if (!definition) throw new Error("Unknown equipped item definition: " + owned.definitionId);
    if (activeClassIds && definition.classRestrictions?.length &&
        !definition.classRestrictions.some(classId => activeClassIds.includes(classId))) continue;
    for (const [stat, value] of Object.entries(definition.statModifiers) as [EquipmentStat, BigValue][]) {
      if (value) apply(stat, value);
    }
    for (const affix of owned.affixes ?? []) apply(affix.stat, affix.value, affix.exactIntegerValue);
  }
  return result;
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
