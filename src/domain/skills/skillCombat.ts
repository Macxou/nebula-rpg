import {
  BIG_ZERO, addBigValues, bigValue, compareBigValues, subtractBigValues,
  multiplyBigValues, type BigValue
} from "../combat/bigValue";
import { advanceCombat, normalizeCombatState, type CombatEvent, type PersistedCombatState, type CombatState } from "../combat/combat";
import type { BossPhaseDefinition } from "../world/world";
import { createClassResourceState, ensureClassResourcePools, gainClassResource, regenerateClassResources, type ClassResourceState } from "../character/classResources";
import type { ClassId } from "../../content/classes/catalog";
import { DEFAULT_SUMMON_SCALING, normalizeSummonGroups, resolveSummonGroup, summonCatalog, type SummonGroup, type SummonScalingModifiers } from "../summons/summons";
import { chooseAutomaticSkill, type SkillDefinition, type SkillLoadoutEntry } from "./automaticSkill";
import {
  createCombatEventState, enqueueRootHit, enqueueRootSkillCast, processCombatEventQueue,
  type CombatEventState, type ProcDefinition
} from "../combat/events";

export interface CombatSpecializationModifiers {
  skillDamageMultiplier: number;
  resourceRegenerationMultiplier: number;
  shieldStrengthMultiplier: number;
  enemyDamageMultiplier: number;
  cooldownMultiplier: number;
}
export const DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS: CombatSpecializationModifiers = {
  skillDamageMultiplier: 1,
  resourceRegenerationMultiplier: 1,
  shieldStrengthMultiplier: 1,
  enemyDamageMultiplier: 1,
  cooldownMultiplier: 1
};

export interface ScheduledMultiHit {
  id: string;
  skillId: string;
  remainingHits: string;
  nextAtMs: number;
  intervalMs: number;
  damage: BigValue;
}
export interface SkillCombatState {
  resource: BigValue;
  maxResource: BigValue;
  classResources?: ClassResourceState;
  summons?: SummonGroup[];
  nextSummonSequence?: string;
  regenerationPerSecond: BigValue;
  nextReadyAtBySkill: Record<string, number>;
  shield: BigValue;
  shieldExpiresAtMs: number;
  enemyDamageMultiplier?: number;
  enemyDamageReductionExpiresAtMs?: number;
  enemyAttacksPerSecond: number;
  nextEnemyAttackAtMs: number;
  playerDefeated: boolean;
  eventSequence: string;
  enemyAttackCount: string;
  skillCastCount: string;
  started: boolean;
  eventState?: CombatEventState;
  criticalChance?: number;
  criticalMultiplier?: BigValue;
  criticalRandomState?: number;
  bossPhaseId?: string;
  bossPhaseDamageMultiplier?: number;
  bossPhaseAttackSpeedMultiplier?: number;
  bossPhaseDamageTakenMultiplier?: number;
  scheduledHits?: ScheduledMultiHit[];
  nextScheduledHitSequence?: string;
}

export function ensureSkillCombatResources(state: SkillCombatState, classIds: readonly ClassId[]): SkillCombatState {
  const pools = state.classResources
    ? ensureClassResourcePools(state.classResources, classIds)
    : createClassResourceState(classIds);
  const legacyPrimary = pools.arcanist
    ? { ...pools.arcanist, current: state.resource, maximum: state.maxResource, regenerationPerSecond: state.regenerationPerSecond }
    : undefined;
  const classResources = !state.classResources && legacyPrimary
    ? { ...pools, arcanist: legacyPrimary }
    : pools;
  const primaryPool = classResources.arcanist ?? Object.values(classResources)[0];
  if (!primaryPool) throw new Error("At least one class resource pool is required");
  return { ...state, classResources, summons: normalizeSummonGroups(state.summons ?? []), resource: primaryPool.current, maxResource: primaryPool.maximum, regenerationPerSecond: primaryPool.regenerationPerSecond };
}

export function createSkillCombatState(enemyAttacksPerSecond = 0.625, classIds: readonly ClassId[] = ["arcanist"]): SkillCombatState {
  if (!Number.isFinite(enemyAttacksPerSecond) || enemyAttacksPerSecond <= 0) {
    throw new RangeError("enemyAttacksPerSecond must be positive and finite");
  }
  const classResources = createClassResourceState(classIds);
  const primaryPool = classResources.arcanist ?? classResources[classIds[0] ?? "arcanist"];
  if (!primaryPool) throw new Error("At least one class resource pool is required");
  return {
    resource: primaryPool.current,
    maxResource: primaryPool.maximum,
    regenerationPerSecond: primaryPool.regenerationPerSecond,
    classResources,
    summons: [],
    nextSummonSequence: "1",
    nextReadyAtBySkill: {},
    shield: BIG_ZERO,
    shieldExpiresAtMs: 0,
    enemyDamageMultiplier: 1,
    enemyDamageReductionExpiresAtMs: 0,
    enemyAttacksPerSecond,
    nextEnemyAttackAtMs: 1000 / enemyAttacksPerSecond,
    playerDefeated: false,
    eventSequence: "1",
    enemyAttackCount: "0",
    skillCastCount: "0",
    started: false,
    criticalChance: 0.05,
    criticalMultiplier: bigValue("1.5"),
    criticalRandomState: 0xA341316C,
    scheduledHits: [],
    nextScheduledHitSequence: "1"
  };
}

function incrementDecimalSequence(value: string): string {
  if (!/^[1-9]\d*$/.test(value)) throw new Error("Scheduled hit sequence must be a positive decimal string");
  return (BigInt(value) + 1n).toString();
}


function normalizeDecimalCounter(value: string | number | undefined, fallback: string, allowZero: boolean): string {
  if (value === undefined) return fallback;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0 || (!allowZero && value === 0)) throw new RangeError("Combat counter must be a non-negative safe integer");
    return BigInt(value).toString();
  }
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) throw new RangeError("Combat counter must be a non-negative decimal string");
  const normalized = BigInt(value).toString();
  if (!allowZero && normalized === "0") throw new RangeError("Combat event sequence must be positive");
  return normalized;
}

function incrementDecimalCounter(value: string): string {
  if (!/^[0-9]+$/.test(value)) throw new RangeError("Combat counter must be a non-negative decimal string");
  return (BigInt(value) + 1n).toString();
}

function clampToZero(value: BigValue): BigValue {
  return compareBigValues(value, BIG_ZERO) <= 0 ? BIG_ZERO : value;
}

function emit(
  state: SkillCombatState,
  events: CombatEvent[],
  event: Omit<CombatEvent, "id">
): SkillCombatState {
  const id = normalizeDecimalCounter(state.eventSequence, "1", false);
  events.push({ ...event, id });
  return { ...state, eventSequence: incrementDecimalSequence(id) };
}

function updateBossPhase(combat: CombatState, skills: SkillCombatState, phases: readonly BossPhaseDefinition[]): SkillCombatState {
  if (phases.length === 0) return skills;
  const candidate = [...phases].reverse().find(phase => compareBigValues(
    multiplyBigValues(combat.enemyHp, bigValue(100)),
    multiplyBigValues(combat.enemyMaxHp, bigValue(phase.healthThresholdPercent))
  ) <= 0);
  if (!candidate) return skills;
  const candidateIndex = phases.findIndex(phase => phase.id === candidate.id);
  const currentIndex = phases.findIndex(phase => phase.id === skills.bossPhaseId);
  if (currentIndex >= 0 && candidateIndex <= currentIndex) return skills;
  const oldSpeed = skills.bossPhaseAttackSpeedMultiplier ?? 1;
  const oldInterval = 1000 / (skills.enemyAttacksPerSecond * oldSpeed);
  const newInterval = 1000 / (skills.enemyAttacksPerSecond * candidate.attackSpeedMultiplier);
  const remaining = Math.max(0, skills.nextEnemyAttackAtMs - combat.elapsedMs);
  const progress = Math.max(0, Math.min(1, 1 - remaining / oldInterval));
  const nextEnemyAttackAtMs = combat.elapsedMs + (1 - progress) * newInterval;
  if (!Number.isFinite(nextEnemyAttackAtMs) || nextEnemyAttackAtMs < combat.elapsedMs) throw new RangeError("Boss phase produced an invalid enemy attack schedule");
  return { ...skills, bossPhaseId: candidate.id, bossPhaseDamageMultiplier: candidate.enemyDamageMultiplier, bossPhaseAttackSpeedMultiplier: candidate.attackSpeedMultiplier, bossPhaseDamageTakenMultiplier: candidate.damageTakenMultiplier ?? 1, nextEnemyAttackAtMs };
}

function regenerateResource(state: SkillCombatState, elapsedMs: number, multiplier: number): SkillCombatState {
  if (elapsedMs <= 0) return state;
  if (state.classResources) {
    const classResources = regenerateClassResources(state.classResources, elapsedMs,
      Object.fromEntries(Object.keys(state.classResources).map(classId => [classId, multiplier])) as Partial<Record<ClassId, number>>);
    const primaryPool = classResources.arcanist ?? Object.values(classResources)[0];
    if (!primaryPool) throw new Error("Combat has no class resource pools");
    return { ...state, classResources, resource: primaryPool.current, maxResource: primaryPool.maximum, regenerationPerSecond: primaryPool.regenerationPerSecond };
  }
  if (state.regenerationPerSecond.mantissa === 0) return state;
  const effectiveRate = multiplyBigValues(state.regenerationPerSecond, bigValue(multiplier));
  const gain = multiplyBigValues(effectiveRate, bigValue(elapsedMs / 1000));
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
  initialCombat: PersistedCombatState,
  initialSkills: SkillCombatState,
  elapsedMs: number,
  loadout: readonly SkillLoadoutEntry[],
  definitions: readonly SkillDefinition[],
  modifiers: CombatSpecializationModifiers = DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS,
  procDefinitions: readonly ProcDefinition[] = [],
  bossPhases: readonly BossPhaseDefinition[] = [],
  summonScaling: SummonScalingModifiers = DEFAULT_SUMMON_SCALING
): { combat: CombatState; skills: SkillCombatState; events: CombatEvent[] } {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("elapsedMs must be a finite non-negative number");
  }
  if (!Number.isFinite(initialSkills.enemyAttacksPerSecond) || initialSkills.enemyAttacksPerSecond <= 0) {
    throw new RangeError("enemyAttacksPerSecond must be positive and finite");
  }
  for (const [name, value] of Object.entries(modifiers)) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(name + " must be positive and finite");
  }
  const adjustedDefinitions = definitions.map(skill => {
    const cooldownMs = skill.cooldownMs * modifiers.cooldownMultiplier;
    if (!Number.isFinite(cooldownMs) || cooldownMs <= 0) throw new RangeError("Adjusted skill cooldown must be positive and finite");
    return { ...skill, cooldownMs };
  });
  if (compareBigValues(initialSkills.resource, BIG_ZERO) < 0 ||
      compareBigValues(initialSkills.maxResource, BIG_ZERO) <= 0 ||
      compareBigValues(initialSkills.resource, initialSkills.maxResource) > 0 ||
      compareBigValues(initialSkills.regenerationPerSecond, BIG_ZERO) < 0 ||
      compareBigValues(initialSkills.shield, BIG_ZERO) < 0) {
    throw new RangeError("Invalid skill combat resource or shield state");
  }

  let combat = normalizeCombatState(initialCombat);
  if (initialSkills.criticalChance !== undefined &&
      (!Number.isFinite(initialSkills.criticalChance) || initialSkills.criticalChance < 0 || initialSkills.criticalChance > 1)) {
    throw new RangeError("criticalChance must be between zero and one");
  }
  if (initialSkills.criticalMultiplier && compareBigValues(initialSkills.criticalMultiplier, bigValue(1)) < 0) {
    throw new RangeError("criticalMultiplier must be at least one");
  }
  const skillClassIds = [...new Set<ClassId>(definitions.length > 0 ? definitions.map(skill => skill.classId as ClassId) : Object.keys(initialSkills.classResources ?? { arcanist: true }) as ClassId[])];
  let skills: SkillCombatState = {
    ...ensureSkillCombatResources(initialSkills, skillClassIds),
    nextReadyAtBySkill: { ...initialSkills.nextReadyAtBySkill },
    enemyDamageMultiplier: initialSkills.enemyDamageMultiplier ?? 1,
    enemyDamageReductionExpiresAtMs: initialSkills.enemyDamageReductionExpiresAtMs ?? 0,
    criticalChance: initialSkills.criticalChance ?? 0.05,
    criticalMultiplier: initialSkills.criticalMultiplier ?? bigValue("1.5"),
    criticalRandomState: initialSkills.criticalRandomState ?? 0xA341316C,
    eventSequence: normalizeDecimalCounter(initialSkills.eventSequence, "1", false),
    enemyAttackCount: normalizeDecimalCounter(initialSkills.enemyAttackCount, "0", true),
    skillCastCount: normalizeDecimalCounter(initialSkills.skillCastCount, "0", true),
    scheduledHits: [...(initialSkills.scheduledHits ?? [])],
    summons: normalizeSummonGroups(initialSkills.summons ?? []),
    nextSummonSequence: initialSkills.nextSummonSequence ?? "1",
    nextScheduledHitSequence: initialSkills.nextScheduledHitSequence ?? "1"
  };
  const events: CombatEvent[] = [];
  let eventState = skills.eventState ?? createCombatEventState({
    enemy: { hp: combat.enemyHp, maxHp: combat.enemyMaxHp }
  });
  if (eventState.queue.length === 0) {
    eventState = {
      ...eventState,
      targets: { ...eventState.targets, enemy: { hp: combat.enemyHp, maxHp: combat.enemyMaxHp } }
    };
  }
  const rollCritical = (damage: BigValue): { damage: BigValue; critical: boolean } => {
    let randomState = (skills.criticalRandomState ?? 0xA341316C) >>> 0;
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    randomState >>>= 0;
    skills = { ...skills, criticalRandomState: randomState };
    const critical = randomState / 0x100000000 < (skills.criticalChance ?? 0.05);
    return {
      damage: multiplyBigValues(critical ? multiplyBigValues(damage, skills.criticalMultiplier ?? bigValue("1.5")) : damage, bigValue(skills.bossPhaseDamageTakenMultiplier ?? 1)),
      critical
    };
  };
  const processQueuedEvents = () => {
    const wasDefeated = combat.defeated;
    const processed = processCombatEventQueue(eventState, procDefinitions);
    let attackCount = BigInt(combat.attackCount);
    eventState = processed.state;
    skills = { ...skills, eventState };
    for (const event of processed.processedEvents) {
      if (event.kind === "hit") attackCount += 1n;
      if (event.kind === "hit" && compareBigValues(event.damage, BIG_ZERO) > 0) {
        skills = emit(skills, events, {
          type: "player-hit",
          damage: event.damage,
          atMs: combat.elapsedMs
        });
      }
    }
    const enemyTarget = eventState.targets.enemy;
    if (!enemyTarget) throw new Error("Combat event state is missing the active enemy target");
    const defeated = compareBigValues(enemyTarget.hp, BIG_ZERO) <= 0;
    combat = { ...combat, attackCount: attackCount.toString(), enemyHp: defeated ? BIG_ZERO : enemyTarget.hp, defeated };
    skills = updateBossPhase(combat, skills, bossPhases);
    if (defeated && !wasDefeated) {
      const lastHit = [...processed.processedEvents].reverse().find(event => event.kind === "hit");
      skills = emit(skills, events, {
        type: "enemy-defeated",
        damage: lastHit?.kind === "hit" ? lastHit.damage : BIG_ZERO,
        atMs: combat.elapsedMs
      });
    }
  };
  const processDueSummonAttacks = (): boolean => {
    let processedAny = false;
    while (!combat.defeated && !skills.playerDefeated) {
      const activeSummons = (skills.summons ?? []).filter(group =>
        group.expiresAtMs === undefined || group.expiresAtMs > combat.elapsedMs
      );
      if (activeSummons.length !== (skills.summons ?? []).length) skills = { ...skills, summons: activeSummons };
      const due = [...activeSummons]
        .filter(group => group.nextAttackAtMs <= combat.elapsedMs)
        .sort((left, right) => left.nextAttackAtMs - right.nextAttackAtMs || left.instanceId.localeCompare(right.instanceId))[0];
      if (!due) break;
      const interval = 1000 / due.statsPerUnit.attacksPerSecond;
      const nextAttackAtMs = due.nextAttackAtMs + interval;
      if (!Number.isFinite(nextAttackAtMs) || nextAttackAtMs <= due.nextAttackAtMs) {
        throw new RangeError("Summon attack interval is below simulation time resolution");
      }
      skills = {
        ...skills,
        summons: activeSummons.map(group => group.instanceId === due.instanceId ? { ...group, nextAttackAtMs } : group)
      };
      const criticalHit = rollCritical(due.aggregateDamagePerAttack);
      eventState = enqueueRootHit(eventState, {
        sourceId: "summon:" + due.instanceId,
        targetId: "enemy",
        damage: criticalHit.damage,
        critical: criticalHit.critical
      });
      skills = { ...skills, eventState };
      processQueuedEvents();
      processedAny = true;
    }
    return processedAny;
  };

  const processDueScheduledHits = (): boolean => {
    let processedAny = false;
    while (!combat.defeated && !skills.playerDefeated) {
      const due = [...(skills.scheduledHits ?? [])]
        .filter(hit => hit.nextAtMs <= combat.elapsedMs)
        .sort((a, b) => a.nextAtMs - b.nextAtMs || (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0))[0];
      if (!due) break;
      const remaining = BigInt(due.remainingHits) - 1n;
      const scheduledHits = (skills.scheduledHits ?? []).filter(hit => hit.id !== due.id);
      if (remaining > 0n) {
        const nextAtMs = due.nextAtMs + due.intervalMs;
        if (!Number.isFinite(nextAtMs) || nextAtMs <= due.nextAtMs) throw new RangeError("Multi-hit interval is below simulation time resolution");
        scheduledHits.push({ ...due, remainingHits: remaining.toString(), nextAtMs });
      }
      skills = { ...skills, scheduledHits };
      const criticalHit = rollCritical(due.damage);
      eventState = enqueueRootHit(eventState, { sourceId: "hero", targetId: "enemy", damage: criticalHit.damage, critical: criticalHit.critical });
      skills = { ...skills, eventState };
      processQueuedEvents();
      processedAny = true;
    }
    return processedAny;
  };

  skills = updateBossPhase(combat, skills, bossPhases);
  const targetElapsedMs = combat.elapsedMs + elapsedMs;
  if (!Number.isFinite(targetElapsedMs)) throw new RangeError("Combat elapsed time overflow");

  const attemptSkill = () => {
    if (combat.defeated || skills.playerDefeated) return;
    const decision = chooseAutomaticSkill(
      { nowMs: combat.elapsedMs, resource: skills.resource,
        resourceByClass: skills.classResources ? Object.fromEntries(Object.entries(skills.classResources).flatMap(([id, pool]) => pool ? [[id, pool.current]] : [])) : undefined,
        nextReadyAtBySkill: skills.nextReadyAtBySkill },
      {
        playerHp: combat.playerHp,
        playerMaxHp: combat.playerMaxHp,
        targetHp: combat.enemyHp,
        targetMaxHp: combat.enemyMaxHp
      },
      [...loadout],
      adjustedDefinitions
    );
    if (!decision) return;
    skills = {
      ...skills,
      resource: decision.state.resourceByClass
        ? (decision.state.resourceByClass.arcanist ?? Object.values(decision.state.resourceByClass)[0] ?? decision.state.resource)
        : decision.state.resource,
      classResources: skills.classResources && decision.state.resourceByClass
        ? Object.fromEntries(Object.entries(skills.classResources).flatMap(([id, pool]) => pool ? [[id, {
            ...pool, current: decision.state.resourceByClass?.[id] ?? pool.current
          }]] : [])) as ClassResourceState
        : skills.classResources,
      nextReadyAtBySkill: decision.state.nextReadyAtBySkill,
      skillCastCount: incrementDecimalCounter(skills.skillCastCount)
    };

    if (decision.skill.effect.kind === "damage") {
      const effectiveDamage = multiplyBigValues(decision.skill.effect.baseDamage, bigValue(modifiers.skillDamageMultiplier));
      const criticalHit = rollCritical(effectiveDamage);
      eventState = enqueueRootSkillCast(eventState, {
        sourceId: "hero", skillId: decision.skill.id, targetId: "enemy", damage: criticalHit.damage
      });
      eventState = enqueueRootHit(eventState, {
        sourceId: "hero", targetId: "enemy", damage: criticalHit.damage, critical: criticalHit.critical
      });
      skills = { ...skills, eventState };
      skills = emit(skills, events, {
        type: "skill-cast",
        damage: criticalHit.damage,
        atMs: combat.elapsedMs,
        skillId: decision.skill.id
      });
      processQueuedEvents();
    } else if (decision.skill.effect.kind === "multi-hit") {
      const effect = decision.skill.effect;
      if (!/^[1-9]\d*$/.test(effect.hitCount)) throw new RangeError("Multi-hit count must be a positive decimal integer string");
      if (!Number.isFinite(effect.intervalMs) || effect.intervalMs <= 0) throw new RangeError("Multi-hit interval must be positive and finite");
      if (compareBigValues(effect.baseDamage, BIG_ZERO) < 0 || compareBigValues(effect.damageCoefficient, BIG_ZERO) <= 0) {
        throw new RangeError("Multi-hit damage and coefficient are invalid");
      }
      const damage = multiplyBigValues(multiplyBigValues(effect.baseDamage, bigValue(modifiers.skillDamageMultiplier)), effect.damageCoefficient);
      const sequence = skills.nextScheduledHitSequence ?? "1";
      const scheduled: ScheduledMultiHit = { id: sequence, skillId: decision.skill.id, remainingHits: effect.hitCount, nextAtMs: combat.elapsedMs, intervalMs: effect.intervalMs, damage };
      skills = { ...skills, nextScheduledHitSequence: incrementDecimalSequence(sequence), scheduledHits: [...(skills.scheduledHits ?? []), scheduled] };
      eventState = enqueueRootSkillCast(eventState, { sourceId: "hero", skillId: decision.skill.id, targetId: "enemy", damage });
      skills = { ...skills, eventState };
      skills = emit(skills, events, { type: "skill-cast", damage, atMs: combat.elapsedMs, skillId: decision.skill.id });
      processQueuedEvents();
      processDueScheduledHits();
    } else if (decision.skill.effect.kind === "summon") {
      const summonId = decision.skill.effect.summonId;
      const definition = summonCatalog.find(item => item.id === summonId);
      if (!definition) throw new Error("Unknown summon definition: " + summonId);
      if (definition.classId !== decision.skill.classId) throw new Error("Summon class does not match the casting skill");
      const sequence = skills.nextSummonSequence ?? "1";
      const group = resolveSummonGroup(definition, summonScaling, combat.elapsedMs, definition.id + ":" + sequence);
      skills = {
        ...skills,
        summons: [...(skills.summons ?? []), group],
        nextSummonSequence: incrementDecimalSequence(sequence)
      };
      eventState = enqueueRootSkillCast(eventState, {
        sourceId: "hero", skillId: decision.skill.id, targetId: "enemy", damage: BIG_ZERO
      });
      skills = { ...skills, eventState };
      skills = emit(skills, events, {
        type: "skill-cast", damage: BIG_ZERO, atMs: combat.elapsedMs, skillId: decision.skill.id
      });
      processQueuedEvents();
    } else if (decision.skill.effect.kind === "shield") {
      const activeShield = combat.elapsedMs >= skills.shieldExpiresAtMs ? BIG_ZERO : skills.shield;
      const expiresAt = combat.elapsedMs + decision.skill.effect.durationMs;
      if (!Number.isFinite(expiresAt) || decision.skill.effect.durationMs <= 0) throw new RangeError("Shield duration must be positive and finite");
      skills = {
        ...skills,
        shield: addBigValues(activeShield, multiplyBigValues(decision.skill.effect.amount, bigValue(modifiers.shieldStrengthMultiplier))),
        shieldExpiresAtMs: Math.max(skills.shieldExpiresAtMs, expiresAt)
      };
      eventState = enqueueRootSkillCast(eventState, {
        sourceId: "hero", skillId: decision.skill.id, targetId: "enemy", damage: BIG_ZERO
      });
      skills = { ...skills, eventState };
      skills = emit(skills, events, {
        type: "skill-cast",
        damage: BIG_ZERO,
        atMs: combat.elapsedMs,
        skillId: decision.skill.id
      });
      processQueuedEvents();
    } else {
      const { enemyDamageMultiplier, durationMs } = decision.skill.effect;
      if (!Number.isFinite(enemyDamageMultiplier) || enemyDamageMultiplier <= 0 || enemyDamageMultiplier >= 1) {
        throw new RangeError("Weakness multiplier must be greater than zero and below one");
      }
      const expiresAt = combat.elapsedMs + durationMs;
      if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(expiresAt)) {
        throw new RangeError("Weakness duration must be positive and finite");
      }
      const existingMultiplier = combat.elapsedMs < (skills.enemyDamageReductionExpiresAtMs ?? 0)
        ? (skills.enemyDamageMultiplier ?? 1)
        : 1;
      skills = {
        ...skills,
        enemyDamageMultiplier: Math.min(existingMultiplier, enemyDamageMultiplier),
        enemyDamageReductionExpiresAtMs: Math.max(skills.enemyDamageReductionExpiresAtMs ?? 0, expiresAt)
      };
      eventState = enqueueRootSkillCast(eventState, {
        sourceId: "hero", skillId: decision.skill.id, targetId: "enemy", damage: BIG_ZERO
      });
      skills = { ...skills, eventState };
      skills = emit(skills, events, {
        type: "skill-cast",
        damage: BIG_ZERO,
        atMs: combat.elapsedMs,
        skillId: decision.skill.id
      });
      processQueuedEvents();
    }
  };

  if (eventState.queue.length > 0) processQueuedEvents();
  processDueScheduledHits();
  processDueSummonAttacks();
  if (!combat.defeated && !skills.playerDefeated && !skills.started) {
    skills = { ...skills, started: true };
    attemptSkill();
  }

  while (!combat.defeated && !skills.playerDefeated && combat.elapsedMs < targetElapsedMs) {
    const playerAttackAt = Math.max(combat.elapsedMs, combat.nextAttackAtMs);
    const enemyAttackAt = Math.max(combat.elapsedMs, skills.nextEnemyAttackAtMs);
    const scheduledHitAt = Math.min(...(skills.scheduledHits ?? []).map(hit => hit.nextAtMs), Number.POSITIVE_INFINITY);
    const summonEventAt = Math.min(...(skills.summons ?? []).flatMap(group =>
      [group.nextAttackAtMs, group.expiresAtMs ?? Number.POSITIVE_INFINITY]
    ), Number.POSITIVE_INFINITY);
    const nextAt = Math.min(playerAttackAt, enemyAttackAt, scheduledHitAt, summonEventAt, targetElapsedMs);
    const delta = nextAt - combat.elapsedMs;
    skills = regenerateResource(skills, delta, modifiers.resourceRegenerationMultiplier);

    const previousEnemyHp = combat.enemyHp;
    const previousAttackCount = combat.attackCount;
    const baseStep = advanceCombat(combat, delta);
    combat = { ...baseStep.state, attackCount: previousAttackCount, enemyHp: previousEnemyHp, defeated: false };
    if (baseStep.events.length > 0) {
      eventState = {
        ...eventState,
        targets: { ...eventState.targets, enemy: { hp: previousEnemyHp, maxHp: combat.enemyMaxHp } }
      };
      for (const event of baseStep.events) {
        const criticalHit = rollCritical(event.damage);
        eventState = enqueueRootHit(eventState, {
          sourceId: "hero", targetId: "enemy", damage: criticalHit.damage, critical: criticalHit.critical
        });
      }
      skills = { ...skills, eventState };
      processQueuedEvents();
    }
    if (combat.defeated) break;
    const scheduledHitProcessed = processDueScheduledHits();
    const summonAttackProcessed = processDueSummonAttacks();
    if (combat.defeated) break;
    if (baseStep.events.length > 0 || scheduledHitProcessed || summonAttackProcessed) attemptSkill();
    if (combat.defeated) break;

    if (skills.nextEnemyAttackAtMs <= combat.elapsedMs && skills.nextEnemyAttackAtMs <= targetElapsedMs) {
      if (combat.elapsedMs >= skills.shieldExpiresAtMs) {
        skills = { ...skills, shield: BIG_ZERO };
      }
      const activeWeaknessMultiplier = combat.elapsedMs < (skills.enemyDamageReductionExpiresAtMs ?? 0)
        ? (skills.enemyDamageMultiplier ?? 1)
        : 1;
      const combinedEnemyDamageMultiplier = modifiers.enemyDamageMultiplier * activeWeaknessMultiplier * (skills.bossPhaseDamageMultiplier ?? 1);
      if (!Number.isFinite(combinedEnemyDamageMultiplier) || combinedEnemyDamageMultiplier <= 0) {
        throw new RangeError("Combined enemy damage multiplier must be positive and finite");
      }
      const effectiveEnemyDamage = multiplyBigValues(combat.enemyDamage, bigValue(combinedEnemyDamageMultiplier));
      const tank = [...(skills.summons ?? [])]
        .filter(group => group.aggroPriority > 0 && BigInt(group.count) > 0n &&
          (group.expiresAtMs === undefined || group.expiresAtMs > combat.elapsedMs))
        .sort((left, right) => right.aggroPriority - left.aggroPriority || left.instanceId.localeCompare(right.instanceId))[0];

      skills = { ...skills, enemyAttackCount: incrementDecimalCounter(skills.enemyAttackCount) };
      if (tank) {
        const damageToSummon = clampToZero(subtractBigValues(effectiveEnemyDamage, tank.statsPerUnit.defense));
        const remainingCurrentHealth = clampToZero(subtractBigValues(tank.currentHealth, damageToSummon));
        const remainingCount = compareBigValues(remainingCurrentHealth, BIG_ZERO) === 0
          ? BigInt(tank.count) - 1n
          : BigInt(tank.count);
        const summons = remainingCount <= 0n
          ? (skills.summons ?? []).filter(group => group.instanceId !== tank.instanceId)
          : (skills.summons ?? []).map(group => group.instanceId !== tank.instanceId
            ? group
            : {
                ...group,
                count: remainingCount.toString(),
                currentHealth: compareBigValues(remainingCurrentHealth, BIG_ZERO) === 0
                  ? group.statsPerUnit.health
                  : remainingCurrentHealth,
                aggregateHealth: multiplyBigValues(group.statsPerUnit.health, bigValue(remainingCount.toString())),
                aggregateDamagePerAttack: multiplyBigValues(group.statsPerUnit.damage, bigValue(remainingCount.toString()))
              });
        skills = { ...skills, summons };
        skills = emit(skills, events, {
          type: "enemy-hit",
          damage: damageToSummon,
          atMs: combat.elapsedMs,
          targetId: "summon:" + tank.instanceId
        });
      } else {
        const absorbed = compareBigValues(skills.shield, effectiveEnemyDamage) >= 0
          ? effectiveEnemyDamage
          : skills.shield;
        const remainingShield = clampToZero(subtractBigValues(skills.shield, absorbed));
        const damageToPlayer = clampToZero(subtractBigValues(effectiveEnemyDamage, absorbed));
        const remainingHp = clampToZero(subtractBigValues(combat.playerHp, damageToPlayer));
        combat = { ...combat, playerHp: remainingHp };
        skills = { ...skills, shield: remainingShield };
        skills = emit(skills, events, {
          type: "enemy-hit",
          damage: damageToPlayer,
          atMs: combat.elapsedMs,
          targetId: "hero"
        });
        if (compareBigValues(damageToPlayer, BIG_ZERO) > 0 && skills.classResources) {
          const activeClassIds = [...new Set(definitions.map(skill => skill.classId as ClassId))];
          let classResources = skills.classResources;
          for (const classId of activeClassIds) {
            const gain = classResources[classId]?.gainOnDamage;
            if (gain && compareBigValues(gain, BIG_ZERO) > 0) {
              classResources = gainClassResource(classResources, classId, gain);
            }
          }
          if (classResources !== skills.classResources) {
            const primaryPool = classResources.arcanist ?? Object.values(classResources)[0];
            skills = { ...skills, classResources, resource: primaryPool?.current ?? skills.resource };
          }
        }
        if (compareBigValues(remainingHp, BIG_ZERO) === 0) {
          skills = { ...skills, playerDefeated: true };
          skills = emit(skills, events, {
            type: "player-defeated",
            damage: damageToPlayer,
            atMs: combat.elapsedMs
          });
          break;
        }
      }
      const interval = 1000 / (skills.enemyAttacksPerSecond * (skills.bossPhaseAttackSpeedMultiplier ?? 1));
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
    skills = regenerateResource(skills, delta, modifiers.resourceRegenerationMultiplier);
    const previousEnemyHp = combat.enemyHp;
    const previousAttackCount = combat.attackCount;
    const baseStep = advanceCombat(combat, delta);
    combat = { ...baseStep.state, attackCount: previousAttackCount, enemyHp: previousEnemyHp, defeated: false };
    if (baseStep.events.length > 0) {
      eventState = {
        ...eventState,
        targets: { ...eventState.targets, enemy: { hp: previousEnemyHp, maxHp: combat.enemyMaxHp } }
      };
      for (const event of baseStep.events) {
        const criticalHit = rollCritical(event.damage);
        eventState = enqueueRootHit(eventState, {
          sourceId: "hero", targetId: "enemy", damage: criticalHit.damage, critical: criticalHit.critical
        });
      }
      skills = { ...skills, eventState };
      processQueuedEvents();
    }
  }

  return { combat, skills, events };
}
