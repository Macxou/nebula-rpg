import { bigValue } from "../../domain/combat/bigValue";
import type { SkillDefinition } from "../../domain/skills/automaticSkill";

export const guardianSkills: SkillDefinition[] = [
  { id: "shield-breaker", name: "Brise-garde", classId: "guardian", cooldownMs: 2500, resourceCost: bigValue(10), condition: { kind: "always" }, effect: { kind: "damage", baseDamage: bigValue(65) } },
  { id: "oath-sentinel-call", name: "Appel de la sentinelle", classId: "guardian", specializationId: "defense", cooldownMs: 18000, resourceCost: bigValue(30), condition: { kind: "always" }, effect: { kind: "summon", summonId: "oath-sentinel" } },
  { id: "iron-wall", name: "Mur de fer", classId: "guardian", specializationId: "defense", cooldownMs: 14000, resourceCost: bigValue(25), condition: { kind: "player-hp-below", percent: 70 }, effect: { kind: "shield", amount: bigValue(110), durationMs: 8000 } },
  { id: "rage-cleave", name: "Fendoir furieux", classId: "guardian", specializationId: "berserker", cooldownMs: 8000, resourceCost: bigValue(20), condition: { kind: "always" }, effect: { kind: "multi-hit", baseDamage: bigValue(32), hitCount: "3", intervalMs: 250, damageCoefficient: bigValue(1) } },
  { id: "war-echo-call", name: "Invocation de l'écho de guerre", classId: "guardian", specializationId: "berserker", cooldownMs: 16000, resourceCost: bigValue(35), condition: { kind: "always" }, effect: { kind: "summon", summonId: "war-echo" } },
  { id: "intimidating-roar", name: "Cri d'intimidation", classId: "guardian", specializationId: "control", cooldownMs: 12000, resourceCost: bigValue(20), condition: { kind: "always" }, effect: { kind: "weakness", enemyDamageMultiplier: 0.6, durationMs: 5000 } },
  { id: "ground-breaker", name: "Brise-terre", classId: "guardian", specializationId: "control", cooldownMs: 11000, resourceCost: bigValue(20), condition: { kind: "target-hp-below", percent: 80 }, effect: { kind: "multi-hit", baseDamage: bigValue(26), hitCount: "3", intervalMs: 250, damageCoefficient: bigValue(1) } }
];
