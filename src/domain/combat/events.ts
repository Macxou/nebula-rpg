import {
  BIG_ZERO, bigValue, compareBigValues, multiplyBigValues, subtractBigValues, type BigValue
} from "./bigValue";

export type ProcTrigger = "on-hit" | "on-critical" | "on-kill" | "on-skill-cast";
export interface HitEvent {
  kind: "hit"; id: string; rootId: string; parentEventId?: string;
  sourceId: string; targetId: string; damage: BigValue; critical: boolean;
}
export interface SkillCastEvent {
  kind: "skill-cast"; id: string; rootId: string; parentEventId?: string;
  sourceId: string; skillId: string; targetId: string; damage: BigValue;
}
export interface KillEvent {
  kind: "kill"; id: string; rootId: string; parentEventId?: string;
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
  /** Decimal string counter: event IDs remain exact beyond Number.MAX_SAFE_INTEGER. */
  nextEventId: string;
  queue: CombatEvent[];
  targets: Record<string, CombatTargetState>;
  consumedProcIdsByRoot: Record<string, string[]>;
  killedTargetIdsByRoot: Record<string, string[]>;
}

export function createCombatEventState(targets: Record<string, CombatTargetState> = {}): CombatEventState {
  return {
    nextEventId: "1", queue: [], targets: { ...targets },
    consumedProcIdsByRoot: {}, killedTargetIdsByRoot: {}
  };
}

function incrementDecimal(value: string): string {
  if (!/^\d+$/.test(value)) throw new Error("Combat event ID must be a non-negative decimal string");
  return (BigInt(value) + 1n).toString();
}

function pushEvent(
  state: CombatEventState,
  input: Omit<HitEvent, "id"> | Omit<SkillCastEvent, "id"> | Omit<KillEvent, "id">
): CombatEventState {
  const id = state.nextEventId;
  const event = { ...input, id } as CombatEvent;
  return { ...state, nextEventId: incrementDecimal(id), queue: [...state.queue, event] };
}

export function enqueueRootHit(
  state: CombatEventState,
  input: Omit<HitEvent, "id" | "rootId" | "kind">
): CombatEventState {
  return pushEvent(state, { kind: "hit", ...input, rootId: state.nextEventId });
}

export function enqueueRootSkillCast(
  state: CombatEventState,
  input: Omit<SkillCastEvent, "id" | "rootId" | "kind">
): CombatEventState {
  return pushEvent(state, { kind: "skill-cast", ...input, rootId: state.nextEventId });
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
  procDefinitions: readonly ProcDefinition[]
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
    if (compareBigValues(target.hp, BIG_ZERO) <= 0 || compareBigValues(current.damage, BIG_ZERO) <= 0) {
      eligibleForProcs = false;
    } else {
      const remaining = subtractBigValues(target.hp, current.damage);
      const defeated = compareBigValues(remaining, BIG_ZERO) <= 0;
      next.targets[current.targetId] = { ...target, hp: defeated ? bigValue(0) : remaining };
      if (defeated) {
        const rootKey = current.rootId;
        const killed = next.killedTargetIdsByRoot[rootKey] ?? [];
        if (!killed.includes(current.targetId)) {
          next.killedTargetIdsByRoot[rootKey] = [...killed, current.targetId];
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
      const rootKey = current.rootId;
      const consumed = next.consumedProcIdsByRoot[rootKey] ?? [];
      if (consumed.includes(proc.id)) continue;

      next.consumedProcIdsByRoot[rootKey] = [...consumed, proc.id];
      for (const effect of proc.effects) {
        const targetId = effect.target === "same" ? current.targetId : effect.target;
        const sourceDamage = current.damage;
        next = pushEvent(next, {
          kind: "hit", rootId: current.rootId, parentEventId: current.id,
          sourceId: current.sourceId, targetId,
          damage: multiplyBigValues(sourceDamage, effect.damageMultiplier),
          critical: false
        });
      }
    }
  }

  const rootKey = current.rootId;
  if (!next.queue.some(event => event.rootId === current.rootId)) {
    delete next.consumedProcIdsByRoot[rootKey];
    delete next.killedTargetIdsByRoot[rootKey];
  }

  return { state: next, processedEvent: current };
}

/** Drains the finite per-root proc graph. Queue state is JSON-serializable between calls. */
export function processCombatEventQueue(
  initialState: CombatEventState,
  procDefinitions: readonly ProcDefinition[]
): { state: CombatEventState; processedEvents: CombatEvent[] } {
  const ids = new Set<string>();
  for (const proc of procDefinitions) {
    if (!proc.id.trim() || ids.has(proc.id)) throw new Error("Proc IDs must be non-empty and unique");
    ids.add(proc.id);
    for (const effect of proc.effects) {
      if (!effect.target.trim() || compareBigValues(effect.damageMultiplier, BIG_ZERO) < 0) {
        throw new RangeError("Proc extra-hit target and multiplier are invalid");
      }
    }
  }
  let state = initialState;
  const processedEvents: CombatEvent[] = [];
  while (state.queue.length > 0) {
    const result = processNextCombatEvent(state, procDefinitions);
    state = result.state;
    if (result.processedEvent) processedEvents.push(result.processedEvent);
  }
  return { state, processedEvents };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isBigValue(value: unknown): value is BigValue {
  return isRecord(value) && typeof value.mantissa === "number" &&
    Number.isFinite(value.mantissa) && Number.isSafeInteger(value.exponent);
}
export function isCombatEventState(value: unknown): value is CombatEventState {
  if (!isRecord(value) || typeof value.nextEventId !== "string" || !/^\d+$/.test(value.nextEventId) ||
      !Array.isArray(value.queue) || !isRecord(value.targets) ||
      !isRecord(value.consumedProcIdsByRoot) || !isRecord(value.killedTargetIdsByRoot)) return false;
  const targetsValid = Object.values(value.targets).every(target =>
    isRecord(target) && isBigValue(target.hp) && isBigValue(target.maxHp));
  const consumedValid = Object.values(value.consumedProcIdsByRoot).every(ids =>
    Array.isArray(ids) && ids.every(id => typeof id === "string"));
  const killedValid = Object.values(value.killedTargetIdsByRoot).every(ids =>
    Array.isArray(ids) && ids.every(id => typeof id === "string"));
  const eventsValid = value.queue.every(event => {
    if (!isRecord(event) || typeof event.id !== "string" || typeof event.rootId !== "string" ||
        typeof event.sourceId !== "string" || typeof event.targetId !== "string") return false;
    if (event.kind === "hit") return isBigValue(event.damage) && typeof event.critical === "boolean";
    if (event.kind === "kill") return isBigValue(event.damage);
    if (event.kind === "skill-cast") return typeof event.skillId === "string" && isBigValue(event.damage);
    return false;
  });
  return targetsValid && consumedValid && killedValid && eventsValid;
}
