import { afterEach, describe, expect, it, vi } from "vitest";
import { createRandomSeed } from "./createRandomSeed";

afterEach(() => vi.unstubAllGlobals());

describe("createRandomSeed", () => {
  it("uses the browser cryptographic random source", () => {
    const getRandomValues = vi.fn((values: Uint32Array) => {
      values[0] = 0x1234abcd;
      return values;
    });
    vi.stubGlobal("crypto", { getRandomValues });
    expect(createRandomSeed()).toBe(0x1234abcd);
    expect(getRandomValues).toHaveBeenCalledOnce();
  });

  it("avoids the zero state reserved by the xorshift generator", () => {
    vi.stubGlobal("crypto", { getRandomValues: (values: Uint32Array) => { values[0] = 0; return values; } });
    expect(createRandomSeed()).toBe(1);
  });
});
