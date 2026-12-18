import { describe, expect, it } from "vitest";
import { bigValue } from "../../domain/combat/bigValue";
import { createCombatState } from "../../domain/combat/combat";
import { createCharacterState } from "../../domain/character/character";
import { createStarterEquipmentState } from "../../content/items/catalog";
import { createLootState } from "../../domain/loot/loot";
import { createWorldState, getCurrentEnemy } from "../../domain/world/world";
import { enemyCatalog, zoneCatalog } from "../../content/world/zones";
import { createSkillCombatState } from "../../domain/skills/skillCombat";
import { simulateOfflineProgress } from "./offlineProgression";

function createInput(elapsedMs: number) {
  const world = createWorldState(zoneCatalog);
  const enemy = getCurrentEnemy(world, zoneCatalog, enemyCatalog);
  const combat = createCombatState({ health: enemy.health, damage: enemy.damage });
  return {
    elapsedMs,
    combat: { ...combat, playerDamage: bigValue(1000), playerHp: bigValue(1000000), playerMaxHp: bigValue(1000000) },
    skillCombat: { ...createSkillCombatState(enemy.attacksPerSecond), nextEnemyAttackAtMs: 1000000 },
    character: createCharacterState(),
    inventory: createStarterEquipmentState(),
    loot: createLootState(),
    world,
    loadout: []
  };
}

describe("offline progression", () => {
  it("uses the online combat engine and grants the same encounter rewards", () => {
    const result = simulateOfflineProgress(createInput(1000));
    expect(result.report.encountersDefeated).toBe(1);
    expect(result.report.experienceAwarded).toEqual(bigValue(25));
    expect(result.report.itemsAwarded).toBe(1);
    expect(result.character.experience).toEqual(bigValue(25));
    expect(result.world.encounterIndex).toBe(1);
    expect(result.combat.enemyMaxHp).toEqual(bigValue(420));
    expect(result.report.elapsedMsConsumed).toBe(1000);
  });

  it("applies the active specialization modifiers during offline simulation", () => {
    const input = createInput(1);
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000) },
      loadout: [{ skillId: "astral-projectile", priority: 0, enabled: true }],
      combatModifiers: {
        skillDamageMultiplier: 2,
        resourceRegenerationMultiplier: 1,
        shieldStrengthMultiplier: 1,
        enemyDamageMultiplier: 1,
        cooldownMultiplier: 1
      }
    });
    expect(result.combat.enemyHp).toEqual(bigValue(884));
  });

  it("applies active build proc chains during offline simulation", () => {
    const input = createInput(800);
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, playerDamage: bigValue(100), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000) },
      procDefinitions: [{
        id: "offline-echo",
        trigger: "on-hit",
        effects: [{ kind: "extra-hit", target: "same", damageMultiplier: bigValue(0.5) }]
      }]
    });
    expect(result.combat.enemyHp).toEqual(bigValue(850));
    expect(result.skillCombat.eventState?.queue).toHaveLength(0);
  });

  it("runs active summons during offline progression with the same combat cadence", () => {
    const input = createInput(1000);
    const skill = {
      id: "call-familiar", classId: "arcanist", cooldownMs: 18000, resourceCost: bigValue(40),
      condition: { kind: "always" as const }, effect: { kind: "summon" as const, summonId: "astral-familiar" }
    };
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, playerDamage: bigValue(0), enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000), nextAttackAtMs: 10000 },
      skillCombat: { ...input.skillCombat, nextEnemyAttackAtMs: 10000, criticalChance: 0 },
      loadout: [{ skillId: skill.id, priority: 0, enabled: true }],
      skills: [skill],
      summonScaling: {
        additionalCount: "1", countMultiplier: "2", healthMultiplier: bigValue(1),
        damageMultiplier: bigValue(1), defenseMultiplier: bigValue(1), attackSpeedMultiplier: 1
      }
    });
    expect(result.skillCombat.summons?.[0]?.count).toBe("4");
    expect(result.combat.enemyHp).toEqual(bigValue(928));
    expect(result.report.elapsedMsConsumed).toBe(1000);
  });

  it("uses only the active specialization skills during offline simulation", () => {
    const input = createInput(1);
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, enemyHp: bigValue(1000), enemyMaxHp: bigValue(1000) },
      loadout: [{ skillId: "temporal-bind", priority: 0, enabled: true }],
      character: {
        ...input.character,
        classProgress: {
          ...input.character.classProgress,
          arcanist: { unlockedSpecializationIds: ["destruction", "control"], activeSpecializationId: "control" }
        }
      }
    });
    expect(result.skillCombat.enemyDamageMultiplier).toBe(0.55);
  });

  it("does not grant a defeated enemy twice when a save captured the victory before transition", () => {
    const input = createInput(1000);
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, defeated: true, enemyHp: bigValue(0) }
    });
    expect(result.report.encountersDefeated).toBe(0);
    expect(result.character.experience).toEqual(bigValue(0));
    expect(result.loot.drops).toHaveLength(0);
    expect(result.world.encounterIndex).toBe(1);
    expect(result.report.elapsedMsConsumed).toBe(1000);
  });

  it("halts offline simulation when the hero is defeated", () => {
    const input = createInput(5000);
    const result = simulateOfflineProgress({
      ...input,
      combat: { ...input.combat, playerHp: bigValue(1), playerMaxHp: bigValue(1) },
      skillCombat: { ...input.skillCombat, nextEnemyAttackAtMs: 1, enemyAttacksPerSecond: 1 }
    });
    expect(result.report.haltedByDefeat).toBe(true);
    expect(result.skillCombat.playerDefeated).toBe(true);
    expect(result.report.elapsedMsConsumed).toBeLessThan(5000);
  });

  it("does not change game state for zero elapsed time", () => {
    const input = createInput(0);
    const result = simulateOfflineProgress(input);
    expect(result.combat).toEqual(input.combat);
    expect(result.character).toEqual(input.character);
    expect(result.report.elapsedMsConsumed).toBe(0);
    expect(result.report.encountersDefeated).toBe(0);
  });
  it("applies the selected world tier to offline enemy stats and rewards", () => {
    const input = createInput(1000);
    const tierTwo = { ...input, world: { ...input.world, worldTier: 2 } };
    const result = simulateOfflineProgress(tierTwo);
    expect(result.report.encountersDefeated).toBe(1);
    expect(result.report.experienceAwarded).toEqual(bigValue(33.75));
    expect(result.combat.enemyMaxHp).toEqual(bigValue(609));
  });

});
