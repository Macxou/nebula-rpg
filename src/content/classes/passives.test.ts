import { describe, expect, it } from "vitest";
import { classPassiveCatalog } from "./passives";

describe("class passive catalogs", () => {
  it("provides passive trees and summon bonuses for every founding class", () => {
    for (const classId of ["arcanist", "technomancer", "guardian"]) {
      const passives = classPassiveCatalog.filter(item => item.classId === classId);
      expect(passives.length).toBeGreaterThanOrEqual(6);
      expect(passives.some(item => item.summonModifiers !== undefined)).toBe(true);
    }
    expect(new Set(classPassiveCatalog.map(item => item.id)).size).toBe(classPassiveCatalog.length);
  });
});
