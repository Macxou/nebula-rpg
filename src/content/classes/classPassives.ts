import { arcanistPassives } from "./arcanistPassives";
import { technomancerPassives } from "./technomancerPassives";
import { guardianPassives } from "./guardianPassives";

export const classPassiveCatalog = [
  ...arcanistPassives,
  ...technomancerPassives,
  ...guardianPassives
] as const;
