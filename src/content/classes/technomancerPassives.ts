import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const technomancerPassives: PassiveDefinition[] = [
  {
    id: "drone-network", branchId: "summoning",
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
    id: "automated-factory", branchId: "summoning",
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
  },
  {
    id: "precision-targeting", branchId: "offense",
    classId: "technomancer",
    name: "Ciblage prédictif",
    description: "+12 % aux dégâts des compétences technologiques et -5 % à leurs temps de recharge.",
    pointCost: 1,
    modifiers: { skillDamageMultiplier: 1.12, cooldownMultiplier: 0.95 }
  },
  {
    id: "capacitor-cycle", branchId: "resource",
    classId: "technomancer",
    name: "Cycle de condensateurs",
    description: "+20 % de régénération de charge technologique.",
    pointCost: 1,
    modifiers: { resourceRegenerationMultiplier: 1.2 }
  },
  {
    id: "reactive-plating", branchId: "defense",
    classId: "technomancer",
    name: "Blindage réactif",
    description: "+15 % d'efficacité aux boucliers et -5 % aux dégâts ennemis.",
    pointCost: 1,
    modifiers: { shieldStrengthMultiplier: 1.15, enemyDamageMultiplier: 0.95 }
  },
  {
    id: "autonomous-targeting", branchId: "summoning",
    classId: "technomancer",
    name: "Ciblage autonome",
    description: "+12 % aux dégâts des invocations technologiques.",
    pointCost: 1,
    modifiers: {},
    summonModifiers: { damageMultiplier: bigValue(1.12), attackSpeedMultiplier: 1.05 }
  }
];
