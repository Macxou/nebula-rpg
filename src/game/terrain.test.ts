import { describe, expect, it } from "vitest";
import { createBrumeterreTerrain, MAP_COLUMNS, MAP_ROWS, TERRAIN_TILE } from "./terrain";

describe("createBrumeterreTerrain", () => {
  it("creates a complete deterministic terrain grid", () => {
    const first = createBrumeterreTerrain();
    const second = createBrumeterreTerrain();

    expect(first).toHaveLength(MAP_ROWS);
    expect(first.every((row) => row.length === MAP_COLUMNS)).toBe(true);
    expect(first).toEqual(second);
  });

  it("connects the main village road and every point-of-interest branch", () => {
    const terrain = createBrumeterreTerrain();
    const isPath = (tile: number) => tile === TERRAIN_TILE.dirt || tile === TERRAIN_TILE.dirtRuts;

    expect(terrain[18].every((tile, x) =>
      isPath(tile) || (x >= 25 && x <= 31 && tile === TERRAIN_TILE.cobblestone),
    )).toBe(true);
    expect(terrain.every((row, y) =>
      isPath(row[28]) || (y >= 16 && y <= 20 && row[28] === TERRAIN_TILE.cobblestone),
    )).toBe(true);
    expect(terrain.slice(12, 19).every((row) => isPath(row[12]))).toBe(true);
    expect(terrain.slice(10, 19).every((row) => isPath(row[23]))).toBe(true);
    expect(terrain.slice(13, 19).every((row) => isPath(row[39]))).toBe(true);
    expect(terrain.slice(18, 27).every((row) => isPath(row[47]))).toBe(true);
  });

  it("reserves the central square for cobblestone", () => {
    const terrain = createBrumeterreTerrain();
    for (let y = 16; y <= 20; y += 1) {
      for (let x = 25; x <= 31; x += 1) {
        expect(terrain[y][x]).toBe(TERRAIN_TILE.cobblestone);
      }
    }
  });
});
