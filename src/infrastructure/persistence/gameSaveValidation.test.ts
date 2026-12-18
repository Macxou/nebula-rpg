import { describe, expect, it } from "vitest";
import { createCharacterState } from "../../domain/character/character";
import { createCombatState } from "../../domain/combat/combat";
import { bigValue } from "../../domain/combat/bigValue";
import { createEquipmentState } from "../../domain/equipment/equipment";
import { createLootState } from "../../domain/loot/loot";
import { createSkillCombatState } from "../../domain/skills/skillCombat";
import { createWorldState } from "../../domain/world/world";
import { zoneCatalog } from "../../content/world/zones";
import {
  isGameSaveState,
  isLegacyGameSaveState,
  isPortableSaveEnvelope,
  isPreviousGameSaveState,
  migrateLegacyCombat
} from "./gameSaveValidation";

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

function portableEnvelope(schemaVersion: number, state: unknown) {
  return { format: "nebula-rpg-save" as const, schemaVersion, savedAt: 1_700_000_000_000, state };
}

function historicalStates() {
  const legacy = legacyState();
  const equipment = { ...legacy, inventory: createEquipmentState() };
  const loot = { ...equipment, loot: createLootState() };
  const previous = { ...loot, combat: { ...createCombatState(), elapsedMs: 1200, attackCount: 2 } };
  const skills = { ...previous, skillCombat: createSkillCombatState() };
  const world = { ...skills, world: createWorldState(zoneCatalog) };
  const current = { ...world, pendingOfflineMs: 0 };
  return [
    [1, legacy], [2, equipment], [3, loot], [4, previous], [5, skills],
    [6, world], [7, current], [8, current], [9, current], [10, current]
  ] as const;
}

describe("save validation compatibility", () => {
  it("accepts legacy saves and rejects malformed legacy fields", () => {
    const valid = legacyState();
    expect(isLegacyGameSaveState(valid)).toBe(true);
    expect(isLegacyGameSaveState({ ...valid, combat: { ...valid.combat, playerHp: Number.NaN } })).toBe(false);
    expect(isLegacyGameSaveState({ ...valid, combat: { ...valid.combat, attackCount: -1 } })).toBe(false);
    expect(isLegacyGameSaveState(null)).toBe(false);
  });

  it("migrates legacy combat numbers to BigValues and a decimal attack counter", () => {
    const migrated = migrateLegacyCombat(legacyState().combat);
    expect(migrated.playerHp).toEqual(bigValue(100));
    expect(migrated.enemyDamage).toEqual(bigValue(5));
    expect(migrated.attackCount).toBe("2");
    expect(migrated.defeated).toBe(false);
  });

  it("accepts every supported portable save schema from 1 through 10", () => {
    for (const [schemaVersion, state] of historicalStates()) {
      expect(isPortableSaveEnvelope(portableEnvelope(schemaVersion, state)), `schema ${schemaVersion}`).toBe(true);
    }
  });

  it("rejects unsupported versions and mismatched historical payloads", () => {
    const states = historicalStates();
    expect(isPortableSaveEnvelope(portableEnvelope(0, states[0][1]))).toBe(false);
    expect(isPortableSaveEnvelope(portableEnvelope(11, states[9][1]))).toBe(false);
    expect(isPortableSaveEnvelope(portableEnvelope(2, states[0][1]))).toBe(false);
    expect(isPortableSaveEnvelope({ ...portableEnvelope(1, states[0][1]), savedAt: Number.NaN })).toBe(false);
  });

  it("validates current save state and rejects invalid offline duration", () => {
    const current = historicalStates()[9][1];
    expect(isGameSaveState(current)).toBe(true);
    expect(isGameSaveState({ ...current, pendingOfflineMs: -1 })).toBe(false);
    expect(isPreviousGameSaveState({ ...current, combat: { ...current.combat, attackCount: -1 } })).toBe(false);
  });
  it("accepts new rarity filters and recycled item history in current saves", () => {
    const current = historicalStates()[9][1];
    const validLoot = {
      ...current.loot,
      dismantleRarities: ["common", "mythic", "transcendent"],
      recycledItems: [{
        instanceId: "old-mythic",
        definitionId: "infinite-star-crown",
        rarity: "mythic",
        creditsAwarded: bigValue(500),
        sourceId: "abyssal-engine",
        recycledAtSequence: 0
      }]
    };
    expect(isGameSaveState({ ...current, loot: validLoot })).toBe(true);
    expect(isGameSaveState({ ...current, loot: { ...validLoot, dismantleRarities: ["mythic", "unknown"] } })).toBe(false);
  });

  it("accepts legacy items without upgrade levels and validates reinforced item levels", () => {
    const current = historicalStates()[9][1];
    const oldItem = { instanceId: "legacy-ring", definitionId: "prismatic-ring" };
    const validItem = { ...oldItem, upgradeLevel: 12 };
    const inventory = { ...current.inventory, items: [oldItem] };
    expect(isGameSaveState({ ...current, inventory })).toBe(true);
    expect(isGameSaveState({ ...current, inventory: { ...inventory, items: [validItem] } })).toBe(true);
    expect(isGameSaveState({ ...current, inventory: { ...inventory, items: [{ ...oldItem, upgradeLevel: -1 }] } })).toBe(false);
    expect(isGameSaveState({ ...current, inventory: { ...inventory, items: [{ ...oldItem, upgradeLevel: Number.MAX_SAFE_INTEGER }] } })).toBe(false);
  });

});
