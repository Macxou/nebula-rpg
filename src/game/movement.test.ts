import { describe, expect, it } from "vitest";
import { findPath, resolveAxisPosition, type CollisionRect } from "./movement";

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

describe("findPath", () => {
  const smallWorld = { width: 320, height: 256 };

  it("routes click movement around a blocking building", () => {
    const obstacle: CollisionRect = { x: 128, y: 32, width: 32, height: 160 };
    const path = findPath({ x: 80, y: 112 }, { x: 240, y: 112 }, [obstacle], smallWorld, collider, 32);

    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual({ x: 240, y: 112 });
    for (const point of path) {
      const bounds = { x: point.x - 10, y: point.y - 10, width: 20, height: 20 };
      expect(bounds.x < obstacle.x + obstacle.width && bounds.x + bounds.width > obstacle.x &&
        bounds.y < obstacle.y + obstacle.height && bounds.y + bounds.height > obstacle.y).toBe(false);
    }
  });

  it("snaps a destination inside an obstacle to the nearest walkable tile", () => {
    const obstacle: CollisionRect = { x: 128, y: 32, width: 32, height: 160 };
    const path = findPath({ x: 80, y: 112 }, { x: 144, y: 112 }, [obstacle], smallWorld, collider, 32);

    expect(path.length).toBeGreaterThan(0);
    const destination = path[path.length - 1];
    expect(Math.abs(destination.x - 144) + Math.abs(destination.y - 112)).toBe(32);
  });

  it("returns no path when a wall blocks the entire world", () => {
    const wall: CollisionRect = { x: 128, y: 0, width: 32, height: 256 };
    expect(findPath({ x: 80, y: 112 }, { x: 240, y: 112 }, [wall], smallWorld, collider, 32)).toEqual([]);
  });
});
