import { bigValue, compareBigValues, subtractBigValues, multiplyBigValues, type BigValue } from "../combat/bigValue";

export type SkillCondition =
  | { kind: "always" }
  | { kind: "player-hp-below"; percent: number }
  | { kind: "target-hp-below"; percent: number };

export type SkillEffect =
  | { kind: "damage"; baseDamage: BigValue }
  | { kind: "shield"; amount: BigValue; durationMs: number };

export interface SkillDefinition {
  id: string;
  classId: string;
  cooldownMs: number;
  resourceCost: BigValue;
  condition: SkillCondition;
  effect: SkillEffect;
}

export interface SkillLoadoutEntry {
  skillId: string;
  priority: number;
  enabled: boolean;
}

export interface AutomaticSkillState {
  nowMs: number;
  resource: BigValue;
  nextReadyAtBySkill: Record<string, number>;
}

export interface SkillDecisionContext {
  playerHp: BigValue;
  playerMaxHp: BigValue;
  targetHp: BigValue;
  targetMaxHp: BigValue;
}

export interface SkillCastDecision {
  skill: SkillDefinition;
  state: AutomaticSkillState;
}

function isBelowPercent(current: BigValue, maximum: BigValue, percent: number): boolean {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new RangeError("Skill condition percent must be between 0 and 100");
  }
  return compareBigValues(
    multiplyBigValues(current, bigValue(100)),
    multiplyBigValues(maximum, bigValue(percent))
  ) < 0;
}

function conditionMatches(condition: SkillCondition, context: SkillDecisionContext): boolean {
  switch (condition.kind) {
    case "always": return true;
    case "player-hp-below": return isBelowPercent(context.playerHp, context.playerMaxHp, condition.percent);
    case "target-hp-below": return isBelowPercent(context.targetHp, context.targetMaxHp, condition.percent);
  }
}

/** Selects at most one skill: lowest numeric priority wins, ties preserve slot order. */
export function chooseAutomaticSkill(
  state: AutomaticSkillState,
  context: SkillDecisionContext,
  loadout: SkillLoadoutEntry[],
  definitions: SkillDefinition[]
): SkillCastDecision | undefined {
  if (!Number.isFinite(state.nowMs) || state.nowMs < 0) throw new RangeError("nowMs must be non-negative");
  const definitionById = new Map(definitions.map(skill => [skill.id, skill]));
  const ordered = loadout
    .map((entry, index) => ({ entry, index }))
    .filter(item => item.entry.enabled)
    .sort((a, b) => a.entry.priority - b.entry.priority || a.index - b.index);

  for (const { entry } of ordered) {
    const skill = definitionById.get(entry.skillId);
    if (!skill) continue;
    if (!Number.isFinite(skill.cooldownMs) || skill.cooldownMs < 0) {
      throw new RangeError("Skill cooldown must be non-negative and finite");
    }
    const readyAt = state.nextReadyAtBySkill[skill.id] ?? 0;
    if (state.nowMs < readyAt) continue;
    if (compareBigValues(state.resource, skill.resourceCost) < 0) continue;
    if (!conditionMatches(skill.condition, context)) continue;

    return {
      skill,
      state: {
        ...state,
        resource: subtractBigValues(state.resource, skill.resourceCost),
        nextReadyAtBySkill: {
          ...state.nextReadyAtBySkill,
          [skill.id]: state.nowMs + skill.cooldownMs
        }
      }
    };
  }
  return undefined;
}
