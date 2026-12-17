import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const guardianPassives: PassiveDefinition[] = [
  { id: "oathbound", classId: "guardian", name: "Serment inébranlable", description: "+10 % à la puissance des boucliers.", pointCost: 1, modifiers: { shieldStrengthMultiplier: 1.1 } },
  { id: "fortress-heart", classId: "guardian", name: "Cœur de forteresse", description: "+15 % aux PV et à la défense des invocations.", pointCost: 1, prerequisiteIds: ["oathbound"], modifiers: {}, summonModifiers: { healthMultiplier: bigValue(1.15), defenseMultiplier: bigValue(1.15) } },
  { id: "sentinel-legion", classId: "guardian", name: "Légion des sentinelles", description: "Double le nombre de gardiens et ajoute une sentinelle à chaque groupe.", pointCost: 1, prerequisiteIds: ["fortress-heart"], modifiers: {}, summonModifiers: { additionalCount: "1", countMultiplier: "2" } },
  { id: "fury-cycle", classId: "guardian", name: "Cycle de fureur", description: "+15 % de régénération de rage.", pointCost: 1, modifiers: { resourceRegenerationMultiplier: 1.15 } },
  { id: "berserker-instinct", classId: "guardian", name: "Instinct berserker", description: "+10 % aux dégâts des compétences.", pointCost: 1, prerequisiteIds: ["fury-cycle"], modifiers: { skillDamageMultiplier: 1.1 } },
  { id: "relentless-pursuit", classId: "guardian", name: "Poursuite implacable", description: "+15 % aux dégâts et +5 % à la cadence des invocations.", pointCost: 1, prerequisiteIds: ["berserker-instinct"], modifiers: {}, summonModifiers: { damageMultiplier: bigValue(1.15), attackSpeedMultiplier: 1.05 } }
];
