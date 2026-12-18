import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const arcanistPassives: PassiveDefinition[] = [
  {
    id: "astral-attunement", branchId: "offense",
    procDefinitions: [{ id: "astral-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.25) }] }],
    classId: "arcanist",
    name: "Accord astral",
    description: "Chaque frappe déclenche un écho infligeant 25 % de ses dégâts. +5 % aux dégâts des compétences.",
    pointCost: 1,
    modifiers: { skillDamageMultiplier: 1.05 }
  },
  {
    id: "overload-mastery", branchId: "offense",
    procDefinitions: [{ id: "overload-critical", trigger: "on-critical", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.5) }] }],
    classId: "arcanist",
    name: "Maîtrise de surcharge",
    description: "Un coup critique déclenche une frappe supplémentaire à 50 % de dégâts. +10 % aux dégâts des compétences.",
    pointCost: 1,
    prerequisiteIds: ["astral-attunement"],
    modifiers: { skillDamageMultiplier: 1.1 }
  },
  {
    id: "mana-flow", branchId: "resource",
    procDefinitions: [{ id: "mana-surge", trigger: "on-skill-cast", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.2) }] }],
    classId: "arcanist",
    name: "Flux de mana",
    description: "Chaque compétence déclenche une décharge à 20 % de ses dégâts. +10 % de régénération astrale.",
    pointCost: 1,
    modifiers: { resourceRegenerationMultiplier: 1.1 }
  },
  {
    id: "resonant-barrier", branchId: "defense",
    procDefinitions: [{ id: "barrier-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.1) }] }],
    classId: "arcanist",
    name: "Barrière résonante",
    description: "Chaque frappe déclenche un écho à 10 % de dégâts. +10 % aux boucliers et +5 % de régénération.",
    pointCost: 1,
    prerequisiteIds: ["mana-flow"],
    modifiers: { shieldStrengthMultiplier: 1.1, resourceRegenerationMultiplier: 1.05 }
  },
  {
    id: "temporal-discipline", branchId: "offense",
    procDefinitions: [{ id: "temporal-critical", trigger: "on-critical", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.25) }] }],
    classId: "arcanist",
    name: "Discipline temporelle",
    description: "Un coup critique déclenche une frappe supplémentaire à 25 % de dégâts. -5 % aux temps de recharge.",
    pointCost: 1,
    modifiers: { cooldownMultiplier: 0.95 }
  },
  {
    id: "summoning-convergence", branchId: "summoning",
    classId: "arcanist",
    name: "Convergence d'invocation",
    description: "Double le nombre de créatures invoquées. +20 % de PV, dégâts et défense ; +10 % de vitesse d'attaque des invocations.",
    pointCost: 1,
    modifiers: {},
    summonModifiers: {
      countMultiplier: "2",
      healthMultiplier: bigValue(1.2),
      damageMultiplier: bigValue(1.2),
      defenseMultiplier: bigValue(1.2),
      attackSpeedMultiplier: 1.1
    }
  },
  {
    id: "summoning-overload", branchId: "summoning",
    classId: "arcanist",
    name: "Essaim transcendant",
    description: "Multiplie encore par deux le nombre d'invocations. +15 % de PV, dégâts et défense ; +10 % de vitesse d'attaque.",
    pointCost: 1,
    prerequisiteIds: ["summoning-convergence"],
    modifiers: {},
    summonModifiers: {
      countMultiplier: "2",
      healthMultiplier: bigValue(1.15),
      damageMultiplier: bigValue(1.15),
      defenseMultiplier: bigValue(1.15),
      attackSpeedMultiplier: 1.1
    }
  },
  {
    id: "weakening-field", branchId: "defense",
    procDefinitions: [{ id: "weakening-echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.15) }] }],
    classId: "arcanist",
    name: "Champ d'affaiblissement",
    description: "Chaque frappe déclenche un écho à 15 % de dégâts. -5 % aux dégâts ennemis.",
    pointCost: 1,
    prerequisiteIds: ["temporal-discipline"],
    modifiers: { enemyDamageMultiplier: 0.95 }
  }
];
