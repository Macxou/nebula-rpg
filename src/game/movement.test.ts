import { describe, expect, it } from "vitest";
import { resolveAxisPosition, type CollisionRect } from "./movement";

const world = { width: 1800, height: 1200 };
const collider = { width: 20, height: 20 };

describe("resolveAxisPosition", () => {
  it("moves freely when the candidate position does not intersect an obstacle", () => {
    expect(resolveAxisPosition({ x: 100, y: 100 }, 12, "x", [], world, collider)).toBe(112);
  });
  it("stops at an obstacle without changing the current coordinate", () => {
    const obstacles: CollisionRect[] = [{ x: 110, y: 80, width: 40, height: 40 }];
    expect(resolveAxisPosition({ x: 100, y: 100 }, 12, "x", obstacles, world, collider)).toBe(100);
  });
  it("allows movement parallel to an obstacle when the collider does not overlap it", () => {
    const obstacles: CollisionRect[] = [{ x: 110, y: 80, width: 40, height: 40 }];
    expect(resolveAxisPosition({ x: 100, y: 61 }, 12, "x", obstacles, world, collider)).toBe(112);
  });
  it("clamps movement to the world bounds", () => {
    expect(resolveAxisPosition({ x: 1790, y: 600 }, 50, "x", [], world, collider)).toBe(1790);
    expect(resolveAxisPosition({ x: 10, y: 600 }, -50, "x", [], world, collider)).toBe(10);
  });
  it("uses the selected axis and preserves the other coordinate", () => {
    expect(resolveAxisPosition({ x: 100, y: 100 }, 15, "y", [], world, collider)).toBe(115);
  });
});
