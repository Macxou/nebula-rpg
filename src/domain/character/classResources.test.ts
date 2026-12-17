import { describe, expect, it } from "vitest";
import { bigValue } from "../combat/bigValue";
import { createClassResourceState, ensureClassResourcePools, gainClassResource, regenerateClassResources, spendClassResource } from "./classResources";

describe("class resource pools", () => {
  it("creates independent pools for each selected class", () => {
    const state = createClassResourceState(["arcanist", "technomancer", "guardian"]);
    expect(state.arcanist?.current).toEqual(bigValue(100));
    expect(state.technomancer?.current).toEqual(bigValue(60));
    expect(state.guardian?.current).toEqual(bigValue(0));
    expect(state.guardian?.gainOnDamage).toEqual(bigValue(12));
  });

  it("migrates an existing Guardian pool without resetting its current rage", () => {
    const legacy = { guardian: { current: bigValue(42), maximum: bigValue(100), regenerationPerSecond: bigValue(0.5) } };
    const migrated = ensureClassResourcePools(legacy, ["guardian"]);
    expect(migrated.guardian?.current).toEqual(bigValue(42));
    expect(migrated.guardian?.gainOnDamage).toEqual(bigValue(12));
  });

  it("regenerates each pool independently and clamps it to its maximum", () => {
    const initial = createClassResourceState(["arcanist", "technomancer", "guardian"]);
    const state = regenerateClassResources(initial, 10_000);
    expect(state.arcanist?.current).toEqual(bigValue(100));
    expect(state.technomancer?.current).toEqual(bigValue(90));
    expect(state.guardian?.current).toEqual(bigValue(5));
  });

  it("applies per-class regeneration modifiers", () => {
    const initial = createClassResourceState(["technomancer", "guardian"]);
    const state = regenerateClassResources(initial, 2000, { technomancer: 2, guardian: 0 });
    expect(state.technomancer?.current).toEqual(bigValue(72));
    expect(state.guardian?.current).toEqual(bigValue(0));
  });

  it("spends only the selected class pool", () => {
    const initial = createClassResourceState(["arcanist", "technomancer"]);
    const state = spendClassResource(initial, "technomancer", bigValue(20));
    expect(state.technomancer?.current).toEqual(bigValue(40));
    expect(state.arcanist).toEqual(initial.arcanist);
  });

  it("adds generated resource without exceeding the pool maximum", () => {
    const initial = createClassResourceState(["guardian"]);
    const state = gainClassResource(initial, "guardian", bigValue(120));
    expect(state.guardian?.current).toEqual(bigValue(100));
  });

  it("rejects spending from an unavailable class pool", () => {
    expect(() => spendClassResource(createClassResourceState(["arcanist"]), "guardian", bigValue(1))).toThrow("unavailable");
  });

  it("rejects invalid elapsed time and negative resource gains", () => {
    const initial = createClassResourceState(["arcanist"]);
    expect(() => regenerateClassResources(initial, -1)).toThrow("elapsed time");
    expect(() => gainClassResource(initial, "arcanist", bigValue(-1))).toThrow("negative");
  });
});
