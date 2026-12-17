import { bigValue } from "../../domain/combat/bigValue";
import type { EquipmentDefinition } from "../../domain/equipment/equipment";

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
