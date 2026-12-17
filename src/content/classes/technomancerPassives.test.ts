import { describe, expect, it } from "vitest";
import { bigValue } from "../../domain/combat/bigValue";
import { createCharacterState, grantSharedExperience, setBuildClasses, unlockClass } from "../../domain/character/character";
import { getBuildPassiveModifiers, getBuildSummonModifiers, setBuildPassives } from "../../domain/character/passives";
import { classPassiveCatalog } from "./classPassives";

describe("Technomancer passive progression", () => {
  it("applies summon quantity, stats and combat bonuses to a Technomancer build", () => {
    let character = grantSharedExperience(createCharacterState(), bigValue(10000));
    character = unlockClass(character, "technomancer");
    character = {
      ...character,
      classProgress: {
        ...character.classProgress,
        technomancer: { unlockedSpecializationIds: ["drones"], activeSpecializationId: "drones" }
      }
    };
    character = setBuildClasses(character, character.activeBuildId, ["technomancer"], 1);
    character = setBuildPassives(character, character.activeBuildId, ["drone-overclock", "modular-hulls", "swarm-control"], classPassiveCatalog);

    const summonModifiers = getBuildSummonModifiers(character, character.activeBuildId, classPassiveCatalog);
    const combatModifiers = getBuildPassiveModifiers(character, character.activeBuildId, classPassiveCatalog);

    expect(summonModifiers.additionalCount).toBe("1");
    expect(summonModifiers.countMultiplier).toBe("2");
    expect(summonModifiers.healthMultiplier).toEqual(bigValue(1.15));
    expect(summonModifiers.attackSpeedMultiplier).toBe(1.05);
    expect(combatModifiers.skillDamageMultiplier).toBeCloseTo(1.05);
  });

  it("does not apply Technomancer passives to an Arcanist-only build", () => {
    let character = createCharacterState();
    character = unlockClass(character, "technomancer");
    character = {
      ...character,
      builds: {
        ...character.builds,
        [character.activeBuildId]: { ...character.builds[character.activeBuildId]!, passiveIds: ["drone-overclock"] }
      }
    };
    const summonModifiers = getBuildSummonModifiers(character, character.activeBuildId, classPassiveCatalog);
    expect(summonModifiers.countMultiplier).toBe("1");
    expect(summonModifiers.additionalCount).toBe("0");
  });
});
