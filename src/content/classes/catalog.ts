export type ClassId = "arcanist" | "technomancer" | "guardian";
export interface SpecializationDefinition { id: string; name: string; }
export interface ClassDefinition { id: ClassId; name: string; role: string; specializations: SpecializationDefinition[]; }
export const classCatalog: ClassDefinition[] = [
  { id: "arcanist", name: "Arcaniste", role: "Magie astrale", specializations: [
    { id: "destruction", name: "Destruction" }, { id: "summoning", name: "Invocation" }, { id: "control", name: "Contrôle" }
  ]},
  { id: "technomancer", name: "Technomancien", role: "Technologie avancée", specializations: [
    { id: "drones", name: "Drones" }, { id: "artillery", name: "Artillerie" }, { id: "support", name: "Support" }
  ]},
  { id: "guardian", name: "Gardien", role: "Combat et protection", specializations: [
    { id: "defense", name: "Défense" }, { id: "berserker", name: "Berserker" }, { id: "control", name: "Contrôle" }
  ]}
];