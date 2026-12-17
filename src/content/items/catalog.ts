import { bigValue } from "../../domain/combat/bigValue";
import { addOwnedItem, createEquipmentState, equipItem, type AffixDefinition, type EquipmentDefinition, type EquipmentState } from "../../domain/equipment/equipment";
import type { LootTable } from "../../domain/loot/loot";

export const equipmentCatalog: EquipmentDefinition[] = [
  {
    id: "arcanist-astral-focus",
    name: "Focaliseur astral",
    slot: "weapon",
    rarity: "common",
    classRestrictions: ["arcanist"],
    statModifiers: { attackDamage: bigValue(8), attackSpeed: bigValue("0.05") }
  },
  {
    id: "wanderer-hood",
    name: "Capuche du pèlerin",
    slot: "head",
    rarity: "common",
    statModifiers: { maxHealth: bigValue(12) }
  },
  {
    id: "arcanist-starglass-robe",
    name: "Robe de verre stellaire",
    slot: "chest",
    rarity: "uncommon",
    classRestrictions: ["arcanist"],
    statModifiers: { maxHealth: bigValue(24), attackDamage: bigValue(3) }
  },
  {
    id: "prismatic-ring",
    name: "Anneau prismatique",
    slot: "ring",
    rarity: "uncommon",
    statModifiers: { attackDamage: bigValue(4), attackSpeed: bigValue("0.03") }
  },
  {
    id: "void-thread-mantle",
    name: "Manteau de fil du Néant",
    slot: "legs",
    rarity: "rare",
    classRestrictions: ["arcanist"],
    statModifiers: { maxHealth: bigValue(38), attackSpeed: bigValue("0.08") }
  },
  {
    id: "fractured-star",
    name: "Étoile fracturée",
    slot: "amulet",
    rarity: "epic",
    statModifiers: { attackDamage: bigValue(22), maxHealth: bigValue(18) }
  }
];

export const affixCatalog: AffixDefinition[] = [
  { id: "astral-edge", name: "Tranchant astral", stat: "attackDamage", minValue: bigValue(2), maxValue: bigValue(4), weight: 5 },
  { id: "void-force", name: "Force du Néant", stat: "attackDamage", minValue: bigValue(4), maxValue: bigValue(8), weight: 2 },
  { id: "vitality", name: "Vitalité", stat: "maxHealth", minValue: bigValue(8), maxValue: bigValue(16), weight: 5 },
  { id: "deep-vitality", name: "Vitalité profonde", stat: "maxHealth", minValue: bigValue(16), maxValue: bigValue(28), weight: 2 },
  { id: "quickening", name: "Accélération", stat: "attackSpeed", minValue: bigValue("0.02"), maxValue: bigValue("0.04"), weight: 4 },
  { id: "temporal-haste", name: "Hâte temporelle", stat: "attackSpeed", minValue: bigValue("0.04"), maxValue: bigValue("0.07"), weight: 1 }
];

export const starterLootTable: LootTable = {
  id: "forgotten-sanctuary",
  creditsMin: 8,
  creditsMax: 15,
  entries: [
    { definitionId: "wanderer-hood", weight: 55 },
    { definitionId: "prismatic-ring", weight: 30 },
    { definitionId: "void-thread-mantle", weight: 12 },
    { definitionId: "fractured-star", weight: 3 }
  ]
};

export function createStarterEquipmentState(): EquipmentState {
  let state = createEquipmentState();
  const starterItems = [
    { instanceId: "starter-astral-focus", definitionId: "arcanist-astral-focus" },
    { instanceId: "starter-hood", definitionId: "wanderer-hood" },
    { instanceId: "starter-starglass-robe", definitionId: "arcanist-starglass-robe" },
    { instanceId: "starter-prismatic-ring", definitionId: "prismatic-ring" }
  ];
  for (const item of starterItems) state = addOwnedItem(state, item, equipmentCatalog);
  for (const item of starterItems) state = equipItem(state, item.instanceId, ["arcanist"], equipmentCatalog);
  return state;
}
