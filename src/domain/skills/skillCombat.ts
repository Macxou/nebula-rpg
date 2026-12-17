import {
  BIG_ZERO, addBigValues, bigValue, compareBigValues, subtractBigValues,
  multiplyBigValues, type BigValue
} from "../combat/bigValue";
import { advanceCombat, type CombatEvent, type CombatState } from "../combat/combat";
import { chooseAutomaticSkill, type SkillDefinition, type SkillLoadoutEntry } from "./automaticSkill";

export interface SkillCombatState {
  resource: BigValue;
  maxResource: BigValue;
  regenerationPerSecond: BigValue;
  nextReadyAtBySkill: Record<string, number>;
  shield: BigValue;
  shieldExpiresAtMs: number;
  enemyAttacksPerSecond: number;
  nextEnemyAttackAtMs: number;
  playerDefeated: boolean;
  eventSequence: number;
  enemyAttackCount: number;
  skillCastCount: number;
  started: boolean;
}

export function createSkillCombatState(enemyAttacksPerSecond = 0.625): SkillCombatState {
  if (!Number.isFinite(enemyAttacksPerSecond) || enemyAttacksPerSecond <= 0) {
    throw new RangeError("enemyAttacksPerSecond must be positive and finite");
  }
  return {
    resource: bigValue(100),
    maxResource: bigValue(100),
    regenerationPerSecond: bigValue(5),
    nextReadyAtBySkill: {},
    shield: BIG_ZERO,
    shieldExpiresAtMs: 0,
    enemyAttacksPerSecond,
    nextEnemyAttackAtMs: 1000 / enemyAttacksPerSecond,
    playerDefeated: false,
    eventSequence: 1,
    enemyAttackCount: 0,
    skillCastCount: 0,
    started: false
  };
}

function clampToZero(value: BigValue): BigValue {
  return compareBigValues(value, BIG_ZERO) <= 0 ? BIG_ZERO : value;
}

function emit(
  state: SkillCombatState,
  events: CombatEvent[],
  event: Omit<CombatEvent, "id">
): SkillCombatState {
  if (!Number.isSafeInteger(state.eventSequence) || state.eventSequence < 1 || state.eventSequence >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Combat event sequence exhausted the safe integer range");
  }
  events.push({ ...event, id: state.eventSequence });
  return { ...state, eventSequence: state.eventSequence + 1 };
}

function regenerateResource(state: SkillCombatState, elapsedMs: number): SkillCombatState {
  if (elapsedMs <= 0 || state.regenerationPerSecond.mantissa === 0) return state;
  const gain = multiplyBigValues(state.regenerationPerSecond, bigValue(elapsedMs / 1000));
  const regenerated = addBigValues(state.resource, gain);
  return {
    ...state,
    resource: compareBigValues(regenerated, state.maxResource) > 0 ? state.maxResource : regenerated
  };
}

/**
 * Simulates base attacks, enemy attacks, resource regeneration and automatic skills.
 * Decision points are combat events, so the result does not depend on render frame rate.
 */
export function advanceCombatWithSkills(
  initialCombat: CombatState,
  initialSkills: SkillCombatState,
  elapsedMs: number,
  loadout: readonly SkillLoadoutEntry[],
  definitions: readonly SkillDefinition[]
): { combat: CombatState; skills: SkillCombatState; events: CombatEvent[] } {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("elapsedMs must be a finite non-negative number");
  }
  if (!Number.isFinite(initialSkills.enemyAttacksPerSecond) || initialSkills.enemyAttacksPerSecond <= 0) {
    throw new RangeError("enemyAttacksPerSecond must be positive and finite");
  }
  if (compareBigValues(initialSkills.resource, BIG_ZERO) < 0 ||
      compareBigValues(initialSkills.maxResource, BIG_ZERO) <= 0 ||
      compareBigValues(initialSkills.resource, initialSkills.maxResource) > 0 ||
      compareBigValues(initialSkills.regenerationPerSecond, BIG_ZERO) < 0 ||
      compareBigValues(initialSkills.shield, BIG_ZERO) < 0) {
    throw new RangeError("Invalid skill combat resource or shield state");
  }

  let combat = { ...initialCombat };
  let skills = { ...initialSkills, nextReadyAtBySkill: { ...initialSkills.nextReadyAtBySkill } };
  const events: CombatEvent[] = [];
  const targetElapsedMs = combat.elapsedMs + elapsedMs;
  if (!Number.isFinite(targetElapsedMs)) throw new RangeError("Combat elapsed time overflow");

  const attemptSkill = () => {
    if (combat.defeated || skills.playerDefeated) return;
    const decision = chooseAutomaticSkill(
      { nowMs: combat.elapsedMs, resource: skills.resource, nextReadyAtBySkill: skills.nextReadyAtBySkill },
      {
        playerHp: combat.playerHp,
        playerMaxHp: combat.playerMaxHp,
        targetHp: combat.enemyHp,
        targetMaxHp: combat.enemyMaxHp
      },
      [...loadout],
      [...definitions]
    );
    if (!decision) return;
    skills = {
      ...skills,
      resource: decision.state.resource,
      nextReadyAtBySkill: decision.state.nextReadyAtBySkill,
      skillCastCount: skills.skillCastCount + 1
    };

    if (decision.skill.effect.kind === "damage") {
      const remaining = clampToZero(subtractBigValues(combat.enemyHp, decision.skill.effect.baseDamage));
      combat = { ...combat, enemyHp: remaining, defeated: compareBigValues(remaining, BIG_ZERO) === 0 };
      skills = emit(skills, events, {
        type: combat.defeated ? "enemy-defeated" : "skill-cast",
        damage: decision.skill.effect.baseDamage,
        atMs: combat.elapsedMs,
        skillId: decision.skill.id
      });
    } else {
      const activeShield = combat.elapsedMs >= skills.shieldExpiresAtMs ? BIG_ZERO : skills.shield;
      const expiresAt = combat.elapsedMs + decision.skill.effect.durationMs;
      if (!Number.isFinite(expiresAt)) throw new RangeError("Shield expiry timestamp overflow");
      skills = {
        ...skills,
        shield: addBigValues(activeShield, decision.skill.effect.amount),
        shieldExpiresAtMs: Math.max(skills.shieldExpiresAtMs, expiresAt)
      };
      skills = emit(skills, events, {
        type: "skill-cast",
        damage: BIG_ZERO,
        atMs: combat.elapsedMs,
        skillId: decision.skill.id
      });
    }
  };

  if (!skills.started) {
    skills = { ...skills, started: true };
    attemptSkill();
  }

  while (!combat.defeated && !skills.playerDefeated && combat.elapsedMs < targetElapsedMs) {
    const playerAttackAt = Math.max(combat.elapsedMs, combat.nextAttackAtMs);
    const enemyAttackAt = Math.max(combat.elapsedMs, skills.nextEnemyAttackAtMs);
    const nextAt = Math.min(playerAttackAt, enemyAttackAt, targetElapsedMs);
    const delta = nextAt - combat.elapsedMs;
    skills = regenerateResource(skills, delta);

    const baseStep = advanceCombat(combat, delta);
    combat = baseStep.state;
    for (const event of baseStep.events) {
      skills = emit(skills, events, {
        type: event.type,
        damage: event.damage,
        atMs: event.atMs
      });
    }
    if (combat.defeated) break;
    if (baseStep.events.length > 0) attemptSkill();
    if (combat.defeated) break;

    if (skills.nextEnemyAttackAtMs <= combat.elapsedMs && skills.nextEnemyAttackAtMs <= targetElapsedMs) {
      if (combat.elapsedMs >= skills.shieldExpiresAtMs) {
        skills = { ...skills, shield: BIG_ZERO };
      }
      const absorbed = compareBigValues(skills.shield, combat.enemyDamage) >= 0
        ? combat.enemyDamage
        : skills.shield;
      const remainingShield = clampToZero(subtractBigValues(skills.shield, absorbed));
      const damageToPlayer = clampToZero(subtractBigValues(combat.enemyDamage, absorbed));
      const remainingHp = clampToZero(subtractBigValues(combat.playerHp, damageToPlayer));
      combat = { ...combat, playerHp: remainingHp };
      skills = {
        ...skills,
        shield: remainingShield,
        enemyAttackCount: skills.enemyAttackCount + 1
      };
      skills = emit(skills, events, {
        type: "enemy-hit",
        damage: damageToPlayer,
        atMs: combat.elapsedMs
      });
      if (compareBigValues(remainingHp, BIG_ZERO) === 0) {
        skills = { ...skills, playerDefeated: true };
        skills = emit(skills, events, {
          type: "player-defeated",
          damage: damageToPlayer,
          atMs: combat.elapsedMs
        });
        break;
      }
      const interval = 1000 / skills.enemyAttacksPerSecond;
      const nextEnemyAttackAtMs = skills.nextEnemyAttackAtMs + interval;
      if (!Number.isFinite(nextEnemyAttackAtMs) || nextEnemyAttackAtMs <= skills.nextEnemyAttackAtMs) {
        throw new RangeError("Enemy attack interval is below simulation time resolution");
      }
      skills = { ...skills, nextEnemyAttackAtMs };
      attemptSkill();
    }

    if (combat.elapsedMs >= targetElapsedMs) break;
  }

  if (!combat.defeated && !skills.playerDefeated && combat.elapsedMs < targetElapsedMs) {
    const delta = targetElapsedMs - combat.elapsedMs;
    skills = regenerateResource(skills, delta);
    const baseStep = advanceCombat(combat, delta);
    combat = baseStep.state;
    for (const event of baseStep.events) {
      skills = emit(skills, events, {
        type: event.type,
        damage: event.damage,
        atMs: event.atMs
      });
    }
  }

  return { combat, skills, events };
}
