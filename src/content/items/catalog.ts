import { bigValue } from "../../domain/combat/bigValue";
import { addOwnedItem, createEquipmentState, equipItem, type EquipmentDefinition, type EquipmentState } from "../../domain/equipment/equipment";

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
  }
];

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
