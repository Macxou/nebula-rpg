import { describe, expect, it } from "vitest";
import { attack, createEncounter, ENCOUNTER_REWARD, PLAYER_DAMAGE } from "./combat";

describe("encounter combat", () => {
  it("creates a fresh encounter", () => {
    expect(createEncounter()).toEqual({
      enemyHealth: 90,
      enemyMaxHealth: 90,
      essence: 0,
      defeated: false,
      attacks: 0,
    });
  });

  it("applies deterministic damage without going below zero", () => {
    const next = attack(createEncounter());

    expect(next.enemyHealth).toBe(90 - PLAYER_DAMAGE);
    expect(next.attacks).toBe(1);
  });

  it("grants the reward exactly once when the enemy is defeated", () => {
    let state = createEncounter();

    for (let index = 0; index < 5; index += 1) state = attack(state);

    expect(state.defeated).toBe(true);
    expect(state.enemyHealth).toBe(0);
    expect(state.essence).toBe(ENCOUNTER_REWARD);
    expect(attack(state)).toBe(state);
  });
});
