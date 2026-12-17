import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { chooseAutomaticSkill, type SkillDefinition, type SkillLoadoutEntry } from "./automaticSkill";

const skills: SkillDefinition[] = [
  { id: "bolt", classId: "arcanist", cooldownMs: 3000, resourceCost: bigValue(15), condition: { kind: "always" }, effect: { kind: "damage", baseDamage: bigValue(60) } },
  { id: "barrier", classId: "arcanist", cooldownMs: 12000, resourceCost: bigValue(25), condition: { kind: "player-hp-below", percent: 40 }, effect: { kind: "shield", amount: bigValue(50), durationMs: 5000 } },
  { id: "nova", classId: "arcanist", cooldownMs: 8000, resourceCost: bigValue(35), condition: { kind: "target-hp-below", percent: 50 }, effect: { kind: "damage", baseDamage: bigValue(120) } }
];
const context = {
  playerHp: bigValue(30), playerMaxHp: bigValue(100),
  targetHp: bigValue(40), targetMaxHp: bigValue(100)
};
const loadout: SkillLoadoutEntry[] = [
  { skillId: "nova", priority: 1, enabled: true },
  { skillId: "barrier", priority: 2, enabled: true },
  { skillId: "bolt", priority: 3, enabled: true }
];

describe("automatic skill selection", () => {
  it("chooses one eligible skill by priority", () => {
    const decision = chooseAutomaticSkill(
      { nowMs: 0, resource: bigValue(100), nextReadyAtBySkill: {} },
      context, loadout, skills
    );
    expect(decision?.skill.id).toBe("nova");
    expect(decision?.state.resource).toEqual(bigValue(65));
  });

  it("skips a cooling-down skill and selects the next eligible skill", () => {
    const decision = chooseAutomaticSkill(
      { nowMs: 1000, resource: bigValue(100), nextReadyAtBySkill: { nova: 8000 } },
      context, loadout, skills
    );
    expect(decision?.skill.id).toBe("barrier");
  });

  it("spends from the skill owner's class pool instead of the legacy shared resource", () => {
    const decision = chooseAutomaticSkill(
      { nowMs: 0, resource: bigValue(100), resourceByClass: { arcanist: bigValue(100), technomancer: bigValue(20) }, nextReadyAtBySkill: {} },
      context,
      [{ skillId: "tech-shot", priority: 0, enabled: true }],
      [{ id: "tech-shot", classId: "technomancer", cooldownMs: 1000, resourceCost: bigValue(5), condition: { kind: "always" }, effect: { kind: "damage", baseDamage: bigValue(10) } }]
    );
    expect(decision?.state.resource).toEqual(bigValue(100));
    expect(decision?.state.resourceByClass?.technomancer).toEqual(bigValue(15));
  });

  it("does not cast when resource is insufficient", () => {
    const decision = chooseAutomaticSkill(
      { nowMs: 0, resource: bigValue(10), nextReadyAtBySkill: {} },
      context, loadout, skills
    );
    expect(decision).toBeUndefined();
  });

  it("does not select disabled slots", () => {
    const decision = chooseAutomaticSkill(
      { nowMs: 0, resource: bigValue(100), nextReadyAtBySkill: {} },
      context, loadout.map(slot => ({ ...slot, enabled: false })), skills
    );
    expect(decision).toBeUndefined();
  });
});