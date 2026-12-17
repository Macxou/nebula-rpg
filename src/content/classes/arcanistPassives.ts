import type { PassiveDefinition } from "../../domain/character/passives";

export const arcanistPassives: PassiveDefinition[] = [
  {
    id: "astral-attunement",
    classId: "arcanist",
    name: "Accord astral",
    description: "Augmente de 5 % les dégâts des compétences.",
    pointCost: 1,
    modifiers: { skillDamageMultiplier: 1.05 }
  },
  {
    id: "overload-mastery",
    classId: "arcanist",
    name: "Maîtrise de surcharge",
    description: "Augmente encore de 10 % les dégâts des compétences.",
    pointCost: 1,
    prerequisiteIds: ["astral-attunement"],
    modifiers: { skillDamageMultiplier: 1.1 }
  },
  {
    id: "mana-flow",
    classId: "arcanist",
    name: "Flux de mana",
    description: "Augmente de 10 % la régénération d'énergie astrale.",
    pointCost: 1,
    modifiers: { resourceRegenerationMultiplier: 1.1 }
  },
  {
    id: "resonant-barrier",
    classId: "arcanist",
    name: "Barrière résonante",
    description: "Renforce de 10 % les boucliers et de 5 % la régénération.",
    pointCost: 1,
    prerequisiteIds: ["mana-flow"],
    modifiers: { shieldStrengthMultiplier: 1.1, resourceRegenerationMultiplier: 1.05 }
  },
  {
    id: "temporal-discipline",
    classId: "arcanist",
    name: "Discipline temporelle",
    description: "Réduit de 5 % les temps de recharge des compétences.",
    pointCost: 1,
    modifiers: { cooldownMultiplier: 0.95 }
  },
  {
    id: "weakening-field",
    classId: "arcanist",
    name: "Champ d'affaiblissement",
    description: "Réduit de 5 % les dégâts infligés par les ennemis.",
    pointCost: 1,
    prerequisiteIds: ["temporal-discipline"],
    modifiers: { enemyDamageMultiplier: 0.95 }
  }
];
