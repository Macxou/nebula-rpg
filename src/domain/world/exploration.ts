export const EXPLORATION_AREAS = ["brumeterre", "wild-marches"] as const;
export type ExplorationAreaId = typeof EXPLORATION_AREAS[number];

export interface ExplorationPosition {
  x: number;
  y: number;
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
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
    throw new RangeError("Exploration position must contain finite coordinates");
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
