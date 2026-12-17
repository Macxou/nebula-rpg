import { describe, expect, it } from "vitest";
import { classPassiveCatalog } from "./classPassives";

describe("class passive catalogs", () => {
  it("provides at least six passive choices and summon scaling for every founding class", () => {
    for (const classId of ["arcanist", "technomancer", "guardian"]) {
      const passives = classPassiveCatalog.filter(item => item.classId === classId);
      expect(passives.length).toBeGreaterThanOrEqual(6);
      expect(passives.some(item => item.summonModifiers !== undefined)).toBe(true);
    }
    expect(new Set(classPassiveCatalog.map(item => item.id)).size).toBe(classPassiveCatalog.length);
  });
});
