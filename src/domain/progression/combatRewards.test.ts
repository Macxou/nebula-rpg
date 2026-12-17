import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createCharacterState } from "../character/character";
import { grantCombatExperienceRewards } from "./combatRewards";

describe("combat experience rewards", () => {
  it("grants shared experience only for defeated enemies", () => {
    const character = createCharacterState();
    const rewarded = grantCombatExperienceRewards(character, [
      { id: "1", type: "player-hit", damage: bigValue(42), atMs: 800 },
      { id: "2", type: "enemy-defeated", damage: bigValue(42), atMs: 1600 }
    ]);
    expect(rewarded.experience).toEqual(bigValue(35));
    expect(rewarded.level).toBe(1);
  });

  it("aggregates multiple defeats from one simulation step", () => {
    const rewarded = grantCombatExperienceRewards(createCharacterState(), [
      { id: "1", type: "enemy-defeated", damage: bigValue(42), atMs: 800 },
      { id: "2", type: "enemy-defeated", damage: bigValue(42), atMs: 1600 }
    ]);
    expect(rewarded.experience).toEqual(bigValue(70));
  });

  it("does not change character state when no enemy was defeated", () => {
    const character = createCharacterState();
    expect(grantCombatExperienceRewards(character, [])).toBe(character);
  });
});
