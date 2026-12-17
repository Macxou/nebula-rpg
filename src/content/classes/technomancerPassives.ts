import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const technomancerPassives: PassiveDefinition[] = [
  {
    id: "drone-network",
    classId: "technomancer",
    name: "Réseau de drones",
    description: "Double le nombre de drones. +15 % de dégâts, +10 % de PV et de défense, +15 % de cadence.",
    pointCost: 1,
    modifiers: {},
    summonModifiers: {
      countMultiplier: "2",
      healthMultiplier: bigValue(1.1),
      damageMultiplier: bigValue(1.15),
      defenseMultiplier: bigValue(1.1),
      attackSpeedMultiplier: 1.15
    }
  },
  {
    id: "automated-factory",
    classId: "technomancer",
    name: "Usine automatisée",
    description: "Ajoute une unité à chaque groupe et renforce ses dégâts et sa durabilité.",
    pointCost: 1,
    prerequisiteIds: ["drone-network"],
    modifiers: {},
    summonModifiers: {
      additionalCount: "1",
      healthMultiplier: bigValue(1.2),
      damageMultiplier: bigValue(1.2),
      defenseMultiplier: bigValue(1.15),
      attackSpeedMultiplier: 1.05
    }
  }
];
