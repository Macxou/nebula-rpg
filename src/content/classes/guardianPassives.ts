import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const guardianPassives: PassiveDefinition[] = [
  {
    id: "oathbound-legion", classId: "guardian", name: "Légion du serment",
    description: "Double le nombre de sentinelles invoquées. +25 % de PV et de défense, +10 % de dégâts.",
    pointCost: 1, modifiers: {},
    summonModifiers: { countMultiplier: "2", healthMultiplier: bigValue(1.25), damageMultiplier: bigValue(1.1), defenseMultiplier: bigValue(1.25), attackSpeedMultiplier: 1.05 }
  },
  {
    id: "war-march", classId: "guardian", name: "Marche de guerre",
    description: "Ajoute une invocation supplémentaire et augmente ses dégâts et sa cadence.",
    pointCost: 1, prerequisiteIds: ["oathbound-legion"], modifiers: {},
    summonModifiers: { additionalCount: "1", healthMultiplier: bigValue(1.1), damageMultiplier: bigValue(1.2), defenseMultiplier: bigValue(1.1), attackSpeedMultiplier: 1.15 }
  },
  {
    id: "iron-vigil", classId: "guardian", name: "Vigilance de fer",
    description: "+10 % à l'efficacité des boucliers.",
    pointCost: 1, modifiers: { shieldStrengthMultiplier: 1.1 }
  },
  {
    id: "fury-cycle", classId: "guardian", name: "Cycle de fureur",
    description: "+15 % de régénération de rage.",
    pointCost: 1, modifiers: { resourceRegenerationMultiplier: 1.15 }
  },
  {
    id: "berserker-instinct", classId: "guardian", name: "Instinct berserker",
    description: "+10 % aux dégâts des compétences.",
    pointCost: 1, prerequisiteIds: ["fury-cycle"], modifiers: { skillDamageMultiplier: 1.1 }
  },
  {
    id: "relentless-pursuit", classId: "guardian", name: "Poursuite implacable",
    description: "+15 % aux dégâts et +5 % à la cadence des invocations.",
    pointCost: 1, prerequisiteIds: ["berserker-instinct"], modifiers: {},
    summonModifiers: { damageMultiplier: bigValue(1.15), attackSpeedMultiplier: 1.05 }
  }
];
