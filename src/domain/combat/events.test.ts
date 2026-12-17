import { describe, expect, it } from "vitest";
import { bigValue } from "./bigValue";
import { createCombatEventState, enqueueRootHit, processNextCombatEvent, isCombatEventState, type ProcDefinition } from "./events";

describe("combat event queue", () => {
  it("runs hit procs in FIFO order and consumes each proc once per root", () => {
    const procs: ProcDefinition[] = [
      { id: "echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.5) }] },
      { id: "surge", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.25) }] }
    ];
    let state = createCombatEventState({ enemy: { hp: bigValue(1000), maxHp: bigValue(1000) } });
    state = enqueueRootHit(state, { sourceId: "hero", targetId: "enemy", damage: bigValue(100), critical: false });
    const first = processNextCombatEvent(state, procs);
    expect(first.processedEvent?.kind).toBe("hit");
    expect(first.state.queue).toHaveLength(2);
    expect(first.state.consumedProcIdsByRoot["1"]).toEqual(["echo", "surge"]);
    const second = processNextCombatEvent(first.state, procs);
    expect(second.state.queue).toHaveLength(1);
    expect(second.state.targets.enemy?.hp.mantissa).toBeCloseTo(8.5);
    expect(second.state.targets.enemy?.hp.exponent).toBe(2);
    const third = processNextCombatEvent(second.state, procs);
    expect(third.state.queue).toHaveLength(0);
    expect(third.state.targets.enemy?.hp.mantissa).toBeCloseTo(8.25);
  });

  it("emits a kill event and can trigger a proc on another target", () => {
    const procs: ProcDefinition[] = [
      { id: "finish", trigger: "on-kill", effects: [{ kind: "extra-hit", target: "other", damageMultiplier: bigValue(2) }] }
    ];
    let state = createCombatEventState({
      enemy: { hp: bigValue(10), maxHp: bigValue(10) },
      other: { hp: bigValue(100), maxHp: bigValue(100) }
    });
    state = enqueueRootHit(state, { sourceId: "hero", targetId: "enemy", damage: bigValue(12), critical: true });
    state = processNextCombatEvent(state, procs).state;
    expect(state.queue[0]?.kind).toBe("kill");
    state = processNextCombatEvent(state, procs).state;
    state = processNextCombatEvent(state, procs).state;
    expect(state.targets.other?.hp.mantissa).toBeCloseTo(7.6);
    expect(state.targets.other?.hp.exponent).toBe(1);
  });

  it("allows on-hit and on-critical to trigger from the same critical hit", () => {
    const procs: ProcDefinition[] = [
      { id: "hit", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "other", damageMultiplier: bigValue(1) }] },
      { id: "crit", trigger: "on-critical", effects: [{ kind: "extra-hit", target: "other", damageMultiplier: bigValue(2) }] }
    ];
    let state = createCombatEventState({ enemy: { hp: bigValue(100), maxHp: bigValue(100) }, other: { hp: bigValue(100), maxHp: bigValue(100) } });
    state = enqueueRootHit(state, { sourceId: "hero", targetId: "enemy", damage: bigValue(1), critical: true });
    state = processNextCombatEvent(state, procs).state;
    expect(state.consumedProcIdsByRoot["1"]).toEqual(["hit", "crit"]);
    expect(state.queue).toHaveLength(2);
  });

  it("keeps event identifiers exact beyond the JavaScript safe integer range", () => {
    const initial = {
      ...createCombatEventState({ enemy: { hp: bigValue(100), maxHp: bigValue(100) } }),
      nextEventId: "9007199254740993"
    };
    const state = enqueueRootHit(initial, { sourceId: "hero", targetId: "enemy", damage: bigValue(1), critical: false });
    expect(state.queue[0]?.id).toBe("9007199254740993");
    expect(state.nextEventId).toBe("9007199254740994");
  });

  it("round-trips pending events through JSON", () => {
    let state = createCombatEventState({ enemy: { hp: bigValue(100), maxHp: bigValue(100) } });
    state = enqueueRootHit(state, { sourceId: "hero", targetId: "enemy", damage: bigValue(10), critical: false });
    const restored = JSON.parse(JSON.stringify(state)) as typeof state;
    expect(processNextCombatEvent(restored, []).state.targets.enemy?.hp.mantissa).toBe(9);
  });

  it("validates the serializable queue and rejects malformed pending events", () => {
    let state = createCombatEventState({ enemy: { hp: bigValue(100), maxHp: bigValue(100) } });
    state = enqueueRootHit(state, { sourceId: "hero", targetId: "enemy", damage: bigValue(10), critical: false });
    expect(isCombatEventState(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(isCombatEventState({ ...state, nextEventId: "not-a-number" })).toBe(false);
    expect(isCombatEventState({ ...state, queue: [{ kind: "hit", id: "1" }] })).toBe(false);
  });

});