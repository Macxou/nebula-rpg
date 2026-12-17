import { describe, expect, it } from "vitest";
import { totalSummonCount } from "./arenaMath";
import type { ArenaSummonView } from "./arenaTypes";

const group = (instanceId: string, count: string): ArenaSummonView => ({
  instanceId,
  classId: "arcanist",
  count,
  healthRatio: 1,
  aggroPriority: 0
});

describe("arena summon presentation", () => {
  it("sums exact unit counts without Number precision loss", () => {
    expect(totalSummonCount([
      group("a", "9007199254740993"),
      group("b", "100000000000000000000"),
      group("c", "7")
    ])).toBe("100009007199254741000");
  });

  it("returns zero when no summon groups are active", () => {
    expect(totalSummonCount([])).toBe("0");
  });

  it("rejects malformed summon counts before rendering", () => {
    expect(() => totalSummonCount([group("bad", "1.5")])).toThrow("positive decimal integer");
    expect(() => totalSummonCount([group("bad", "-1")])).toThrow("positive decimal integer");
  });
});
