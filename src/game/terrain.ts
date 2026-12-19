export const TILE_SIZE = 32;
export const MAP_COLUMNS = 57;
export const MAP_ROWS = 38;

export const TERRAIN_TILE = {
  grass: 0,
  grassLight: 1,
  grassStone: 2,
  flowers: 3,
  dirt: 4,
  dirtRuts: 5,
  cobblestone: 6,
  darkGrass: 7,
} as const;

/** Builds the deterministic, data-only terrain layout for Brumeterre. */
export function createBrumeterreTerrain(): number[][] {
  const tiles: number[][] = Array.from({ length: MAP_ROWS }, (_, y) =>
    Array.from({ length: MAP_COLUMNS }, (_, x) => {
      const variation = (x * 17 + y * 31 + x * y * 7) % 13;
      return variation === 0
        ? TERRAIN_TILE.grassLight
        : variation === 1
          ? TERRAIN_TILE.grassStone
          : variation === 2
            ? TERRAIN_TILE.darkGrass
            : TERRAIN_TILE.grass;
    }),
  );

  const paintPath = (x: number, y: number) => {
    const variation = (x * 11 + y * 19) % 4;
    tiles[y][x] = variation === 0 ? TERRAIN_TILE.dirtRuts : TERRAIN_TILE.dirt;
  };
  const verticalPath = (x: number, fromY: number, toY: number) => {
    for (let y = Math.min(fromY, toY); y <= Math.max(fromY, toY); y += 1) paintPath(x, y);
  };
  const horizontalPath = (y: number, fromX: number, toX: number) => {
    for (let x = Math.min(fromX, toX); x <= Math.max(fromX, toX); x += 1) paintPath(x, y);
  };

  horizontalPath(18, 0, MAP_COLUMNS - 1);
  verticalPath(28, 0, MAP_ROWS - 1);
  verticalPath(12, 12, 18);
  verticalPath(23, 10, 18);
  verticalPath(39, 13, 18);
  horizontalPath(26, 27, 28);
  verticalPath(47, 18, 26);

  for (let y = 16; y <= 20; y += 1) {
    for (let x = 25; x <= 31; x += 1) tiles[y][x] = TERRAIN_TILE.cobblestone;
  }

  return tiles;
}


/** Deterministic outdoor terrain for the first explorable wilderness area. */
export function createWildMarchesTerrain(): number[][] {
  const tiles = createBrumeterreTerrain().map(row => row.map(tile =>
    tile === TERRAIN_TILE.cobblestone ? TERRAIN_TILE.dirt : tile === TERRAIN_TILE.grassLight ? TERRAIN_TILE.darkGrass : tile
  ));
  const paint = (x: number, y: number) => {
    if (y >= 0 && y < MAP_ROWS && x >= 0 && x < MAP_COLUMNS) {
      tiles[y][x] = (x + y) % 5 === 0 ? TERRAIN_TILE.dirtRuts : TERRAIN_TILE.dirt;
    }
  };
  // Main trail runs from the western entrance to the eastern woodland clearing.
  for (let x = 0; x < MAP_COLUMNS; x += 1) {
    for (let y = 17; y <= 19; y += 1) paint(x, y);
  }
  for (let y = 17; y < MAP_ROWS; y += 1) {
    for (let x = 9; x <= 11; x += 1) paint(x, y);
  }
  for (let y = 17; y <= 30; y += 1) {
    for (let x = 37; x <= 39; x += 1) paint(x, y);
  }
  return tiles;
}
