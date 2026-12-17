import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const guardianSkills: SkillDefinition[] = [
  {
    id: "oath-sentinel-call",
    name: "Appel de la sentinelle du serment",
    classId: "guardian",
    specializationId: "defense",
    cooldownMs: 24000,
    resourceCost: bigValue(15),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "oath-sentinel" }
  },
  {
    id: "war-echo-call",
    name: "Invocation de l'écho de guerre",
    classId: "guardian",
    specializationId: "berserker",
    cooldownMs: 20000,
    resourceCost: bigValue(20),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "war-echo" }
  }
];
