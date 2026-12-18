export interface EncounterState {
  enemyHealth: number;
  readonly enemyMaxHealth: number;
  essence: number;
  defeated: boolean;
  attacks: number;
}

export const ENCOUNTER_REWARD = 12;
export const PLAYER_DAMAGE = 18;

export function createEncounter(): EncounterState {
  return {
    enemyHealth: 90,
    enemyMaxHealth: 90,
    essence: 0,
    defeated: false,
    attacks: 0,
  };
}

export function attack(state: EncounterState): EncounterState {
  if (state.defeated) return state;

  const enemyHealth = Math.max(0, state.enemyHealth - PLAYER_DAMAGE);
  const defeated = enemyHealth === 0;

  return {
    ...state,
    enemyHealth,
    defeated,
    attacks: state.attacks + 1,
    essence: defeated ? state.essence + ENCOUNTER_REWARD : state.essence,
  };
}
