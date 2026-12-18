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
    id: "sanctuary-buckler",
    name: "Bocle des veilleurs",
    slot: "offhand",
    rarity: "uncommon",
    statModifiers: { maxHealth: bigValue(22), attackDamage: bigValue(3) }
  },
  {
    id: "twilight-ring",
    name: "Anneau du crépuscule",
    slot: "ring2",
    rarity: "rare",
    statModifiers: { attackDamage: bigValue(9), attackSpeed: bigValue("0.06") }
  },
  {
    id: "first-star-fragment",
    name: "Fragment du premier astre",
    slot: "artifact",
    rarity: "epic",
    statModifiers: { attackDamage: bigValue(28), maxHealth: bigValue(24), summonDamageMultiplier: bigValue(1.15) }
  },
  {
    id: "origins-relic",
    name: "Relique des origines",
    slot: "relic",
    rarity: "legendary",
    statModifiers: { attackDamage: bigValue(42), maxHealth: bigValue(48), summonHealthMultiplier: bigValue(1.2) }
  },
  {
    id: "infinite-star-crown",
    name: "Couronne de l'étoile infinie",
    slot: "artifact",
    rarity: "mythic",
    statModifiers: { attackDamage: bigValue(80), maxHealth: bigValue(60), summonDamageMultiplier: bigValue(1.25), summonCountMultiplier: bigValue(2) }
  },
  {
    id: "first-singularity-relic",
    name: "Relique de la première singularité",
    slot: "relic",
    rarity: "transcendent",
    statModifiers: { attackDamage: bigValue(150), maxHealth: bigValue(120), attackSpeed: bigValue("0.15"), summonHealthMultiplier: bigValue(1.5), summonDamageMultiplier: bigValue(1.5), summonCountMultiplier: bigValue(3) }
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
  },

  {
    id: "crystal-vine-greaves",
    name: "Grèves de lianes cristallines",
    slot: "feet",
    rarity: "rare",
    statModifiers: { maxHealth: bigValue(42), attackSpeed: bigValue("0.04") }
  },
  {
    id: "crystal-bloom-circlet",
    name: "Diadème de floraison cristalline",
    slot: "head",
    rarity: "rare",
    statModifiers: { attackDamage: bigValue(12), maxHealth: bigValue(18) }
  },
  {
    id: "prismatic-gauntlets",
    name: "Gantelets prismatiques",
    slot: "hands",
    rarity: "epic",
    statModifiers: { attackDamage: bigValue(20), attackSpeed: bigValue("0.06") }
  },
  {
    id: "rift-scepter",
    name: "Sceptre de la faille",
    slot: "weapon",
    rarity: "epic",
    statModifiers: { attackDamage: bigValue(32), maxHealth: bigValue(12) }
  },
  {
    id: "abyssal-cuirass",
    name: "Cuirasse abyssale",
    slot: "chest",
    rarity: "legendary",
    statModifiers: { maxHealth: bigValue(85), attackDamage: bigValue(24) }
  },
  {
    id: "singularity-core",
    name: "Noyau de singularité",
    slot: "amulet",
    rarity: "legendary",
    statModifiers: { attackDamage: bigValue(48), maxHealth: bigValue(42), attackSpeed: bigValue("0.1") }
  },
  {
    id: "astral-summoner-focus",
    name: "Focaliseur de légion astrale",
    slot: "weapon",
    rarity: "epic",
    classRestrictions: ["arcanist"],
    statModifiers: { summonCountMultiplier: bigValue(2), summonDamageMultiplier: bigValue(1.1) }
  },
  {
    id: "technomancer-drone-controller",
    name: "Contrôleur d'essaim",
    slot: "weapon",
    rarity: "legendary",
    classRestrictions: ["technomancer"],
    statModifiers: { summonCountMultiplier: bigValue(2), summonAttackSpeedMultiplier: bigValue(1.1) }
  },
  {
    id: "guardian-oath-standard",
    name: "Étendard du serment",
    slot: "amulet",
    rarity: "legendary",
    classRestrictions: ["guardian"],
    statModifiers: { summonAdditionalCount: bigValue(1), summonHealthMultiplier: bigValue(1.15), summonDefenseMultiplier: bigValue(1.1) }
  }
];

export const affixCatalog: AffixDefinition[] = [
  { id: "astral-edge", name: "Tranchant astral", stat: "attackDamage", minValue: bigValue(2), maxValue: bigValue(4), weight: 5 },
  { id: "void-force", name: "Force du Néant", stat: "attackDamage", minValue: bigValue(4), maxValue: bigValue(8), weight: 2 },
  { id: "vitality", name: "Vitalité", stat: "maxHealth", minValue: bigValue(8), maxValue: bigValue(16), weight: 5 },
  { id: "deep-vitality", name: "Vitalité profonde", stat: "maxHealth", minValue: bigValue(16), maxValue: bigValue(28), weight: 2 },
  { id: "quickening", name: "Accélération", stat: "attackSpeed", minValue: bigValue("0.02"), maxValue: bigValue("0.04"), weight: 4 },
  { id: "temporal-haste", name: "Hâte temporelle", stat: "attackSpeed", minValue: bigValue("0.04"), maxValue: bigValue("0.07"), weight: 1 },
  { id: "summon-swarm", name: "Essaim supplémentaire", stat: "summonAdditionalCount", minValue: bigValue(1), maxValue: bigValue(2), weight: 2 },
  { id: "summon-multiplicity", name: "Multiplicité d'invocation", stat: "summonCountMultiplier", minValue: bigValue(2), maxValue: bigValue(3), weight: 1 },
  { id: "summon-vitality", name: "Vitalité invoquée", stat: "summonHealthMultiplier", minValue: bigValue(1.1), maxValue: bigValue(1.3), weight: 3 },
  { id: "summon-force", name: "Force invoquée", stat: "summonDamageMultiplier", minValue: bigValue(1.1), maxValue: bigValue(1.25), weight: 3 },
  { id: "summon-ward", name: "Égide invoquée", stat: "summonDefenseMultiplier", minValue: bigValue(1.1), maxValue: bigValue(1.25), weight: 2 },
  { id: "summon-tempo", name: "Cadence invoquée", stat: "summonAttackSpeedMultiplier", minValue: bigValue(1.05), maxValue: bigValue(1.15), weight: 2 }
];

export const starterLootTable: LootTable = {
  id: "forgotten-sanctuary",
  creditsMin: 8,
  creditsMax: 15,
  entries: [
    { definitionId: "wanderer-hood", weight: 50 },
    { definitionId: "sanctuary-buckler", weight: 5 },
    { definitionId: "prismatic-ring", weight: 30 },
    { definitionId: "void-thread-mantle", weight: 12 },
    { definitionId: "fractured-star", weight: 3 }
  ]
};

export const lootTableCatalog: LootTable[] = [
  starterLootTable,
  {
    id: "sanctuary-warden",
    creditsMin: 22,
    creditsMax: 36,
    entries: [
      { definitionId: "void-thread-mantle", weight: 55 },
      { definitionId: "fractured-star", weight: 35 },
      { definitionId: "crystal-bloom-circlet", weight: 10 },
      { definitionId: "astral-summoner-focus", weight: 5 },
      { definitionId: "twilight-ring", weight: 5 }
    ]
  },
  {
    id: "fractured-gardens",
    creditsMin: 18,
    creditsMax: 32,
    entries: [
      { definitionId: "crystal-vine-greaves", weight: 45 },
      { definitionId: "crystal-bloom-circlet", weight: 35 },
      { definitionId: "void-thread-mantle", weight: 20 }
    ]
  },
  {
    id: "garden-colossus",
    creditsMin: 42,
    creditsMax: 64,
    entries: [
      { definitionId: "prismatic-gauntlets", weight: 45 },
      { definitionId: "rift-scepter", weight: 35 },
      { definitionId: "fractured-star", weight: 20 },
      { definitionId: "first-star-fragment", weight: 10 }
    ]
  },
  {
    id: "void-forge",
    creditsMin: 36,
    creditsMax: 58,
    entries: [
      { definitionId: "prismatic-gauntlets", weight: 40 },
      { definitionId: "rift-scepter", weight: 40 },
      { definitionId: "crystal-vine-greaves", weight: 20 },
      { definitionId: "technomancer-drone-controller", weight: 8 }
    ]
  },
  {
    id: "abyssal-engine",
    creditsMin: 85,
    creditsMax: 125,
    entries: [
      { definitionId: "abyssal-cuirass", weight: 55 },
      { definitionId: "singularity-core", weight: 45 },
      { definitionId: "guardian-oath-standard", weight: 10 },
      { definitionId: "origins-relic", weight: 5 },
      { definitionId: "infinite-star-crown", weight: 3 },
      { definitionId: "first-singularity-relic", weight: 1 }
    ]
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
