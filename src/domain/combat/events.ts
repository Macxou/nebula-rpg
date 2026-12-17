import {
  BIG_ZERO, bigValue, compareBigValues, multiplyBigValues, subtractBigValues, type BigValue
} from "./bigValue";

export type ProcTrigger = "on-hit" | "on-critical" | "on-kill" | "on-skill-cast";
export interface HitEvent {
  kind: "hit"; id: number; rootId: number; parentEventId?: number;
  sourceId: string; targetId: string; damage: BigValue; critical: boolean;
}
export interface SkillCastEvent {
  kind: "skill-cast"; id: number; rootId: number; parentEventId?: number;
  sourceId: string; skillId: string; targetId: string;
}
export interface KillEvent {
  kind: "kill"; id: number; rootId: number; parentEventId?: number;
  sourceId: string; targetId: string; damage: BigValue;
}
export type CombatEvent = HitEvent | SkillCastEvent | KillEvent;
export interface CombatTargetState { hp: BigValue; maxHp: BigValue; }
export interface ExtraHitEffect {
  kind: "extra-hit";
  target: "same" | string;
  damageMultiplier: BigValue;
}
export interface ProcDefinition { id: string; trigger: ProcTrigger; effects: ExtraHitEffect[]; }
export interface CombatEventState {
  nextEventId: number;
  queue: CombatEvent[];
  targets: Record<string, CombatTargetState>;
  consumedProcIdsByRoot: Record<string, string[]>;
  killedTargetIdsByRoot: Record<string, string[]>;
}

export function createCombatEventState(targets: Record<string, CombatTargetState> = {}): CombatEventState {
  return {
    nextEventId: 1, queue: [], targets: { ...targets },
    consumedProcIdsByRoot: {}, killedTargetIdsByRoot: {}
  };
}

function pushEvent(state: CombatEventState, input: Omit<HitEvent, "id"> | Omit<SkillCastEvent, "id"> | Omit<KillEvent, "id">): CombatEventState {
  const event = { ...input, id: state.nextEventId } as CombatEvent;
  return { ...state, nextEventId: state.nextEventId + 1, queue: [...state.queue, event] };
}

export function enqueueRootHit(
  state: CombatEventState,
  input: Omit<HitEvent, "id" | "rootId" | "kind">
): CombatEventState {
  const rootId = state.nextEventId;
  return pushEvent(state, { kind: "hit", ...input, rootId });
}

export function enqueueRootSkillCast(
  state: CombatEventState,
  input: Omit<SkillCastEvent, "id" | "rootId" | "kind">
): CombatEventState {
  const rootId = state.nextEventId;
  return pushEvent(state, { kind: "skill-cast", ...input, rootId });
}

function matchesTrigger(event: CombatEvent, trigger: ProcTrigger): boolean {
  switch (trigger) {
    case "on-hit": return event.kind === "hit";
    case "on-critical": return event.kind === "hit" && event.critical;
    case "on-kill": return event.kind === "kill";
    case "on-skill-cast": return event.kind === "skill-cast";
  }
}

/**
 * Processes one event from a serializable FIFO queue.
 * A proc ID is consumed at most once per root event, preventing cyclic self-triggering
 * without imposing a global gameplay cap on hit count, proc count or chain depth.
 */
export function processNextCombatEvent(
  state: CombatEventState,
  procDefinitions: ProcDefinition[]
): { state: CombatEventState; processedEvent?: CombatEvent } {
  const current = state.queue[0];
  if (!current) return { state };

  let next: CombatEventState = {
    ...state,
    queue: state.queue.slice(1),
    targets: { ...state.targets },
    consumedProcIdsByRoot: { ...state.consumedProcIdsByRoot },
    killedTargetIdsByRoot: { ...state.killedTargetIdsByRoot }
  };
  let eligibleForProcs = true;

  if (current.kind === "hit") {
    const target = next.targets[current.targetId];
    if (!target) throw new Error("Unknown combat target: " + current.targetId);
    if (compareBigValues(target.hp, BIG_ZERO) <= 0) {
      eligibleForProcs = false;
    } else {
      const remaining = subtractBigValues(target.hp, current.damage);
      const defeated = compareBigValues(remaining, BIG_ZERO) <= 0;
      next.targets[current.targetId] = { ...target, hp: defeated ? bigValue(0) : remaining };
      if (defeated) {
        const rootKey = String(current.rootId);
        const killed = next.killedTargetIdsByRoot[rootKey] ?? [];
        if (!killed.includes(current.targetId)) {
          next.killedTargetIdsByRoot[rootKey] = [...killed, current.targetId];
          // Kill is enqueued before child hits: FIFO order is stable and explicit.
          next = pushEvent(next, {
            kind: "kill", rootId: current.rootId, parentEventId: current.id,
            sourceId: current.sourceId, targetId: current.targetId, damage: current.damage
          });
        }
      }
    }
  }

  if (eligibleForProcs) {
    for (const proc of procDefinitions) {
      if (!matchesTrigger(current, proc.trigger)) continue;
      const rootKey = String(current.rootId);
      const consumed = next.consumedProcIdsByRoot[rootKey] ?? [];
      if (consumed.includes(proc.id)) continue;

      next.consumedProcIdsByRoot[rootKey] = [...consumed, proc.id];
      for (const effect of proc.effects) {
        const targetId = effect.target === "same" ? current.targetId : effect.target;
        const sourceDamage = current.kind === "skill-cast" ? bigValue(1) : current.damage;
        next = pushEvent(next, {
          kind: "hit", rootId: current.rootId, parentEventId: current.id,
          sourceId: current.sourceId, targetId,
          damage: multiplyBigValues(sourceDamage, effect.damageMultiplier),
          critical: false
        });
      }
    }
  }

  const rootKey = String(current.rootId);
  if (!next.queue.some(event => event.rootId === current.rootId)) {
    delete next.consumedProcIdsByRoot[rootKey];
    delete next.killedTargetIdsByRoot[rootKey];
  }

  return { state: next, processedEvent: current };
}
