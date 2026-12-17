import { describe, expect, it } from "vitest";
import { bigValue } from "../../domain/combat/bigValue";
import { createCharacterState, grantSharedExperience, setBuildClasses, unlockClass } from "../../domain/character/character";
import { getBuildPassiveModifiers, getBuildSummonModifiers, setBuildPassives } from "../../domain/character/passives";
import { classPassiveCatalog } from "./classPassives";

describe("Guardian passive progression", () => {
  it("multiplies summon quantity and defensive stats for a Guardian build", () => {
    let character = grantSharedExperience(createCharacterState(), bigValue(10000));
    character = unlockClass(character, "guardian");
    character = {
      ...character,
      classProgress: {
        ...character.classProgress,
        guardian: { unlockedSpecializationIds: ["defense"], activeSpecializationId: "defense" }
      }
    };
    character = setBuildClasses(character, character.activeBuildId, ["guardian"], 1);
    character = setBuildPassives(character, character.activeBuildId, ["oathbound-legion", "war-march", "iron-vigil"], classPassiveCatalog);

    const summonModifiers = getBuildSummonModifiers(character, character.activeBuildId, classPassiveCatalog);
    const combatModifiers = getBuildPassiveModifiers(character, character.activeBuildId, classPassiveCatalog);
    expect(summonModifiers.additionalCount).toBe("1");
    expect(summonModifiers.countMultiplier).toBe("2");
    expect(summonModifiers.healthMultiplier).toEqual(bigValue(1.375));
    expect(summonModifiers.defenseMultiplier).toEqual(bigValue(1.375));
    expect(combatModifiers.shieldStrengthMultiplier).toBeCloseTo(1.1);
  });
});
