import { describe, expect, it } from "vitest";
import { bigValue, toNumber } from "../../domain/shared/bigValue";
import { createCharacterState, experienceRequiredForLevel, grantSharedExperience } from "../../domain/character/character";
import { createCombatState } from "../../domain/combat/combat";
import { getCurrentEnemy, unlockAvailableZones } from "../../domain/world/world";
import {
  advanceGame, advanceGameForDuration, createInitialGameState, maximumWorldTier, reviveGame,
  selectGameWorldTier, selectGameZone
} from "./game";

describe("application game loop", () => {
  it("rewards an enemy defeat and starts the next encounter", () => {
    const result = advanceGame(createInitialGameState(42), 5_000);
    expect(result.state.totalEnemiesDefeated).toBe(1);
    expect(result.state.credits).toEqual(bigValue(5));
    expect(result.state.character.experience).toEqual(bigValue(25));
    expect(result.state.combat.enemyId).toBe("astral-wraith");
    expect(result.events.some(event => event.type === "enemy-defeated")).toBe(true);
  });
  it("keeps the game state deterministic when a time interval is split", () => {
    const initial = createInitialGameState(42);
    const whole = advanceGame(initial, 5_000).state;
    let split = initial;
    for (let index = 0; index < 50; index += 1) split = advanceGame(split, 100).state;
    expect(split.totalEnemiesDefeated).toBe(whole.totalEnemiesDefeated);
    expect(split.character.experience).toEqual(whole.character.experience);
    expect(split.credits).toEqual(whole.credits);
    expect(split.combat.enemyId).toBe(whole.combat.enemyId);
    expect(toNumber(split.combat.playerHp)).toBeCloseTo(toNumber(whole.combat.playerHp), 8);
  });
  it("uses the same deterministic rules for elapsed-time catch-up", () => {
    const initial = createInitialGameState(42);
    const caughtUp = advanceGameForDuration(initial, 10_000);
    const split = advanceGame(advanceGame(initial, 5_000).state, 5_000).state;

    expect(caughtUp.totalEnemiesDefeated).toBe(split.totalEnemiesDefeated);
    expect(caughtUp.character.experience).toEqual(split.character.experience);
    expect(caughtUp.credits).toEqual(split.credits);
    expect(caughtUp.combat.enemyId).toBe(split.combat.enemyId);
    expect(toNumber(caughtUp.combat.playerHp)).toBeCloseTo(toNumber(split.combat.playerHp), 8);
  });
  it("requires the correct level for zones and world tiers", () => {
    const initial = createInitialGameState(42);
    expect(() => selectGameZone(initial, "fractured-gardens")).toThrow("locked");
    expect(() => selectGameWorldTier(initial, 2)).toThrow("locked");
    const character = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(11));
    const unlockedWorld = unlockAvailableZones(initial.world, character.level);
    const levelled = { ...initial, character, world: unlockedWorld, combat: createCombatState(character, getCurrentEnemy(unlockedWorld)) };
    expect(maximumWorldTier(levelled)).toBe(2);
    expect(selectGameWorldTier(levelled, 2).world.worldTier).toBe(2);
    expect(selectGameZone(levelled, "fractured-gardens").world.activeZoneId).toBe("fractured-gardens");
  });
  it("allows a defeated character to revive without losing progression", () => {
    const initial = createInitialGameState(42);
    const defeated = {
      ...initial,
      combat: { ...initial.combat, enemyHp: bigValue(10_000), enemyDamage: bigValue(10_000), nextEnemyAttackAtMs: 800 }
    };
    const dead = advanceGame(defeated, 800).state;
    expect(dead.combat.playerDefeated).toBe(true);
    const revived = reviveGame(dead);
    expect(revived.combat.playerDefeated).toBe(false);
    expect(revived.combat.playerHp).toEqual(revived.combat.playerMaxHp);
    expect(revived.totalEnemiesDefeated).toBe(0);
  });
});
