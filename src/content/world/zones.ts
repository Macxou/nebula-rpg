import { bigValue } from "../../domain/combat/bigValue";
import type { EnemyDefinition, ZoneDefinition } from "../../domain/world/world";

export const enemyCatalog: EnemyDefinition[] = [
  {
    id: "fractured-sentinel", name: "Sentinelle fracturée", level: 1, rarity: "elite",
    health: bigValue(900), damage: bigValue(25), attacksPerSecond: 0.625,
    experienceReward: bigValue(35), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "astral-wraith", name: "Spectre astral", level: 2, rarity: "normal",
    health: bigValue(1100), damage: bigValue(28), attacksPerSecond: 0.7,
    experienceReward: bigValue(45), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "sanctuary-warden", name: "Gardien du sanctuaire", level: 3, rarity: "boss",
    health: bigValue(1850), damage: bigValue(38), attacksPerSecond: 0.75,
    experienceReward: bigValue(90), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "thorn-stalker", name: "Traqueur d'épines", level: 5, rarity: "normal",
    health: bigValue(2400), damage: bigValue(42), attacksPerSecond: 0.8,
    experienceReward: bigValue(110), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "crystal-hunter", name: "Chasseur cristallin", level: 6, rarity: "elite",
    health: bigValue(3200), damage: bigValue(48), attacksPerSecond: 0.85,
    experienceReward: bigValue(145), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "garden-colossus", name: "Colosse des jardins", level: 7, rarity: "boss",
    health: bigValue(5200), damage: bigValue(62), attacksPerSecond: 0.9,
    experienceReward: bigValue(260), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "void-forger", name: "Forgeron du Néant", level: 10, rarity: "normal",
    health: bigValue(6500), damage: bigValue(70), attacksPerSecond: 0.9,
    experienceReward: bigValue(320), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "rift-guardian", name: "Gardien de la faille", level: 12, rarity: "elite",
    health: bigValue(9200), damage: bigValue(88), attacksPerSecond: 1,
    experienceReward: bigValue(460), lootTableId: "forgotten-sanctuary"
  },
  {
    id: "abyssal-engine", name: "Moteur abyssal", level: 15, rarity: "boss",
    health: bigValue(16000), damage: bigValue(115), attacksPerSecond: 1.1,
    experienceReward: bigValue(850), lootTableId: "forgotten-sanctuary"
  }
];

export const zoneCatalog: ZoneDefinition[] = [
  {
    id: "forgotten-sanctuary",
    name: "Sanctuaire oublié",
    description: "Une enclave astrale abandonnée où les sentinelles veillent encore sur les fragments d'un ancien serment.",
    requiredLevel: 1,
    enemyIds: ["fractured-sentinel", "astral-wraith", "sanctuary-warden"]
  },
  {
    id: "fractured-gardens",
    name: "Jardins fracturés",
    description: "Des jardins cristallisés, déformés par une énergie instable qui a éveillé leurs anciens gardiens.",
    requiredLevel: 5,
    enemyIds: ["thorn-stalker", "crystal-hunter", "garden-colossus"]
  },
  {
    id: "void-forge",
    name: "Forge du Néant",
    description: "Une forge dimensionnelle où la technologie et le vide façonnent des machines hostiles.",
    requiredLevel: 10,
    enemyIds: ["void-forger", "rift-guardian", "abyssal-engine"]
  }
];
