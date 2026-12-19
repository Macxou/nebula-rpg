import { bigValue, type BigValue } from "../shared/bigValue";
import { nextRandom } from "../random/seededRandom";
import type { EnemyDefinition } from "../world/world";

export const EQUIPMENT_SLOTS = [
  "mainHand", "offHand", "head", "chest", "gloves", "legs",
  "boots", "amulet", "ring1", "ring2", "artifact", "relic"
] as const;
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic" | "divine";

export interface LootItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: ItemRarity;
  itemLevel: number;
  attackBonus: BigValue;
  healthBonus: BigValue;
}

export interface LootGenerationResult {
  item: LootItem | null;
  randomState: number;
  nextItemId: number;
}

const SLOT_NAMES: Record<EquipmentSlot, string> = {
  mainHand: "Arme", offHand: "Main secondaire", head: "Casque", chest: "Plastron",
  gloves: "Gants", legs: "Jambières", boots: "Bottes", amulet: "Amulette",
  ring1: "Anneau", ring2: "Anneau", artifact: "Artefact", relic: "Relique"
};
const RARITY_NAMES: Record<ItemRarity, string> = {
  common: "Commun", uncommon: "Inhabituel", rare: "Rare", epic: "Épique",
  legendary: "Légendaire", mythic: "Mythique", divine: "Divin"
};
const RARITY_MULTIPLIERS: Record<ItemRarity, number> = {
  common: 1, uncommon: 1.35, rare: 1.8, epic: 2.5, legendary: 3.5, mythic: 5, divine: 7
};
const RARITY_WEIGHTS: readonly ItemRarity[] = [
  "common", "common", "common", "common", "uncommon", "uncommon",
  "rare", "rare", "epic", "legendary", "mythic", "divine"
];

export function rarityLabel(rarity: ItemRarity): string {
  return RARITY_NAMES[rarity];
}

export function generateLoot(
  enemy: EnemyDefinition,
  randomState: number,
  nextItemId: number
): LootGenerationResult {
  const dropRoll = nextRandom(randomState);
  if (dropRoll.value >= 0.65) {
    return { item: null, randomState: dropRoll.state, nextItemId };
  }

  const slotRoll = nextRandom(dropRoll.state);
  const rarityRoll = nextRandom(slotRoll.state);
  const slot = EQUIPMENT_SLOTS[Math.floor(slotRoll.value * EQUIPMENT_SLOTS.length)];
  const rarityIndex = Math.min(RARITY_WEIGHTS.length - 1, Math.floor(rarityRoll.value * RARITY_WEIGHTS.length));
  let rarity = RARITY_WEIGHTS[rarityIndex];
  if (enemy.rarity === "boss" && rarityIndex < 6) rarity = RARITY_WEIGHTS[Math.min(RARITY_WEIGHTS.length - 1, rarityIndex + 2)];
  else if (enemy.rarity === "elite" && rarityIndex < 9) rarity = RARITY_WEIGHTS[Math.min(RARITY_WEIGHTS.length - 1, rarityIndex + 1)];

  const multiplier = RARITY_MULTIPLIERS[rarity];
  const attack = Math.max(1, Math.round(enemy.level * multiplier * (slot === "mainHand" ? 2 : 0.55)));
  const health = Math.max(1, Math.round(enemy.level * multiplier * (slot === "chest" ? 3 : 0.8)));
  return {
    item: {
      id: `item-${nextItemId}`,
      name: `${RARITY_NAMES[rarity]} · ${SLOT_NAMES[slot]}`,
      slot,
      rarity,
      itemLevel: enemy.level,
      attackBonus: bigValue(attack),
      healthBonus: bigValue(health)
    },
    randomState: rarityRoll.state,
    nextItemId: nextItemId + 1
  };
}
