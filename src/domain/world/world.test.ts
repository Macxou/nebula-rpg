import { describe, expect, it } from "vitest";
import { bigValue, multiplyBigValues } from "../combat/bigValue";
import { enemyCatalog, zoneCatalog } from "../../content/world/zones";
import { advanceWorldEncounter, createWorldState, getCurrentEnemy, getMaximumWorldTier, isWorldState, selectZone, selectWorldTier, unlockAvailableZones, selectRandomEnemyInSameTier } from "./world";

describe("world zones and encounters", () => {
  it("starts in the first level-one zone and resolves its first enemy", () => {
    const state = createWorldState(zoneCatalog);
    expect(state.activeZoneId).toBe("forgotten-sanctuary");
    expect(getCurrentEnemy(state, zoneCatalog, enemyCatalog).id).toBe("sanctuary-scout");
    expect(getCurrentEnemy(advanceWorldEncounter(state, zoneCatalog), zoneCatalog, enemyCatalog).id).toBe("astral-wraith");
    expect(getCurrentEnemy(advanceWorldEncounter(advanceWorldEncounter(state, zoneCatalog), zoneCatalog), zoneCatalog, enemyCatalog).id).toBe("fractured-sentinel");
  });

  it("unlocks zones from shared character level", () => {
    const initial = createWorldState(zoneCatalog);
    const unlocked = unlockAvailableZones(initial, 10, zoneCatalog);
    expect(unlocked.unlockedZoneIds).toEqual(["forgotten-sanctuary", "fractured-gardens", "void-forge"]);
  });

  it("rejects locked zones and permits selecting unlocked zones", () => {
    const initial = createWorldState(zoneCatalog);
    expect(() => selectZone(initial, "fractured-gardens", 1, zoneCatalog)).toThrow("locked");
    const unlocked = unlockAvailableZones(initial, 5, zoneCatalog);
    const selected = selectZone(unlocked, "fractured-gardens", 5, zoneCatalog);
    expect(selected.activeZoneId).toBe("fractured-gardens");
    expect(selected.encounterIndex).toBe(0);
  });


  it("rejects malformed saved world state instead of restoring an invalid encounter", () => {
    const state = createWorldState(zoneCatalog);
    expect(isWorldState(state, zoneCatalog, enemyCatalog)).toBe(true);
    expect(isWorldState({ ...state, activeZoneId: "missing-zone" }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...state, encounterIndex: 99 }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...state, encounterEnemyId: "sanctuary-vanguard" }, zoneCatalog, enemyCatalog)).toBe(true);
    expect(isWorldState({ ...state, encounterEnemyId: "garden-colossus" }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...state, unlockedZoneIds: ["forgotten-sanctuary", "missing-zone"] }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...state, unlockedZoneIds: ["forgotten-sanctuary", "forgotten-sanctuary"] }, zoneCatalog, enemyCatalog)).toBe(false);
  });

  it("rejects invalid level values when selecting a zone", () => {
    const state = createWorldState(zoneCatalog);
    expect(() => selectZone(state, "forgotten-sanctuary", Number.NaN, zoneCatalog)).toThrow("positive safe integer");
  });

  it("rejects invalid encounter indices instead of silently wrapping them", () => {
    const state = { ...createWorldState(zoneCatalog), encounterIndex: 99 };
    expect(() => advanceWorldEncounter(state, zoneCatalog)).toThrow("outside the active zone");
  });

  it("advances encounters in order and loops inside the selected zone", () => {
    let state = selectZone(unlockAvailableZones(createWorldState(zoneCatalog), 5, zoneCatalog), "fractured-gardens", 5, zoneCatalog);
    state = advanceWorldEncounter(state, zoneCatalog);
    expect(getCurrentEnemy(state, zoneCatalog, enemyCatalog).id).toBe("crystal-hunter");
    state = advanceWorldEncounter(state, zoneCatalog);
    expect(getCurrentEnemy(state, zoneCatalog, enemyCatalog).id).toBe("garden-colossus");
    state = advanceWorldEncounter(state, zoneCatalog);
    expect(getCurrentEnemy(state, zoneCatalog, enemyCatalog).id).toBe("thorn-stalker");
  });

  it("retries with a different enemy of the same rarity in the active zone", () => {
    const initial = createWorldState(zoneCatalog);
    const alternate = selectRandomEnemyInSameTier(initial, zoneCatalog, enemyCatalog, () => 0);
    expect(getCurrentEnemy(alternate, zoneCatalog, enemyCatalog).id).toBe("astral-wraith");
    expect(getCurrentEnemy(alternate, zoneCatalog, enemyCatalog).rarity).toBe("normal");
    const elite = { ...initial, encounterIndex: 2 };
    const alternateElite = selectRandomEnemyInSameTier(elite, zoneCatalog, enemyCatalog, () => 0);
    expect(getCurrentEnemy(alternateElite, zoneCatalog, enemyCatalog).id).toBe("sanctuary-vanguard");
    expect(alternateElite.encounterIndex).toBe(elite.encounterIndex);
    const boss = { ...initial, encounterIndex: 3 };
    const alternateBoss = selectRandomEnemyInSameTier(boss, zoneCatalog, enemyCatalog, () => 0);
    expect(getCurrentEnemy(alternateBoss, zoneCatalog, enemyCatalog).id).toBe("astral-archon");
    expect(() => selectRandomEnemyInSameTier(initial, zoneCatalog, enemyCatalog, () => 1)).toThrow("[0, 1)");
  });

  it("persists random state so encounter retries replay identically", () => {
    const initial = createWorldState(zoneCatalog, 12345);
    const first = selectRandomEnemyInSameTier(initial, zoneCatalog, enemyCatalog);
    const replay = selectRandomEnemyInSameTier(initial, zoneCatalog, enemyCatalog);

    expect(first).toEqual(replay);
    expect(first.randomState).not.toBe(initial.randomState);
    expect(isWorldState(first, zoneCatalog, enemyCatalog)).toBe(true);
  });

  it("accepts legacy world saves without random state and initializes it on retry", () => {
    const initial = createWorldState(zoneCatalog);
    const legacy = { ...initial };
    delete (legacy as { randomState?: number }).randomState;

    expect(isWorldState(legacy, zoneCatalog, enemyCatalog)).toBe(true);
    expect(selectRandomEnemyInSameTier(legacy, zoneCatalog, enemyCatalog).randomState).toBeDefined();
  });

  it("rejects malformed persisted random states", () => {
    const initial = createWorldState(zoneCatalog);
    expect(isWorldState({ ...initial, randomState: -1 }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...initial, randomState: 0x1_0000_0000 }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...initial, randomState: 1.5 }, zoneCatalog, enemyCatalog)).toBe(false);
  });

  it("provides at least two retry candidates for every rarity in every zone", () => {
    const unlocked = unlockAvailableZones(createWorldState(zoneCatalog), 10, zoneCatalog);
    for (const zone of zoneCatalog) {
      const zoneState = selectZone(unlocked, zone.id, 10, zoneCatalog);
      for (const rarity of ["normal", "elite", "boss"] as const) {
        const ids = [...zone.enemyIds, ...(zone.enemyVariantIds ?? [])].filter(id => enemyCatalog.find(enemy => enemy.id === id)?.rarity === rarity);
        expect(ids.length).toBeGreaterThanOrEqual(2);
        const currentIndex = zone.enemyIds.indexOf(ids[0]!);
        const currentState = { ...zoneState, encounterIndex: currentIndex };
        const retry = selectRandomEnemyInSameTier(currentState, zoneCatalog, enemyCatalog, () => 0);
        const retryEnemy = getCurrentEnemy(retry, zoneCatalog, enemyCatalog);
        expect(retryEnemy.id).not.toBe(ids[0]);
        expect(retryEnemy.rarity).toBe(rarity);
      }
    }
  });

  it("defines ordered, valid phases only for bosses", () => {
    const bosses = enemyCatalog.filter(enemy => enemy.rarity === "boss");
    expect(bosses.every(enemy => (enemy.bossPhases?.length ?? 0) >= 2)).toBe(true);
    expect(bosses.every(enemy => enemy.bossPhases?.every(phase =>
      phase.damageTakenMultiplier === undefined ||
      (Number.isFinite(phase.damageTakenMultiplier) && phase.damageTakenMultiplier > 0)
    ))).toBe(true);
    const invalid = {
      ...enemyCatalog.find(enemy => enemy.rarity === "boss")!,
      bossPhases: [
        { id: "first", name: "First", healthThresholdPercent: 30, enemyDamageMultiplier: 1, attackSpeedMultiplier: 1 },
        { id: "second", name: "Second", healthThresholdPercent: 70, enemyDamageMultiplier: 1, attackSpeedMultiplier: 1 }
      ]
    };
    expect(isWorldState(createWorldState(zoneCatalog), zoneCatalog, [invalid, ...enemyCatalog.filter(enemy => enemy.id !== invalid.id)])).toBe(false);
  });

  it("unlocks an unbounded sequence of world tiers from character level", () => {
    expect(getMaximumWorldTier(1)).toBe(1);
    expect(getMaximumWorldTier(10)).toBe(1);
    expect(getMaximumWorldTier(11)).toBe(2);
    expect(getMaximumWorldTier(21)).toBe(3);
    expect(getMaximumWorldTier(1_000_001)).toBe(100_001);
  });

  it("scales enemy health, damage and experience deterministically by world tier", () => {
    const initial = createWorldState(zoneCatalog);
    const base = getCurrentEnemy(initial, zoneCatalog, enemyCatalog);
    const tierTwo = selectWorldTier(initial, 2, 11);
    const scaled = getCurrentEnemy(tierTwo, zoneCatalog, enemyCatalog);

    expect(scaled.health).toEqual(multiplyBigValues(base.health, bigValue(1.45)));
    expect(scaled.damage).toEqual(multiplyBigValues(base.damage, bigValue(1.25)));
    expect(scaled.experienceReward).toEqual(multiplyBigValues(base.experienceReward, bigValue(1.35)));
    expect(getCurrentEnemy(tierTwo, zoneCatalog, enemyCatalog)).toEqual(scaled);
    expect(getCurrentEnemy(initial, zoneCatalog, enemyCatalog)).toEqual(base);
  });

  it("preserves tier 1 for legacy saves and rejects invalid or locked tiers", () => {
    const initial = createWorldState(zoneCatalog);
    const legacy = { ...initial };
    delete (legacy as { worldTier?: number }).worldTier;
    expect(isWorldState(legacy, zoneCatalog, enemyCatalog)).toBe(true);
    expect(getCurrentEnemy(legacy, zoneCatalog, enemyCatalog)).toEqual(getCurrentEnemy(initial, zoneCatalog, enemyCatalog));
    expect(() => selectWorldTier(initial, 2, 10)).toThrow("locked");
    expect(() => selectWorldTier(initial, 0, 20)).toThrow("positive safe integer");
    expect(isWorldState({ ...initial, worldTier: 0 }, zoneCatalog, enemyCatalog)).toBe(false);
    expect(isWorldState({ ...initial, worldTier: 1.5 }, zoneCatalog, enemyCatalog)).toBe(false);
  });

  it("resets the encounter when the selected world tier changes", () => {
    const initial = { ...createWorldState(zoneCatalog), encounterIndex: 2, encounterEnemyId: "sanctuary-vanguard" };
    const selected = selectWorldTier(initial, 2, 11);
    expect(selected.worldTier).toBe(2);
    expect(selected.encounterIndex).toBe(0);
    expect(selected.encounterEnemyId).toBeUndefined();
  });

});