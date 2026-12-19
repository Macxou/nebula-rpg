export const EXPLORATION_AREAS = ["brumeterre", "wild-marches"] as const;
export type ExplorationAreaId = typeof EXPLORATION_AREAS[number];

export interface ExplorationPosition {
  x: number;
  y: number;
}

// Keep persisted coordinates inside the authored 57 × 38 tile exploration maps.
export const EXPLORATION_WORLD_BOUNDS = { width: 57 * 32, height: 38 * 32 } as const;

export function isExplorationPosition(value: unknown): value is ExplorationPosition {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const position = value as Record<string, unknown>;
  return typeof position.x === "number" && Number.isFinite(position.x)
    && position.x >= 0 && position.x <= EXPLORATION_WORLD_BOUNDS.width
    && typeof position.y === "number" && Number.isFinite(position.y)
    && position.y >= 0 && position.y <= EXPLORATION_WORLD_BOUNDS.height;
}

export interface ExplorationState {
  areaId: ExplorationAreaId;
  position: ExplorationPosition;
  positions: Record<ExplorationAreaId, ExplorationPosition>;
}

export const AREA_SPAWNS: Record<ExplorationAreaId, ExplorationPosition> = {
  brumeterre: { x: 930, y: 665 },
  "wild-marches": { x: 120, y: 610 }
};

export function createExplorationState(): ExplorationState {
  return {
    areaId: "brumeterre",
    position: { ...AREA_SPAWNS.brumeterre },
    positions: {
      brumeterre: { ...AREA_SPAWNS.brumeterre },
      "wild-marches": { ...AREA_SPAWNS["wild-marches"] }
    }
  };
}

export function transitionExplorationArea(
  current: ExplorationState,
  target: ExplorationAreaId
): ExplorationState {
  if (target === current.areaId) return current;
  const position = current.positions[target] ?? AREA_SPAWNS[target];
  return { ...current, areaId: target, position: { ...position } };
}

export function updateExplorationPosition(
  current: ExplorationState,
  position: ExplorationPosition
): ExplorationState {
  if (!isExplorationPosition(position)) {
    throw new RangeError("Exploration position must be finite and inside the world bounds");
  }
  return {
    ...current,
    position: { x: Math.round(position.x), y: Math.round(position.y) },
    positions: {
      ...current.positions,
      [current.areaId]: { x: Math.round(position.x), y: Math.round(position.y) }
    }
  };
}
