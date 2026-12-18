import { bigValue } from "../../domain/combat/bigValue";
import type { EnemyDefinition, ZoneDefinition } from "../../domain/world/world";

/**
 * Combat tuning v2: enemy damage is deliberately kept below the player's
 * expected sustained damage window. Elites and bosses gain durability and
 * phase pressure, not an instant-kill damage spike.
 */
export const enemyCatalog: EnemyDefinition[] = [
  { id: "sanctuary-scout", name: "Éclaireur du sanctuaire", level: 1, rarity: "normal", health: bigValue(240), damage: bigValue(8), attacksPerSecond: 0.5, experienceReward: bigValue(25), lootTableId: "forgotten-sanctuary" },
  { id: "astral-wraith", name: "Spectre astral", level: 2, rarity: "normal", health: bigValue(420), damage: bigValue(12), attacksPerSecond: 0.55, experienceReward: bigValue(45), lootTableId: "forgotten-sanctuary" },
  { id: "fractured-sentinel", name: "Sentinelle fracturée", level: 3, rarity: "elite", health: bigValue(700), damage: bigValue(16), attacksPerSecond: 0.55, experienceReward: bigValue(75), lootTableId: "forgotten-sanctuary" },
  { id: "sanctuary-vanguard", name: "Avant-garde du sanctuaire", level: 3, rarity: "elite", health: bigValue(760), damage: bigValue(15), attacksPerSecond: 0.6, experienceReward: bigValue(80), lootTableId: "forgotten-sanctuary" },
  {
    id: "sanctuary-warden",
    bossPhases: [
      { id: "warden-awakening", name: "Sceau brisé", healthThresholdPercent: 70, enemyDamageMultiplier: 1.05, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 0.8},
      { id: "warden-wrath", name: "Courroux astral", healthThresholdPercent: 35, enemyDamageMultiplier: 1.25, attackSpeedMultiplier: 1.15 , damageTakenMultiplier: 1.15}
    ],
    name: "Gardien du sanctuaire", level: 4, rarity: "boss", health: bigValue(1300), damage: bigValue(22), attacksPerSecond: 0.6, experienceReward: bigValue(110), lootTableId: "sanctuary-warden"
  },
  {
    id: "astral-archon",
    bossPhases: [
      { id: "archon-awakening", name: "Couronne éveillée", healthThresholdPercent: 70, enemyDamageMultiplier: 1.05, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 0.8},
      { id: "archon-collapse", name: "Effondrement astral", healthThresholdPercent: 35, enemyDamageMultiplier: 1.2, attackSpeedMultiplier: 1.15 , damageTakenMultiplier: 1.15}
    ],
    name: "Archonte astral", level: 4, rarity: "boss", health: bigValue(1450), damage: bigValue(20), attacksPerSecond: 0.65, experienceReward: bigValue(120), lootTableId: "sanctuary-warden"
  },
  { id: "thorn-stalker", name: "Traqueur d'épines", level: 5, rarity: "normal", health: bigValue(900), damage: bigValue(15), attacksPerSecond: 0.7, experienceReward: bigValue(110), lootTableId: "fractured-gardens" },
  { id: "crystal-spore", name: "Spore cristalline", level: 5, rarity: "normal", health: bigValue(1000), damage: bigValue(14), attacksPerSecond: 0.75, experienceReward: bigValue(115), lootTableId: "fractured-gardens" },
  { id: "crystal-hunter", name: "Chasseur cristallin", level: 6, rarity: "elite", health: bigValue(1250), damage: bigValue(18), attacksPerSecond: 0.75, experienceReward: bigValue(145), lootTableId: "fractured-gardens" },
  { id: "verdant-reaper", name: "Faucheur verdoyant", level: 6, rarity: "elite", health: bigValue(1350), damage: bigValue(17), attacksPerSecond: 0.8, experienceReward: bigValue(155), lootTableId: "fractured-gardens" },
  {
    id: "garden-colossus",
    bossPhases: [
      { id: "colossus-roots", name: "Racines éveillées", healthThresholdPercent: 70, enemyDamageMultiplier: 1.05, attackSpeedMultiplier: 1.05 , damageTakenMultiplier: 0.8},
      { id: "colossus-crush", name: "Écrasement", healthThresholdPercent: 30, enemyDamageMultiplier: 1.25, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 1.15}
    ],
    name: "Colosse des jardins", level: 7, rarity: "boss", health: bigValue(2200), damage: bigValue(24), attacksPerSecond: 0.75, experienceReward: bigValue(260), lootTableId: "garden-colossus"
  },
  {
    id: "rootheart-titan",
    bossPhases: [
      { id: "titan-awakening", name: "Cœur enraciné", healthThresholdPercent: 70, enemyDamageMultiplier: 1.05, attackSpeedMultiplier: 1.05 , damageTakenMultiplier: 0.8},
      { id: "titan-overgrowth", name: "Croissance dévorante", healthThresholdPercent: 30, enemyDamageMultiplier: 1.2, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 1.15}
    ],
    name: "Titan du cœur-racine", level: 7, rarity: "boss", health: bigValue(2350), damage: bigValue(23), attacksPerSecond: 0.8, experienceReward: bigValue(275), lootTableId: "garden-colossus"
  },
  { id: "void-forger", name: "Forgeron du Néant", level: 10, rarity: "normal", health: bigValue(1500), damage: bigValue(22), attacksPerSecond: 0.8, experienceReward: bigValue(320), lootTableId: "void-forge" },
  { id: "void-harvester", name: "Moissonneur du Néant", level: 10, rarity: "normal", health: bigValue(1650), damage: bigValue(20), attacksPerSecond: 0.85, experienceReward: bigValue(335), lootTableId: "void-forge" },
  { id: "rift-guardian", name: "Gardien de la faille", level: 12, rarity: "elite", health: bigValue(2100), damage: bigValue(25), attacksPerSecond: 0.9, experienceReward: bigValue(460), lootTableId: "void-forge" },
  { id: "rift-executioner", name: "Exécuteur de la faille", level: 12, rarity: "elite", health: bigValue(2300), damage: bigValue(23), attacksPerSecond: 0.95, experienceReward: bigValue(480), lootTableId: "void-forge" },
  {
    id: "abyssal-engine",
    bossPhases: [
      { id: "engine-overheat", name: "Surchauffe", healthThresholdPercent: 70, enemyDamageMultiplier: 1.1, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 0.8},
      { id: "engine-core-break", name: "Rupture du noyau", healthThresholdPercent: 30, enemyDamageMultiplier: 1.35, attackSpeedMultiplier: 1.15 , damageTakenMultiplier: 1.15}
    ],
    name: "Moteur abyssal", level: 15, rarity: "boss", health: bigValue(3500), damage: bigValue(30), attacksPerSecond: 0.9, experienceReward: bigValue(850), lootTableId: "abyssal-engine"
  },
  {
    id: "singularity-devourer",
    bossPhases: [
      { id: "devourer-awakening", name: "Faim singulière", healthThresholdPercent: 70, enemyDamageMultiplier: 1.1, attackSpeedMultiplier: 1.1 , damageTakenMultiplier: 0.8},
      { id: "devourer-collapse", name: "Dévoration", healthThresholdPercent: 30, enemyDamageMultiplier: 1.3, attackSpeedMultiplier: 1.15 , damageTakenMultiplier: 1.15}
    ],
    name: "Dévoreur de singularité", level: 15, rarity: "boss", health: bigValue(3700), damage: bigValue(28), attacksPerSecond: 0.95, experienceReward: bigValue(900), lootTableId: "abyssal-engine"
  }
];

export const zoneCatalog: ZoneDefinition[] = [
  {
    id: "forgotten-sanctuary",
    name: "Sanctuaire oublié",
    description: "Une enclave astrale abandonnée où les sentinelles veillent encore sur les fragments d'un ancien serment.",
    requiredLevel: 1,
    enemyIds: ["sanctuary-scout", "astral-wraith", "fractured-sentinel", "sanctuary-warden"],
    enemyVariantIds: ["sanctuary-vanguard", "astral-archon"]
  },
  {
    id: "fractured-gardens",
    name: "Jardins fracturés",
    description: "Des jardins cristallisés, déformés par une énergie instable qui a éveillé leurs anciens gardiens.",
    requiredLevel: 5,
    enemyIds: ["thorn-stalker", "crystal-hunter", "garden-colossus"],
    enemyVariantIds: ["crystal-spore", "verdant-reaper", "rootheart-titan"]
  },
  {
    id: "void-forge",
    name: "Forge du Néant",
    description: "Une forge dimensionnelle où la technologie et le vide façonnent des machines hostiles.",
    requiredLevel: 10,
    enemyIds: ["void-forger", "rift-guardian", "abyssal-engine"],
    enemyVariantIds: ["void-harvester", "rift-executioner", "singularity-devourer"]
  }
];
