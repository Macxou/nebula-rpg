import { BIG_ZERO, bigValue, compareBigValues, subtractBigValues, multiplyBigValues, type BigValue } from "../combat/bigValue";

export type SkillCondition =
  | { kind: "always" }
  | { kind: "player-hp-below"; percent: number }
  | { kind: "target-hp-below"; percent: number };

export type SkillEffect =
  | { kind: "damage"; baseDamage: BigValue }
  | { kind: "multi-hit"; baseDamage: BigValue; hitCount: string; intervalMs: number; damageCoefficient: BigValue }
  | { kind: "shield"; amount: BigValue; durationMs: number }
  | { kind: "weakness"; enemyDamageMultiplier: number; durationMs: number }
  | { kind: "summon"; summonId: string };

export interface SkillDefinition {
  id: string;
  name?: string;
  classId: string;
  specializationId?: string;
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
  resourceByClass?: Record<string, BigValue>;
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
  if (compareBigValues(context.playerMaxHp, BIG_ZERO) <= 0 || compareBigValues(context.targetMaxHp, BIG_ZERO) <= 0) {
    throw new RangeError("Maximum HP values must be positive");
  }
  if (compareBigValues(state.resource, BIG_ZERO) < 0) throw new RangeError("Resource cannot be negative");
  const definitionById = new Map<string, SkillDefinition>();
  for (const skill of definitions) {
    if (definitionById.has(skill.id)) throw new Error("Duplicate skill definition: " + skill.id);
    if (compareBigValues(skill.resourceCost, BIG_ZERO) < 0) throw new RangeError("Skill resource cost cannot be negative");
    definitionById.set(skill.id, skill);
  }
  for (const entry of loadout) {
    if (!Number.isFinite(entry.priority)) throw new RangeError("Skill priority must be finite");
  }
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
    if (!Number.isFinite(readyAt) || readyAt < 0) throw new RangeError("Skill ready timestamp must be non-negative and finite");
    if (state.nowMs < readyAt) continue;
    const classResource = state.resourceByClass?.[skill.classId];
    if (state.resourceByClass && !classResource) continue;
    const availableResource = classResource ?? state.resource;
    if (compareBigValues(availableResource, skill.resourceCost) < 0) continue;
    if (!conditionMatches(skill.condition, context)) continue;

    const nextReadyAt = state.nowMs + skill.cooldownMs;
    if (!Number.isFinite(nextReadyAt)) throw new RangeError("Skill cooldown timestamp overflow");
    return {
      skill,
      state: {
        ...state,
        resource: classResource ? state.resource : subtractBigValues(state.resource, skill.resourceCost),
        resourceByClass: classResource ? { ...state.resourceByClass, [skill.classId]: subtractBigValues(classResource, skill.resourceCost) } : state.resourceByClass,
        nextReadyAtBySkill: {
          ...state.nextReadyAtBySkill,
          [skill.id]: nextReadyAt
        }
      }
    };
  }
  return undefined;
}
