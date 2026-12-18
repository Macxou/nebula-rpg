import { describe, expect, it } from "vitest";
import { createCombatState } from "../../domain/combat/combat";
import { bigValue } from "../../domain/combat/bigValue";
import { advanceCombatWithSkills, createSkillCombatState } from "../../domain/skills/skillCombat";
import { classCatalog } from "./catalog";
import { technomancerSkills } from "./technomancer";

describe("Technomancer combat kit", () => {
  it("is available as a playable class from its shared unlock milestone", () => {
    expect(classCatalog.find(item => item.id === "technomancer")?.playable).toBe(true);
    expect(classCatalog.find(item => item.id === "technomancer")?.unlockLevel).toBe(8);
  });

  it("casts a drone summon from technological charge and applies its autonomous attack", () => {
    const skill = technomancerSkills.find(item => item.id === "scout-drone-call")!;
    const combat = {
      ...createCombatState({ health: bigValue(10000), damage: bigValue(0) }),
      playerDamage: bigValue(0),
      nextAttackAtMs: 10000
    };
    const skills = createSkillCombatState(0.625, ["technomancer"]);
    const result = advanceCombatWithSkills(
      combat,
      skills,
      1000,
      [{ skillId: skill.id, priority: 0, enabled: true }],
      [skill]
    );

    expect(result.skills.classResources?.technomancer?.current).toEqual(bigValue(33));
    expect(result.skills.summons?.[0]?.count).toBe("2");
    expect(result.combat.enemyHp).toEqual(bigValue(9984));
  });

  it("uses a class resource cost for every specialization skill", () => {
    for (const skill of technomancerSkills) {
      expect(skill.classId).toBe("technomancer");
      expect(skill.cooldownMs).toBeGreaterThan(0);
      expect(skill.resourceCost.mantissa).toBeGreaterThan(0);
    }
  });
});
