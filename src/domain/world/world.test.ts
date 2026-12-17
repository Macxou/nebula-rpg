import { describe, expect, it } from "vitest";
import { enemyCatalog, zoneCatalog } from "../../content/world/zones";
import { advanceWorldEncounter, createWorldState, getCurrentEnemy, isWorldState, selectZone, unlockAvailableZones } from "./world";

describe("world zones and encounters", () => {
  it("starts in the first level-one zone and resolves its first enemy", () => {
    const state = createWorldState(zoneCatalog);
    expect(state.activeZoneId).toBe("forgotten-sanctuary");
    expect(getCurrentEnemy(state, zoneCatalog, enemyCatalog).id).toBe("fractured-sentinel");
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
});
