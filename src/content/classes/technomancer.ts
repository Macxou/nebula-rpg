import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const technomancerSkills: SkillDefinition[] = [
  {
    id: "scout-drone-call",
    name: "Déploiement de drones éclaireurs",
    classId: "technomancer",
    specializationId: "drones",
    cooldownMs: 14000,
    resourceCost: bigValue(30),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "scout-drone" }
  },
  {
    id: "siege-turret-deploy",
    name: "Déploiement de tourelle de siège",
    classId: "technomancer",
    specializationId: "artillery",
    cooldownMs: 26000,
    resourceCost: bigValue(45),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "siege-turret" }
  }
];
