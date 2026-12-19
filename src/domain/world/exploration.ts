export const EXPLORATION_AREAS = ["brumeterre", "wild-marches"] as const;
export type ExplorationAreaId = typeof EXPLORATION_AREAS[number];

export interface ExplorationPosition {
  x: number;
  y: number;
}

export interface ExplorationState {
  areaId: ExplorationAreaId;
  position: ExplorationPosition;
}

export const AREA_SPAWNS: Record<ExplorationAreaId, ExplorationPosition> = {
  brumeterre: { x: 930, y: 665 },
  "wild-marches": { x: 120, y: 610 }
};

export function createExplorationState(): ExplorationState {
  return { areaId: "brumeterre", position: { ...AREA_SPAWNS.brumeterre } };
}

export function transitionExplorationArea(
  current: ExplorationState,
  target: ExplorationAreaId
): ExplorationState {
  if (target === current.areaId) return current;
  return { areaId: target, position: { ...AREA_SPAWNS[target] } };
}

export function updateExplorationPosition(
  current: ExplorationState,
  position: ExplorationPosition
): ExplorationState {
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
    throw new RangeError("Exploration position must contain finite coordinates");
  }
  return {
    ...current,
    position: { x: Math.round(position.x), y: Math.round(position.y) }
  };
}
