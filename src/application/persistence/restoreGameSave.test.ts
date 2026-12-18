import { describe, expect, it } from "vitest";
import { createCharacterState, grantSharedExperience } from "../../domain/character/character";
import { experienceRequiredForLevel } from "../../domain/progression/experience";
import { createCombatState } from "../../domain/combat/combat";
import { bigValue } from "../../domain/combat/bigValue";
import { createEquipmentState } from "../../domain/equipment/equipment";
import { createLootState } from "../../domain/loot/loot";
import { createSkillCombatState } from "../../domain/skills/skillCombat";
import { createWorldState } from "../../domain/world/world";
import { zoneCatalog } from "../../content/world/zones";
import { createStarterEquipmentState } from "../../content/items/catalog";
import { restoreGameSave, type GameSaveDefaults } from "./restoreGameSave";

function legacyState() {
  return {
    combat: {
      elapsedMs: 1200, playerHp: 100, playerMaxHp: 120, enemyHp: 80, enemyMaxHp: 100,
      playerDamage: 20, enemyDamage: 5, attacksPerSecond: 1.25, nextAttackAtMs: 1600,
      attackCount: 2, defeated: false
    },
    character: createCharacterState()
  };
}

function historicalStates() {
  const legacy = legacyState();
  const equipment = { ...legacy, inventory: createEquipmentState() };
  const loot = { ...equipment, loot: createLootState() };
  const previous = { ...loot, combat: { ...createCombatState(), elapsedMs: 1200, attackCount: 2 } };
  const skills = { ...previous, skillCombat: createSkillCombatState() };
  const world = { ...skills, world: createWorldState(zoneCatalog) };
  const current = { ...world, pendingOfflineMs: 250 };
  return [
    [1, legacy], [2, equipment], [3, loot], [4, previous], [5, skills],
    [6, world], [7, current], [8, current], [9, current], [10, current]
  ] as const;
}

function defaults(): GameSaveDefaults {
  return {
    combat: createCombatState(),
    character: createCharacterState(),
    inventory: createStarterEquipmentState(),
    loot: createLootState(),
    skillCombat: createSkillCombatState(),
    world: createWorldState(zoneCatalog)
  };
}

describe("restoreGameSave", () => {
  it("restores every supported schema without changing its historical migration path", () => {
    for (const [schemaVersion, state] of historicalStates()) {
      const snapshot = restoreGameSave({ schemaVersion, savedAt: 1_000, state }, defaults(), 2_000);
      expect(snapshot.character.level, `schema ${schemaVersion} character level`).toBeGreaterThanOrEqual(1);
      expect(snapshot.combat, `schema ${schemaVersion} combat`).toBeDefined();
      expect(snapshot.inventory, `schema ${schemaVersion} inventory`).toBeDefined();
      expect(snapshot.loot, `schema ${schemaVersion} loot`).toBeDefined();
      expect(snapshot.skillCombat, `schema ${schemaVersion} skill combat`).toBeDefined();
      expect(snapshot.world, `schema ${schemaVersion} world`).toBeDefined();
      expect(snapshot.offlineElapsedMs, `schema ${schemaVersion} offline elapsed`)
        .toBe(schemaVersion >= 7 ? 1_250 : 1_000);
    }
  });

  it("migrates legacy combat values and reconstructs starter systems for schema 1", () => {
    const snapshot = restoreGameSave(
      { schemaVersion: 1, savedAt: 1_000, state: legacyState() },
      defaults(),
      1_000
    );
    expect(snapshot.combat.playerHp).toEqual(bigValue(130));
    expect(snapshot.combat.attackCount).toBe("2");
    expect(snapshot.inventory).toEqual(createStarterEquipmentState());
    expect(snapshot.loot).toEqual(createLootState());
  });

  it("preserves saved world and skill state in schemas that contain them", () => {
    const states = historicalStates();
    const schema6 = restoreGameSave({ schemaVersion: 6, savedAt: 1_000, state: states[5][1] }, defaults(), 1_000);
    const schema7 = restoreGameSave({ schemaVersion: 7, savedAt: 1_000, state: states[6][1] }, defaults(), 1_000);
    expect(schema6.world).toEqual(states[5][1].world);
    expect(schema6.skillCombat).toEqual(states[5][1].skillCombat);
    expect(schema7.world).toEqual(states[6][1].world);
    expect(schema7.skillCombat.classResources).toBeDefined();
    expect(schema7.offlineElapsedMs).toBe(250);
  });

  it("keeps defaults for unsupported or invalid saves and clamps a future save timestamp", () => {
    const initial = defaults();
    const snapshot = restoreGameSave(
      { schemaVersion: 11, savedAt: 5_000, state: {} },
      initial,
      1_000
    );
    expect(snapshot.combat).toBe(initial.combat);
    expect(snapshot.character).toBe(initial.character);
    expect(snapshot.inventory).toBe(initial.inventory);
    expect(snapshot.loot).toBe(initial.loot);
    expect(snapshot.skillCombat).toBe(initial.skillCombat);
    expect(snapshot.world).toEqual(initial.world);
    expect(snapshot.offlineElapsedMs).toBe(0);
  });

  it("restores default state when no save exists", () => {
    const initial = defaults();
    const snapshot = restoreGameSave(null, initial, 10_000);
    expect(snapshot.combat).toBe(initial.combat);
    expect(snapshot.character).toBe(initial.character);
    expect(snapshot.offlineElapsedMs).toBe(0);
  });
  it("restores world difficulty and equipment reinforcement from the current save schema", () => {
    const current = historicalStates()[9][1];
    const character = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(11));
    const inventory = {
      ...createEquipmentState(),
      items: [{ instanceId: "reinforced-ring", definitionId: "prismatic-ring", upgradeLevel: 7 }],
      equippedBySlot: { ring: "reinforced-ring" }
    };
    const state = {
      ...current,
      character,
      inventory,
      world: { ...createWorldState(zoneCatalog), worldTier: 2 }
    };
    const snapshot = restoreGameSave({ schemaVersion: 10, savedAt: 1_000, state }, defaults(), 2_000);
    expect(snapshot.character.level).toBe(11);
    expect(snapshot.inventory.items[0]?.upgradeLevel).toBe(7);
    expect(snapshot.world.worldTier).toBe(2);
  });

});
