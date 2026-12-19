import { bigValue } from "../shared/bigValue";
import type { CombatUnit } from "../combat/turnBasedCombat";

export interface SummonDefinition {
  id: string;
  name: string;
  description: string;
  health: number;
  attackDamage: number;
}

export const STARTER_SUMMON: SummonDefinition = {
  id: "ember-wisp",
  name: "Flammèche",
  description: "Une petite invocation astrale qui attaque automatiquement la cible du voyageur.",
  health: 60,
  attackDamage: 12
};

export function createStarterSummonCombatUnit(): CombatUnit {
  const maxHealth = bigValue(STARTER_SUMMON.health);
  return {
    id: STARTER_SUMMON.id,
    name: STARTER_SUMMON.name,
    health: maxHealth,
    maxHealth,
    attackDamage: bigValue(STARTER_SUMMON.attackDamage)
  };
}
