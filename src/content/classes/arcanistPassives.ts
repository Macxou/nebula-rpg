import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const arcanistPassives: PassiveDefinition[] = [
  {
    id: "astral-attunement",
    procDefinitions: [{ id: "astral-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.25) }] }],
    classId: "arcanist",
    name: "Accord astral",
    description: "Augmente de 5 % les dégâts des compétences.",
    pointCost: 1,
    modifiers: { skillDamageMultiplier: 1.05 }
  },
  {
    id: "overload-mastery",
    procDefinitions: [{ id: "overload-critical", trigger: "on-critical", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.5) }] }],
    classId: "arcanist",
    name: "Maîtrise de surcharge",
    description: "Augmente encore de 10 % les dégâts des compétences.",
    pointCost: 1,
    prerequisiteIds: ["astral-attunement"],
    modifiers: { skillDamageMultiplier: 1.1 }
  },
  {
    id: "mana-flow",
    procDefinitions: [{ id: "mana-surge", trigger: "on-skill-cast", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.2) }] }],
    classId: "arcanist",
    name: "Flux de mana",
    description: "Augmente de 10 % la régénération d'énergie astrale.",
    pointCost: 1,
    modifiers: { resourceRegenerationMultiplier: 1.1 }
  },
  {
    id: "resonant-barrier",
    procDefinitions: [{ id: "barrier-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.1) }] }],
    classId: "arcanist",
    name: "Barrière résonante",
    description: "Renforce de 10 % les boucliers et de 5 % la régénération.",
    pointCost: 1,
    prerequisiteIds: ["mana-flow"],
    modifiers: { shieldStrengthMultiplier: 1.1, resourceRegenerationMultiplier: 1.05 }
  },
  {
    id: "temporal-discipline",
    procDefinitions: [{ id: "temporal-critical", trigger: "on-critical", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.25) }] }],
    classId: "arcanist",
    name: "Discipline temporelle",
    description: "Réduit de 5 % les temps de recharge des compétences.",
    pointCost: 1,
    modifiers: { cooldownMultiplier: 0.95 }
  },
  {
    id: "weakening-field",
    procDefinitions: [{ id: "weakening-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.15) }] }],
    classId: "arcanist",
    name: "Champ d'affaiblissement",
    description: "Réduit de 5 % les dégâts infligés par les ennemis.",
    pointCost: 1,
    prerequisiteIds: ["temporal-discipline"],
    modifiers: { enemyDamageMultiplier: 0.95 }
  }
];
