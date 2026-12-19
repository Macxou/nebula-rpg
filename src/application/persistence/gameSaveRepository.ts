import type { GameState } from "../game/game";

export interface PersistedGameSave {
  version: 3;
  savedAt: number;
  game: GameState;
}

export type GameSaveLoadResult =
  | { kind: "empty" }
  | { kind: "loaded"; save: PersistedGameSave }
  | { kind: "invalid"; reason: string }
  | { kind: "unavailable"; reason: string };

export interface GameSaveRepository {
  load(): GameSaveLoadResult;
  save(game: GameState, savedAt: number): void;
}
