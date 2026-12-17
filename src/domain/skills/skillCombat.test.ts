import { describe, expect, it } from "vitest";
import { bigValue, bigValueRatioToNumber } from "../combat/bigValue";
import { createCombatState } from "../combat/combat";
import { arcanistSkills } from "../../content/classes/arcanist";
import { createSkillCombatState, advanceCombatWithSkills } from "./skillCombat";
import type { SkillLoadoutEntry } from "./automaticSkill";

const defaultLoadout: SkillLoadoutEntry[] = [
  { skillId: "astral-projectile", priority: 0, enabled: true },
  { skillId: "astral-barrier", priority: 1, enabled: true },
  { skillId: "unstable-nova", priority: 2, enabled: true }
];

describe("automatic skill combat integration", () => {
  it("casts the highest-priority ready skill at combat start", () => {
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 0, defaultLoadout, arcanistSkills);
    expect(result.skills.skillCastCount).toBe(1);
    expect(result.events[0]?.skillId).toBe("astral-projectile");
    expect(result.combat.enemyHp).toEqual(bigValue(840));
  });

  it("regenerates resource and uses skill cooldowns at deterministic combat events", () => {
    const result = advanceCombatWithSkills(createCombatState(), createSkillCombatState(), 4000, defaultLoadout, arcanistSkills);
    expect(result.skills.skillCastCount).toBeGreaterThanOrEqual(2);
    expect(result.skills.resource.mantissa).toBeGreaterThan(0);
    expect(result.skills.nextReadyAtBySkill["astral-projectile"]).toBeGreaterThan(0);
  });

  it("uses a barrier to absorb enemy damage after the health threshold is crossed", () => {
    const combat = { ...createCombatState(), playerDamage: bigValue(0) };
    const loadout = [{ skillId: "astral-barrier", priority: 0, enabled: true }];
    const first = advanceCombatWithSkills(combat, createSkillCombatState(), 6400, loadout, arcanistSkills);
    expect(first.skills.skillCastCount).toBe(1);
    expect(bigValueRatioToNumber(first.combat.playerHp, first.combat.playerMaxHp)).toBeCloseTo(1 / 6);
    expect(first.skills.shield).toEqual(bigValue(50));
    const second = advanceCombatWithSkills(first.combat, first.skills, 1600, loadout, arcanistSkills);
    expect(second.combat.playerHp).toEqual(first.combat.playerHp);
    expect(second.skills.shield).toEqual(bigValue(25));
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
});
