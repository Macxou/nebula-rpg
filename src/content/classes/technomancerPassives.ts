import type { PassiveDefinition } from "../../domain/character/passives";
import { bigValue } from "../../domain/combat/bigValue";

export const technomancerPassives: PassiveDefinition[] = [
  { id: "drone-overclock", classId: "technomancer", name: "Surcadence des drones", description: "+5 % aux dégâts des compétences et à la cadence des invocations.", pointCost: 1, modifiers: { skillDamageMultiplier: 1.05 }, summonModifiers: { attackSpeedMultiplier: 1.05 } },
  { id: "modular-hulls", classId: "technomancer", name: "Châssis modulaires", description: "+15 % aux PV des invocations mécaniques.", pointCost: 1, prerequisiteIds: ["drone-overclock"], modifiers: {}, summonModifiers: { healthMultiplier: bigValue(1.15) } },
  { id: "swarm-control", classId: "technomancer", name: "Contrôle d'essaim", description: "Double le nombre d'invocations et ajoute une unité à chaque groupe.", pointCost: 1, prerequisiteIds: ["modular-hulls"], modifiers: {}, summonModifiers: { additionalCount: "1", countMultiplier: "2" } },
  { id: "nanite-recycling", classId: "technomancer", name: "Recyclage nanite", description: "+10 % de régénération de charge technologique.", pointCost: 1, modifiers: { resourceRegenerationMultiplier: 1.1 } },
  { id: "artillery-guidance", classId: "technomancer", name: "Guidage balistique", description: "+10 % aux dégâts des compétences d'artillerie.", pointCost: 1, prerequisiteIds: ["nanite-recycling"], modifiers: { skillDamageMultiplier: 1.1 } },
  { id: "autonomous-targeting", classId: "technomancer", name: "Ciblage autonome", description: "+12 % aux dégâts des invocations.", pointCost: 1, prerequisiteIds: ["artillery-guidance"], modifiers: {}, summonModifiers: { damageMultiplier: bigValue(1.12) } }
];
