import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const technomancerSkills: SkillDefinition[] = [
  { id: "pulse-bolt", name: "Trait d'impulsion", classId: "technomancer", cooldownMs: 2000, resourceCost: bigValue(10), condition: { kind: "always" }, effect: { kind: "damage", baseDamage: bigValue(55) } },
  { id: "scout-drone-deployment", name: "Déploiement de drones", classId: "technomancer", specializationId: "drones", cooldownMs: 16000, resourceCost: bigValue(25), condition: { kind: "always" }, effect: { kind: "summon", summonId: "scout-drone" } },
  { id: "overclocked-volley", name: "Salve surcadencée", classId: "technomancer", specializationId: "drones", cooldownMs: 9000, resourceCost: bigValue(30), condition: { kind: "always" }, effect: { kind: "multi-hit", baseDamage: bigValue(18), hitCount: "4", intervalMs: 200, damageCoefficient: bigValue(1) } },
  { id: "siege-turret-deployment", name: "Déploiement de tourelle", classId: "technomancer", specializationId: "artillery", cooldownMs: 22000, resourceCost: bigValue(40), condition: { kind: "always" }, effect: { kind: "summon", summonId: "siege-turret" } },
  { id: "orbital-shell", name: "Obus orbital", classId: "technomancer", specializationId: "artillery", cooldownMs: 12000, resourceCost: bigValue(35), condition: { kind: "target-hp-below", percent: 80 }, effect: { kind: "damage", baseDamage: bigValue(210) } },
  { id: "repair-field", name: "Champ de réparation", classId: "technomancer", specializationId: "support", cooldownMs: 14000, resourceCost: bigValue(25), condition: { kind: "player-hp-below", percent: 70 }, effect: { kind: "shield", amount: bigValue(75), durationMs: 7000 } },
  { id: "nanite-support", name: "Essaim nanite", classId: "technomancer", specializationId: "support", cooldownMs: 18000, resourceCost: bigValue(35), condition: { kind: "player-hp-below", percent: 55 }, effect: { kind: "shield", amount: bigValue(120), durationMs: 9000 } }
];
