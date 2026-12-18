import { describe, expect, it } from "vitest";
import { bigValue, bigValueRatioToNumber } from "../combat/bigValue";
import { createCombatState } from "../combat/combat";
import { arcanistSkills } from "../../content/classes/arcanist";
import { createSkillCombatState, ensureSkillCombatResources, advanceCombatWithSkills } from "./skillCombat";
import { resolveSummonGroup, summonCatalog } from "../summons/summons";
import type { SkillLoadoutEntry } from "./automaticSkill";
import { bigValue as makeBigValue } from "../combat/bigValue";
import type { ProcDefinition } from "../combat/events";

const defaultLoadout: SkillLoadoutEntry[] = [
  { skillId: "astral-projectile", priority: 0, enabled: true },
  { skillId: "astral-barrier", priority: 1, enabled: true },
  { skillId: "unstable-nova", priority: 2, enabled: true }
];

describe("automatic skill combat integration", () => {
  it("routes base hits through the proc queue and applies extra hits", () => {
    const combat = { ...createCombatState(), playerDamage: bigValue(100), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000) };
    const procDefinitions = [{
      id: "echo",
      trigger: "on-hit" as const,
      effects: [{ kind: "extra-hit" as const, target: "same", damageMultiplier: bigValue(0.5) }]
    }];
    const result = advanceCombatWithSkills(combat, createSkillCombatState(), 800, [], [], undefined, procDefinitions);
    expect(result.combat.enemyHp).toEqual(bigValue(850));
    expect(result.events.filter(event => event.type === "player-hit")).toHaveLength(2);
    expect(result.skills.eventState?.queue).toHaveLength(0);
  });

  it("triggers on-critical procs using the deterministic critical stream", () => {
    const combat = { ...createCombatState(), playerDamage: bigValue(100), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000) };
    const skills = { ...createSkillCombatState(), criticalChance: 1, criticalMultiplier: bigValue(2) };
    const procDefinitions = [{
      id: "critical-echo",
      trigger: "on-critical" as const,
      effects: [{ kind: "extra-hit" as const, target: "same", damageMultiplier: bigValue(0.5) }]
    }];
    const result = advanceCombatWithSkills(combat, skills, 800, [], [], undefined, procDefinitions);
    expect(result.combat.enemyHp).toEqual(bigValue(700));
    expect(result.events.filter(event => event.type === "player-hit")).toHaveLength(2);
  });

  it("applies boss phase damage resistance to player and summon damage after the phase begins", () => {
    const combat = { ...createCombatState({ health: bigValue(1000), damage: bigValue(0) }), playerDamage: bigValue(100), nextAttackAtMs: 800 };
    const phases = [{ id: "armored", name: "Carapace renforcée", healthThresholdPercent: 90, enemyDamageMultiplier: 1, attackSpeedMultiplier: 1, damageTakenMultiplier: 0.5 }];
    const result = advanceCombatWithSkills(combat, createSkillCombatState(0.1), 2000, [], [], undefined, [], phases);
    expect(result.skills.bossPhaseId).toBe("armored");
    expect(result.skills.bossPhaseDamageTakenMultiplier).toBe(0.5);
    expect(result.combat.enemyHp).toEqual(bigValue(850));
  });

  it("applies temporary weakness to enemy attacks and expires it", () => {
    const weaknessSkill = {
      id: "temporal-bind",
      classId: "arcanist",
      cooldownMs: 10000,
      resourceCost: bigValue(10),
      condition: { kind: "always" as const },
      effect: { kind: "weakness" as const, enemyDamageMultiplier: 0.5, durationMs: 2000 }
    };
    const result = advanceCombatWithSkills(
      createCombatState(),
      createSkillCombatState(),
      3500,
      [{ skillId: "temporal-bind", priority: 0, enabled: true }],
      [weaknessSkill]
    );
    const enemyHits = result.events.filter(event => event.type === "enemy-hit");
    expect(enemyHits).toHaveLength(2);
    expect(enemyHits[0]?.damage).toEqual(bigValue("12.5"));
    expect(enemyHits[1]?.damage).toEqual(bigValue(25));
  });


  it("triggers on-skill-cast procs from automatic skills", () => {
    const skill = {
      id: "test-bolt",
      classId: "arcanist",
      cooldownMs: 10000,
      resourceCost: bigValue(10),
      condition: { kind: "always" as const },
      effect: { kind: "damage" as const, baseDamage: bigValue(100) }
    };
    const procDefinitions = [{
      id: "cast-echo",
      trigger: "on-skill-cast" as const,
      effects: [{ kind: "extra-hit" as const, target: "same", damageMultiplier: bigValue(0.5) }]
    }];
    const result = advanceCombatWithSkills(createCombatState({ health: bigValue(1000), damage: bigValue(25) }), createSkillCombatState(), 0, [{ skillId: "test-bolt", priority: 0, enabled: true }], [skill], undefined, procDefinitions);
    expect(result.combat.enemyHp).toEqual(bigValue(850));
    expect(result.events.some(event => event.type === "skill-cast")).toBe(true);
    expect(result.events.filter(event => event.type === "player-hit")).toHaveLength(2);
  });

  it("migrates a legacy single-resource save without losing its current amount", () => {
    const legacy = { ...createSkillCombatState(), resource: bigValue(37), classResources: undefined };
    const migrated = ensureSkillCombatResources(legacy, ["arcanist", "technomancer", "guardian"]);
    expect(migrated.classResources?.arcanist?.current).toEqual(bigValue(37));
    expect(migrated.classResources?.technomancer?.current).toEqual(bigValue(60));
    expect(migrated.classResources?.guardian?.current).toEqual(bigValue(0));
  });

  it("summons an aggregate group that attacks on its own cadence", () => {
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(0) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const skills = { ...createSkillCombatState(), criticalChance: 0 };
    const result = advanceCombatWithSkills(
      combat, skills, 1000,
      [{ skillId: skill.id, priority: 0, enabled: true }],
      [skill]
    );
    expect(result.skills.summons).toHaveLength(1);
    expect(result.skills.summons?.[0]?.count).toBe("1");
    expect(result.skills.summons?.[0]?.instanceId).toBe("astral-familiar:1");
    expect(result.combat.enemyHp).toEqual(bigValue(9982));
    expect(result.skills.skillCastCount).toBe("1");
  });

  it("schedules summon attacks at their own cadence across simulation slices", () => {
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(0) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const skills = { ...createSkillCombatState(0.1), criticalChance: 0 };
    const loadout = [{ skillId: skill.id, priority: 0, enabled: true }];
    const uninterrupted = advanceCombatWithSkills(combat, skills, 900, loadout, [skill]);
    const firstSlice = advanceCombatWithSkills(combat, skills, 500, loadout, [skill]);
    const resumed = advanceCombatWithSkills(firstSlice.combat, firstSlice.skills, 400, [], [skill]);
    expect(uninterrupted.combat.enemyHp).toEqual(bigValue(9982));
    expect(resumed.combat).toEqual(uninterrupted.combat);
    expect(resumed.skills).toEqual(uninterrupted.skills);
  });

  it("applies summon count and stat bonuses independently to combat output", () => {
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(0) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const result = advanceCombatWithSkills(
      combat, { ...createSkillCombatState(), criticalChance: 0 }, 1000,
      [{ skillId: skill.id, priority: 0, enabled: true }], [skill],
      undefined, [], [],
      { additionalCount: "1", countMultiplier: "2", healthMultiplier: bigValue(2), damageMultiplier: bigValue(2), defenseMultiplier: bigValue(1), attackSpeedMultiplier: 1 }
    );
    expect(result.skills.summons?.[0]?.count).toBe("4");
    expect(result.skills.summons?.[0]?.statsPerUnit.health).toEqual(bigValue(240));
    expect(result.combat.enemyHp).toEqual(bigValue(9856));
  });

  it("restores active summon groups identically after JSON save", () => {
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(0) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const first = advanceCombatWithSkills(combat, createSkillCombatState(), 100, [{ skillId: skill.id, priority: 0, enabled: true }], [skill]);
    const restoredSkills = JSON.parse(JSON.stringify(first.skills)) as typeof first.skills;
    const resumed = advanceCombatWithSkills(first.combat, restoredSkills, 1000, [], [skill]);
    const uninterrupted = advanceCombatWithSkills(combat, createSkillCombatState(), 1100, [{ skillId: skill.id, priority: 0, enabled: true }], [skill]);
    expect(resumed.skills).toEqual(uninterrupted.skills);
    expect(resumed.combat).toEqual(uninterrupted.combat);
  });

  it("routes enemy attacks to aggro summons and applies per-unit defense", () => {
    const skill = {
      id: "call-guardian", classId: "arcanist", cooldownMs: 26000, resourceCost: bigValue(50),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-guardian" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(25) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const result = advanceCombatWithSkills(
      combat, { ...createSkillCombatState(), criticalChance: 0 }, 1600,
      [{ skillId: skill.id, priority: 0, enabled: true }], [skill]
    );
    expect(result.combat.playerHp).toEqual(bigValue(120));
    expect(result.skills.summons?.[0]?.currentHealth).toEqual(bigValue(253));
    expect(result.events.find(event => event.type === "enemy-hit")?.targetId).toBe("summon:astral-guardian:1");
  });

  it("does not redirect enemy attacks to non-guardian summons", () => {
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(25) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const result = advanceCombatWithSkills(
      combat, { ...createSkillCombatState(), criticalChance: 0 }, 1600,
      [{ skillId: skill.id, priority: 0, enabled: true }], [skill]
    );
    expect(result.combat.playerHp).toEqual(bigValue(95));
    expect(result.skills.summons?.[0]?.count).toBe("1");
    expect(result.events.find(event => event.type === "enemy-hit")?.targetId).toBe("hero");
  });

  it("loses one unit from an aggregated guard group before exposing the hero", () => {
    const skill = {
      id: "call-guardian", classId: "arcanist", cooldownMs: 26000, resourceCost: bigValue(50),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-guardian" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(300) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const result = advanceCombatWithSkills(
      combat, { ...createSkillCombatState(), criticalChance: 0 }, 1600,
      [{ skillId: skill.id, priority: 0, enabled: true }], [skill], undefined, [], [],
      { additionalCount: "1", countMultiplier: "1", healthMultiplier: bigValue(1), damageMultiplier: bigValue(1), defenseMultiplier: bigValue(1), attackSpeedMultiplier: 1 }
    );
    expect(result.combat.playerHp).toEqual(bigValue(120));
    expect(result.skills.summons?.[0]?.count).toBe("1");
    expect(result.skills.summons?.[0]?.currentHealth).toEqual(bigValue(260));
    expect(result.skills.summons?.[0]?.aggregateHealth).toEqual(bigValue(260));
    expect(result.skills.summons?.[0]?.aggregateDamagePerAttack).toEqual(bigValue(12));

    const exposed = advanceCombatWithSkills(result.combat, result.skills, 3200, [], []);
    expect(exposed.skills.summons).toHaveLength(0);
    expect(exposed.skills.playerDefeated).toBe(true);
    expect(exposed.combat.playerHp).toEqual(bigValue(0));
  });

  it("migrates schema 9 summon groups with default health and aggro values", () => {
    const definition = summonCatalog.find(item => item.id === "astral-guardian")!;
    const legacy = resolveSummonGroup(definition);
    const legacyGroup = { ...legacy, currentHealth: undefined, aggroPriority: undefined } as unknown as typeof legacy;
    const state = { ...createSkillCombatState(), summons: [legacyGroup] };
    const restored = ensureSkillCombatResources(state, ["arcanist"]);
    expect(restored.summons?.[0]?.currentHealth).toEqual(bigValue(260));
    expect(restored.summons?.[0]?.aggroPriority).toBe(60);
  });

  it("generates Guardian rage when enemy attacks and enables its invocation skill", () => {
    const skill = {
      id: "oath-sentinel-call", classId: "guardian", cooldownMs: 18000, resourceCost: bigValue(30),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "oath-sentinel" }
    };
    const combat = { ...createCombatState({ health: bigValue(10000), damage: bigValue(10) }), playerDamage: bigValue(0), nextAttackAtMs: 10000 };
    const skills = { ...createSkillCombatState(1, ["guardian"]), nextEnemyAttackAtMs: 0, criticalChance: 0 };
    const result = advanceCombatWithSkills(
      combat, skills, 3000,
      [{ skillId: skill.id, priority: 0, enabled: true }],
      [skill]
    );
    expect(result.skills.summons?.some(group => group.definitionId === "oath-sentinel")).toBe(true);
    expect(result.skills.classResources?.guardian?.current.mantissa).toBeGreaterThan(0);
  });

  it("spends the resource pool owned by the casting class", () => {
    const skills = createSkillCombatState(0.625, ["arcanist", "technomancer"]);
    const techSkill = {
      id: "tech-shot", classId: "technomancer", cooldownMs: 1000, resourceCost: bigValue(10),
      condition: { kind: "always" as const }, effect: { kind: "damage" as const, baseDamage: bigValue(25) }
    };
    const result = advanceCombatWithSkills(
      { ...createCombatState(), playerDamage: bigValue(0), nextAttackAtMs: 10000 }, skills, 0,
      [{ skillId: "tech-shot", priority: 0, enabled: true }],
      [techSkill]
    );
    expect(result.skills.classResources?.technomancer?.current).toEqual(bigValue(50));
    expect(result.skills.classResources?.arcanist?.current).toEqual(bigValue(100));
    expect(result.skills.resource).toEqual(bigValue(100));
    expect(result.skills.skillCastCount).toBe("1");
  });

  it("regenerates every unlocked class pool independently", () => {
    const skills = createSkillCombatState(0.625, ["arcanist", "technomancer", "guardian"]);
    const result = advanceCombatWithSkills(createCombatState(), skills, 1000, [], []);
    expect(result.skills.classResources?.arcanist?.current).toEqual(bigValue(100));
    expect(result.skills.classResources?.technomancer?.current).toEqual(bigValue(63));
    expect(result.skills.classResources?.guardian?.current).toEqual(bigValue("0.5"));
  });

  it("applies Destruction's skill damage multiplier", () => {
    const loadout = [{ skillId: "astral-projectile", priority: 0, enabled: true }];
    const modifiers = { skillDamageMultiplier: 1.2, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1, cooldownMultiplier: 1 };
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 0, loadout, arcanistSkills, modifiers);
    expect(result.events[0]?.damage).toEqual(bigValue("69.6"));
    expect(result.combat.enemyHp).toEqual(bigValue("830.4"));
  });

  it("applies Invocation's resource regeneration multiplier", () => {
    const base = createSkillCombatState();
    const skills = { ...base, resource: bigValue(50), classResources: { ...base.classResources, arcanist: { ...base.classResources!.arcanist!, current: bigValue(50) } } };
    const modifiers = { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1.25, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 1, cooldownMultiplier: 1 };
    const result = advanceCombatWithSkills(createCombatState(), skills, 1000, [], [], modifiers);
    expect(result.skills.resource).toEqual(bigValue("56.25"));
  });

  it("applies Control's enemy damage and cooldown modifiers", () => {
    const loadout = [{ skillId: "astral-projectile", priority: 0, enabled: true }];
    const modifiers = { skillDamageMultiplier: 1, resourceRegenerationMultiplier: 1, shieldStrengthMultiplier: 1, enemyDamageMultiplier: 0.8, cooldownMultiplier: 0.9 };
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 1600, loadout, arcanistSkills, modifiers);
    expect(result.combat.playerHp).toEqual(bigValue(100));
    expect(result.skills.nextReadyAtBySkill["astral-projectile"]).toBe(2700);
  });


  it("casts the highest-priority ready skill at combat start", () => {
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 0, defaultLoadout, arcanistSkills);
    expect(result.skills.skillCastCount).toBe("1");
    expect(result.events[0]?.skillId).toBe("astral-projectile");
    expect(result.combat.enemyHp).toEqual(bigValue(842));
  });

  it("regenerates resource and uses skill cooldowns at deterministic combat events", () => {
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 4000, defaultLoadout, arcanistSkills);
    expect(BigInt(result.skills.skillCastCount)).toBeGreaterThanOrEqual(2n);
    expect(result.skills.resource.mantissa).toBeGreaterThan(0);
    expect(result.skills.nextReadyAtBySkill["astral-projectile"]).toBeGreaterThan(0);
  });

  it("uses a barrier to absorb enemy damage after the health threshold is crossed", () => {
    const combat = { ...createCombatState(), playerDamage: bigValue(0) };
    const loadout = [{ skillId: "astral-barrier", priority: 0, enabled: true }];
    const first = advanceCombatWithSkills(combat, createSkillCombatState(), 6400, loadout, arcanistSkills);
    expect(first.skills.skillCastCount).toBe("1");
    expect(bigValueRatioToNumber(first.combat.playerHp, first.combat.playerMaxHp)).toBeCloseTo(0.375);
    expect(first.skills.shield).toEqual(bigValue(40));
    const second = advanceCombatWithSkills(first.combat, first.skills, 1600, loadout, arcanistSkills);
    expect(second.combat.playerHp).toEqual(first.combat.playerHp);
    expect(second.skills.shield).toEqual(bigValue(15));
  });

  it("produces identical results for different frame-sized time slices", () => {
    let aCombat = createCombatState();
    let aSkills = createSkillCombatState();
    let aEvents = [] as ReturnType<typeof advanceCombatWithSkills>["events"];
    for (let i = 0; i < 100; i++) {
      const step = advanceCombatWithSkills(aCombat, aSkills, 100, defaultLoadout, arcanistSkills);
      aCombat = step.combat; aSkills = step.skills; aEvents = [...aEvents, ...step.events];
    }
    const b = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 10_000, defaultLoadout, arcanistSkills);
    expect(aCombat).toEqual(b.combat);
    expect(aSkills).toEqual(b.skills);
    expect(aEvents).toEqual(b.events);
  });

  it("resolves on-hit and on-skill-cast procs through the live combat engine", () => {
    const procs: ProcDefinition[] = [
      { id: "echo", trigger: "on-hit", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: makeBigValue(0.25) }] },
      { id: "cast-surge", trigger: "on-skill-cast", effects: [{ kind: "extra-hit", target: "same", damageMultiplier: makeBigValue(0.2) }] }
    ];
    const result = advanceCombatWithSkills(
      createCombatState(),
      createSkillCombatState(),
      0,
      [{ skillId: "astral-projectile", priority: 0, enabled: true }],
      arcanistSkills,
      undefined,
      procs
    );
    expect(result.skills.skillCastCount).toBe("1");
    // BigValue stores two significant digits: 813 is represented as 8.1e2.
    expect(result.combat.enemyHp).toEqual(bigValue(813));
    expect(result.skills.eventState?.queue).toHaveLength(0);
  });

  it("activates a boss phase at its health threshold and reschedules attacks without resetting cycle progress", () => {
    const phases = [
      { id: "awakening", name: "Awakening", healthThresholdPercent: 70, enemyDamageMultiplier: 1.5, attackSpeedMultiplier: 2 },
      { id: "final", name: "Final", healthThresholdPercent: 30, enemyDamageMultiplier: 2, attackSpeedMultiplier: 3 }
    ];
    const combat = { ...createCombatState(), enemyHp: bigValue(600), enemyMaxHp: bigValue(1000) };
    const result = advanceCombatWithSkills(combat, createSkillCombatState(), 1, [], [], undefined, [], phases);
    expect(result.skills.bossPhaseId).toBe("awakening");
    expect(result.skills.bossPhaseDamageMultiplier).toBe(1.5);
    expect(result.skills.bossPhaseAttackSpeedMultiplier).toBe(2);
    expect(result.skills.nextEnemyAttackAtMs).toBe(800);
  });

  it("moves forward to the lower-health boss phase and never regresses", () => {
    const phases = [
      { id: "awakening", name: "Awakening", healthThresholdPercent: 70, enemyDamageMultiplier: 1.5, attackSpeedMultiplier: 2 },
      { id: "final", name: "Final", healthThresholdPercent: 30, enemyDamageMultiplier: 2, attackSpeedMultiplier: 3 }
    ];
    const initial = { ...createSkillCombatState(), bossPhaseId: "awakening", bossPhaseDamageMultiplier: 1.5, bossPhaseAttackSpeedMultiplier: 2 };
    const combat = { ...createCombatState(), enemyHp: bigValue(250), enemyMaxHp: bigValue(1000) };
    const final = advanceCombatWithSkills(combat, initial, 1, [], [], undefined, [], phases);
    expect(final.skills.bossPhaseId).toBe("final");
    const healed = { ...combat, enemyHp: bigValue(800) };
    const noRegression = advanceCombatWithSkills(healed, final.skills, 1, [], [], undefined, [], phases);
    expect(noRegression.skills.bossPhaseId).toBe("final");
  });


  it("schedules an arbitrarily large multi-hit count without converting it to Number", () => {
    const hitCount = "1000000000000000000000000000000";
    const skill = {
      id: "unbounded-barrage", classId: "arcanist", cooldownMs: 10000, resourceCost: bigValue(0),
      condition: { kind: "always" as const },
      effect: { kind: "multi-hit" as const, baseDamage: bigValue(1), hitCount, intervalMs: 1, damageCoefficient: bigValue(1) }
    };
    const combat = { ...createCombatState(), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000), nextAttackAtMs: 10000, playerDamage: bigValue(0) };
    const skills = { ...createSkillCombatState(0.1), criticalChance: 0 };
    const result = advanceCombatWithSkills(combat, skills, 5, [{ skillId: skill.id, priority: 0, enabled: true }], [skill]);
    expect(result.combat.enemyHp).toEqual(bigValue(994));
    expect(result.skills.scheduledHits?.[0]?.remainingHits).toBe((BigInt(hitCount) - 6n).toString());
  });

  it("resumes scheduled multi-hit sequences identically after JSON save and restore", () => {
    const skill = {
      id: "saved-barrage", classId: "arcanist", cooldownMs: 10000, resourceCost: bigValue(0),
      condition: { kind: "always" as const },
      effect: { kind: "multi-hit" as const, baseDamage: bigValue(1), hitCount: "100", intervalMs: 1, damageCoefficient: bigValue(1) }
    };
    const combat = { ...createCombatState(), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000), nextAttackAtMs: 10000, playerDamage: bigValue(0) };
    const skills = { ...createSkillCombatState(0.1), criticalChance: 0 };
    const loadout = [{ skillId: skill.id, priority: 0, enabled: true }];
    const first = advanceCombatWithSkills(combat, skills, 2, loadout, [skill]);
    const restoredCombat = JSON.parse(JSON.stringify(first.combat)) as typeof first.combat;
    const restoredSkills = JSON.parse(JSON.stringify(first.skills)) as typeof first.skills;
    const resumed = advanceCombatWithSkills(restoredCombat, restoredSkills, 2, loadout, [skill]);
    const uninterrupted = advanceCombatWithSkills(combat, skills, 4, loadout, [skill]);
    expect(resumed.combat).toEqual(uninterrupted.combat);
    expect(resumed.skills).toEqual(uninterrupted.skills);
  });

  it("rejects zero hit counts and zero intervals", () => {
    const base = { id: "invalid-barrage", classId: "arcanist", cooldownMs: 1000, resourceCost: bigValue(0), condition: { kind: "always" as const } };
    const combat = { ...createCombatState(), nextAttackAtMs: 10000 };
    const skills = { ...createSkillCombatState(), criticalChance: 0 };
    const loadout = [{ skillId: base.id, priority: 0, enabled: true }];
    const zeroCount = { ...base, effect: { kind: "multi-hit" as const, baseDamage: bigValue(1), hitCount: "0", intervalMs: 1, damageCoefficient: bigValue(1) } };
    const zeroInterval = { ...base, effect: { kind: "multi-hit" as const, baseDamage: bigValue(1), hitCount: "2", intervalMs: 0, damageCoefficient: bigValue(1) } };
    expect(() => advanceCombatWithSkills(combat, skills, 1, loadout, [zeroCount])).toThrow("positive decimal integer");
    expect(() => advanceCombatWithSkills(combat, skills, 1, loadout, [zeroInterval])).toThrow("interval must be positive");
  });

});