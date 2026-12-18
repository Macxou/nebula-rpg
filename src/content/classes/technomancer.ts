import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const technomancerSkills: SkillDefinition[] = [
  {
    id: "sentinel-drone-deploy",
    name: "Déploiement du drone sentinelle",
    classId: "technomancer",
    specializationId: "support",
    cooldownMs: 22000,
    resourceCost: bigValue(38),
    condition: { kind: "always" },
    effect: { kind: "summon", summonId: "sentinel-drone" }
  },
  {
    id: "technomancer-pulse",
    name: "Impulsion technologique",
    classId: "technomancer",
    cooldownMs: 2500,
    resourceCost: bigValue(8),
    condition: { kind: "always" },
    effect: { kind: "damage", baseDamage: bigValue(50) }
  },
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
    id: "micro-missile-swarm",
    name: "Essaim de micro-missiles",
    classId: "technomancer",
    specializationId: "drones",
    cooldownMs: 9000,
    resourceCost: bigValue(24),
    condition: { kind: "always" },
    effect: { kind: "multi-hit", baseDamage: bigValue(22), hitCount: "5", intervalMs: 180, damageCoefficient: bigValue(1) }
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
  },
  {
    id: "orbital-barrage",
    name: "Barrage orbital",
    classId: "technomancer",
    specializationId: "artillery",
    cooldownMs: 12000,
    resourceCost: bigValue(40),
    condition: { kind: "always" },
    effect: { kind: "multi-hit", baseDamage: bigValue(40), hitCount: "4", intervalMs: 320, damageCoefficient: bigValue(1) }
  },
  {
    id: "nanite-barrier",
    name: "Barrière de nanites",
    classId: "technomancer",
    specializationId: "support",
    cooldownMs: 15000,
    resourceCost: bigValue(35),
    condition: { kind: "player-hp-below", percent: 60 },
    effect: { kind: "shield", amount: bigValue(85), durationMs: 8000 }
  },
  {
    id: "disruptor-pulse",
    name: "Impulsion de brouillage",
    classId: "technomancer",
    specializationId: "support",
    cooldownMs: 12000,
    resourceCost: bigValue(25),
    condition: { kind: "always" },
    effect: { kind: "weakness", enemyDamageMultiplier: 0.8, durationMs: 6000 }
  }
];
