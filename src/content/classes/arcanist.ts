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
  }
];