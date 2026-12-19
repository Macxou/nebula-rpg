export interface CollisionRect { x: number; y: number; width: number; height: number }
export interface WorldBounds { width: number; height: number }
export interface ColliderSize { width: number; height: number }
export interface Position { x: number; y: number }
export type MovementAxis = "x" | "y";

/** Resolves one movement axis; the collider is centered on the actor position. */
export function resolveAxisPosition(
  current: Position,
  delta: number,
  axis: MovementAxis,
  obstacles: readonly CollisionRect[],
  world: WorldBounds,
  collider: ColliderSize,
): number {
  const halfWidth = collider.width / 2;
  const halfHeight = collider.height / 2;
  const limit = axis === "x" ? world.width : world.height;
  const halfExtent = axis === "x" ? halfWidth : halfHeight;
  const candidate = Math.max(halfExtent, Math.min(limit - halfExtent, current[axis] + delta));
  const next = axis === "x" ? { x: candidate, y: current.y } : { x: current.x, y: candidate };
  const bounds = { x: next.x - halfWidth, y: next.y - halfHeight, width: collider.width, height: collider.height };
  const blocked = obstacles.some((obstacle) =>
    bounds.x < obstacle.x + obstacle.width &&
    bounds.x + bounds.width > obstacle.x &&
    bounds.y < obstacle.y + obstacle.height &&
    bounds.y + bounds.height > obstacle.y
  );
  return blocked ? current[axis] : candidate;
}
