export type ClassId = "arcanist" | "technomancer" | "guardian";
import type { CombatSpecializationModifiers } from "../../domain/skills/skillCombat";

export interface SpecializationDefinition {
  id: string;
  name: string;
  unlockLevel: number;
  description: string;
  combatModifiers: CombatSpecializationModifiers;
}
export interface ClassDefinition {
  id: ClassId;
  name: string;
  role: string;
  unlockLevel?: number;
  playable?: boolean;
  specializations: SpecializationDefinition[];
}

/** Unlock levels are initial tuning values and remain data-driven for later balancing. */
export const classCatalog: ClassDefinition[] = [
  {
    id: "arcanist", name: "Arcaniste", role: "Magie astrale", unlockLevel: 1, playable: true, specializations: [
      { id: "destruction", name: "Destruction", unlockLevel: 1, description: "Amplifie les dégâts directs et les frappes astrales.", combatModifiers: { skillDamageMultiplier: 1.2, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1, cooldownMultiplier: 1 } },
      { id: "summoning", name: "Invocation", unlockLevel: 5, description: "Accélère la régénération astrale et renforce les protections.", combatModifiers: { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1.25, shieldStrengthMultiplier: 1.2, enemyDamageMultiplier: 1, cooldownMultiplier: 1 } },
      { id: "control", name: "Contrôle", unlockLevel: 10, description: "Réduit la pression ennemie et accélère la disponibilité des compétences.", combatModifiers: { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 0.8, cooldownMultiplier: 0.9 } }
    ]
  },
  {
    id: "technomancer", name: "Technomancien", role: "Technologie avancée", unlockLevel: 8, playable: true, specializations: [
      { id: "drones", name: "Drones", unlockLevel: 8, description: "Déploie des unités autonomes et des essaims mécaniques.", combatModifiers: { skillDamageMultiplier: 1.05, resourceRegenerationMultiplier: 1.15, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1, cooldownMultiplier: 0.95 } },
      { id: "artillery", name: "Artillerie", unlockLevel: 12, description: "Concentre les dégâts dans des salves technologiques.", combatModifiers: { skillDamageMultiplier: 1.2, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1, cooldownMultiplier: 1.05 } },
      { id: "support", name: "Support", unlockLevel: 16, description: "Optimise les ressources, les protections et les alliés.", combatModifiers: { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1.1, shieldStrengthMultiplier: 1.25, enemyDamageMultiplier: 0.9, cooldownMultiplier: 1 } }
    ]
  },
  {
    id: "guardian", name: "Gardien", role: "Combat et protection", unlockLevel: 15, playable: true, specializations: [
      { id: "defense", name: "Défense", unlockLevel: 15, description: "Renforce l'armure, les boucliers et la survie.", combatModifiers: { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1.1, shieldStrengthMultiplier: 1.25, enemyDamageMultiplier: 0.85, cooldownMultiplier: 1 } },
      { id: "berserker", name: "Berserker", unlockLevel: 20, description: "Convertit les blessures et la rage en puissance offensive.", combatModifiers: { skillDamageMultiplier: 1.2, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1.15, cooldownMultiplier: 0.95 } },
      { id: "control", name: "Contrôle", unlockLevel: 25, description: "Entrave les ennemis et maîtrise le rythme du combat.", combatModifiers: { skillDamageMultiplier: 1.05, resourceRegenerationMultiplier: 1.05, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 0.75, cooldownMultiplier: 0.9 } }
    ]
  }
];

/** Initial tuning milestones; adjust from progression simulations before release. */
export const classSlotProgression = [
  { level: 1, slots: 1 },
  { level: 20, slots: 2 },
  { level: 40, slots: 3 }
] as const;
