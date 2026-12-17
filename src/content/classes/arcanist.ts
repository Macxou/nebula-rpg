import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

/** Initial tuning values; these are content data, not final balance values. */
export const arcanistSkills: SkillDefinition[] = [
  {
    id: "astral-projectile",
    name: "Projectile astral",
    classId: "arcanist",
    cooldownMs: 3000,
    resourceCost: bigValue(15),
    condition: { kind: "always" },
    effect: { kind: "damage", baseDamage: bigValue(60) }
  },
  {
    id: "astral-barrage",
    name: "Rafale astrale",
    classId: "arcanist",
    specializationId: "destruction",
    cooldownMs: 9000,
    resourceCost: bigValue(30),
    condition: { kind: "always" },
    effect: { kind: "multi-hit", baseDamage: bigValue(28), hitCount: "5", intervalMs: 180, damageCoefficient: bigValue(1) }
  },
  {
    id: "astral-barrier",
    name: "Barrière astrale",
    classId: "arcanist",
    cooldownMs: 12000,
    resourceCost: bigValue(25),
    condition: { kind: "player-hp-below", percent: 40 },
    effect: { kind: "shield", amount: bigValue(50), durationMs: 5000 }
  },
  {
    id: "unstable-nova",
    name: "Nova instable",
    classId: "arcanist",
    cooldownMs: 8000,
    resourceCost: bigValue(35),
    condition: { kind: "target-hp-below", percent: 50 },
    effect: { kind: "damage", baseDamage: bigValue(120) }
  },
  {
    id: "singularity-lance",
    name: "Lance de singularité",
    classId: "arcanist",
    specializationId: "destruction",
    cooldownMs: 14000,
    resourceCost: bigValue(45),
    condition: { kind: "target-hp-below", percent: 75 },
    effect: { kind: "damage", baseDamage: bigValue(240) }
  },
  {
    id: "arcane-overload",
    name: "Surcharge arcanique",
    classId: "arcanist",
    specializationId: "destruction",
    cooldownMs: 5000,
    resourceCost: bigValue(20),
    condition: { kind: "always" },
    effect: { kind: "damage", baseDamage: bigValue(90) }
  },
  {
    id: "astral-familiar-call",
    name: "Invocation du familier astral",
    classId: "arcanist",
    specializationId: "summoning",
    cooldownMs: 18000,
    resourceCost: bigValue(40),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "astral-familiar" }
  },
  {
    id: "astral-guardian-call",
    name: "Invocation du gardien de constellation",
    classId: "arcanist",
    specializationId: "summoning",
    cooldownMs: 26000,
    resourceCost: bigValue(50),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "astral-guardian" }
  },
  {
    id: "astral-sentinel",
    name: "Sentinelle astrale",
    classId: "arcanist",
    specializationId: "summoning",
    cooldownMs: 16000,
    resourceCost: bigValue(40),
    condition: { kind: "player-hp-below", percent: 70 },
    effect: { kind: "shield", amount: bigValue(90), durationMs: 8000 }
  },
  {
    id: "convergent-ward",
    name: "Égide convergente",
    classId: "arcanist",
    specializationId: "summoning",
    cooldownMs: 9000,
    resourceCost: bigValue(20),
    condition: { kind: "player-hp-below", percent: 85 },
    effect: { kind: "shield", amount: bigValue(45), durationMs: 5000 }
  },
  {
    id: "temporal-bind",
    name: "Entrave temporelle",
    classId: "arcanist",
    specializationId: "control",
    cooldownMs: 14000,
    resourceCost: bigValue(35),
    condition: { kind: "always" },
    effect: { kind: "weakness", enemyDamageMultiplier: 0.55, durationMs: 6000 }
  },
  {
    id: "entropy-mark",
    name: "Marque d'entropie",
    classId: "arcanist",
    specializationId: "control",
    cooldownMs: 7000,
    resourceCost: bigValue(25),
    condition: { kind: "target-hp-below", percent: 80 },
    effect: { kind: "damage", baseDamage: bigValue(80) }
  }
];

export function getArcanistSkillsForSpecialization(specializationId?: string): SkillDefinition[] {
  return arcanistSkills.filter(skill => !skill.specializationId || skill.specializationId === specializationId);
}