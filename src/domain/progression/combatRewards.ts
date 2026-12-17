import { bigValue, multiplyBigValues, type BigValue } from "../combat/bigValue";
import type { CombatEvent } from "../combat/combat";
import { grantSharedExperience, type CharacterState } from "../character/character";

/** Initial reward tuning for the first elite encounter. */
export const EXPERIENCE_PER_DEFEATED_ENEMY: BigValue = bigValue(35);

/** Applies one shared XP reward per enemy-defeated event in a deterministic combat step. */
export function grantCombatExperienceRewards(
  character: CharacterState,
  events: readonly CombatEvent[],
  rewardPerEnemy: BigValue = EXPERIENCE_PER_DEFEATED_ENEMY
): CharacterState {
  const defeatedCount = events.reduce((count, event) => count + (event.type === "enemy-defeated" ? 1 : 0), 0);
  if (defeatedCount === 0) return character;
  return grantSharedExperience(character, multiplyBigValues(rewardPerEnemy, bigValue(defeatedCount)));
}
