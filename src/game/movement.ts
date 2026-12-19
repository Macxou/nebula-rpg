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


function cellKey(x: number, y: number, columns: number): number {
  return y * columns + x;
}

function isWalkableCell(
  x: number,
  y: number,
  columns: number,
  rows: number,
  obstacles: readonly CollisionRect[],
  world: WorldBounds,
  collider: ColliderSize,
  tileSize: number
): boolean {
  if (x < 0 || y < 0 || x >= columns || y >= rows) return false;
  const center = { x: (x + 0.5) * tileSize, y: (y + 0.5) * tileSize };
  const bounds = {
    x: center.x - collider.width / 2,
    y: center.y - collider.height / 2,
    width: collider.width,
    height: collider.height
  };
  if (bounds.x < 0 || bounds.y < 0 || bounds.x + bounds.width > world.width || bounds.y + bounds.height > world.height) {
    return false;
  }
  return !obstacles.some((obstacle) =>
    bounds.x < obstacle.x + obstacle.width &&
    bounds.x + bounds.width > obstacle.x &&
    bounds.y < obstacle.y + obstacle.height &&
    bounds.y + bounds.height > obstacle.y
  );
}

function nearestWalkableCell(
  originX: number,
  originY: number,
  columns: number,
  rows: number,
  obstacles: readonly CollisionRect[],
  world: WorldBounds,
  collider: ColliderSize,
  tileSize: number
): Position | null {
  for (let radius = 0; radius <= 10; radius += 1) {
    for (let y = originY - radius; y <= originY + radius; y += 1) {
      for (let x = originX - radius; x <= originX + radius; x += 1) {
        if (Math.abs(x - originX) + Math.abs(y - originY) !== radius) continue;
        if (isWalkableCell(x, y, columns, rows, obstacles, world, collider, tileSize)) return { x, y };
      }
    }
  }
  return null;
}

/**
 * Finds a deterministic four-direction path on a coarse walkability grid.
 * A destination inside a building is snapped to the nearest reachable tile.
 */
export function findPath(
  start: Position,
  destination: Position,
  obstacles: readonly CollisionRect[],
  world: WorldBounds,
  collider: ColliderSize,
  tileSize = 32
): Position[] {
  if (!Number.isFinite(tileSize) || tileSize <= 0) throw new RangeError("Pathfinding tile size must be positive");
  const columns = Math.ceil(world.width / tileSize);
  const rows = Math.ceil(world.height / tileSize);
  const startCell = nearestWalkableCell(
    Math.floor(start.x / tileSize), Math.floor(start.y / tileSize),
    columns, rows, obstacles, world, collider, tileSize
  );
  const goalCell = nearestWalkableCell(
    Math.floor(destination.x / tileSize), Math.floor(destination.y / tileSize),
    columns, rows, obstacles, world, collider, tileSize
  );
  if (!startCell || !goalCell) return [];

  const startKey = cellKey(startCell.x, startCell.y, columns);
  const goalKey = cellKey(goalCell.x, goalCell.y, columns);
  if (startKey === goalKey) return [];

  const open = [startKey];
  const openSet = new Set(open);
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startKey, 0]]);
  const fScore = new Map<number, number>([[startKey, Math.abs(goalCell.x - startCell.x) + Math.abs(goalCell.y - startCell.y)]]);
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

  while (open.length > 0) {
    let bestIndex = 0;
    for (let index = 1; index < open.length; index += 1) {
      if ((fScore.get(open[index]) ?? Number.POSITIVE_INFINITY) < (fScore.get(open[bestIndex]) ?? Number.POSITIVE_INFINITY)) {
        bestIndex = index;
      }
    }
    const currentKey = open.splice(bestIndex, 1)[0];
    openSet.delete(currentKey);
    if (currentKey === goalKey) {
      const reversed: Position[] = [];
      let cursor = currentKey;
      while (cursor !== startKey) {
        const x = cursor % columns;
        const y = Math.floor(cursor / columns);
        reversed.push({ x: (x + 0.5) * tileSize, y: (y + 0.5) * tileSize });
        const previous = cameFrom.get(cursor);
        if (previous === undefined) return [];
        cursor = previous;
      }
      return reversed.reverse();
    }

    const currentX = currentKey % columns;
    const currentY = Math.floor(currentKey / columns);
    const currentScore = gScore.get(currentKey) ?? Number.POSITIVE_INFINITY;
    for (const [dx, dy] of directions) {
      const nextX = currentX + dx;
      const nextY = currentY + dy;
      if (!isWalkableCell(nextX, nextY, columns, rows, obstacles, world, collider, tileSize)) continue;
      const nextKey = cellKey(nextX, nextY, columns);
      const tentativeScore = currentScore + 1;
      if (tentativeScore >= (gScore.get(nextKey) ?? Number.POSITIVE_INFINITY)) continue;
      cameFrom.set(nextKey, currentKey);
      gScore.set(nextKey, tentativeScore);
      fScore.set(nextKey, tentativeScore + Math.abs(goalCell.x - nextX) + Math.abs(goalCell.y - nextY));
      if (!openSet.has(nextKey)) {
        open.push(nextKey);
        openSet.add(nextKey);
      }
    }
  }

  return [];
}
