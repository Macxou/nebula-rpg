import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const guardianPassives: PassiveDefinition[] = [
  {
    id: "oathbound-legion",
    classId: "guardian",
    name: "Légion du serment",
    description: "Double le nombre de gardiens invoqués. +25 % de PV et de défense, +10 % de dégâts.",
    pointCost: 1,
    modifiers: {},
    summonModifiers: {
      countMultiplier: "2",
      healthMultiplier: bigValue(1.25),
      damageMultiplier: bigValue(1.1),
      defenseMultiplier: bigValue(1.25),
      attackSpeedMultiplier: 1.05
    }
  },
  {
    id: "war-march",
    classId: "guardian",
    name: "Marche de guerre",
    description: "Ajoute une invocation supplémentaire et augmente ses dégâts et sa cadence.",
    pointCost: 1,
    prerequisiteIds: ["oathbound-legion"],
    modifiers: {},
    summonModifiers: {
      additionalCount: "1",
      healthMultiplier: bigValue(1.1),
      damageMultiplier: bigValue(1.2),
      defenseMultiplier: bigValue(1.1),
      attackSpeedMultiplier: 1.15
    }
  }
];
