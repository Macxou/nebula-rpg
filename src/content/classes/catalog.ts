export type ClassId = "arcanist" | "technomancer" | "guardian";
export interface SpecializationDefinition {
  id: string;
  name: string;
  unlockLevel: number;
  description: string;
}
export interface ClassDefinition {
  id: ClassId;
  name: string;
  role: string;
  specializations: SpecializationDefinition[];
}

/** Unlock levels are initial tuning values and remain data-driven for later balancing. */
export const classCatalog: ClassDefinition[] = [
  {
    id: "arcanist", name: "Arcaniste", role: "Magie astrale", specializations: [
      { id: "destruction", name: "Destruction", unlockLevel: 1, description: "Amplifie les dégâts directs et les frappes astrales." },
      { id: "summoning", name: "Invocation", unlockLevel: 5, description: "Renforce les entités invoquées et les effets persistants." },
      { id: "control", name: "Contrôle", unlockLevel: 10, description: "Manipule les ennemis, les cooldowns et les états de combat." }
    ]
  },
  {
    id: "technomancer", name: "Technomancien", role: "Technologie avancée", specializations: [
      { id: "drones", name: "Drones", unlockLevel: 8, description: "Déploie des unités autonomes et des essaims mécaniques." },
      { id: "artillery", name: "Artillerie", unlockLevel: 12, description: "Concentre les dégâts dans des salves technologiques." },
      { id: "support", name: "Support", unlockLevel: 16, description: "Optimise les ressources, les protections et les alliés." }
    ]
  },
  {
    id: "guardian", name: "Gardien", role: "Combat et protection", specializations: [
      { id: "defense", name: "Défense", unlockLevel: 15, description: "Renforce l'armure, les boucliers et la survie." },
      { id: "berserker", name: "Berserker", unlockLevel: 20, description: "Convertit les blessures et la rage en puissance offensive." },
      { id: "control", name: "Contrôle", unlockLevel: 25, description: "Entrave les ennemis et maîtrise le rythme du combat." }
    ]
  }
];
