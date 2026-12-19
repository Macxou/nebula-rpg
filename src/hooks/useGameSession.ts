import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInitialGameState,
  reviveGame,
  equipGameItem,
  unequipGameItem,
  dismantleGameItem,
  type GameState
} from "../application/game/game";
import { LocalStorageGameSaveRepository } from "../infrastructure/persistence/localStorageGameSaveRepository";

const SAVE_INTERVAL_MS = 5_000;

export type SaveStatus = "loading" | "active" | "unavailable";
export type GameStateUpdater = (current: GameState) => GameState;

export function useGameSession() {
  const [game, setGame] = useState<GameState>(() => createInitialGameState(42));
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const gameRef = useRef(game);
  const repositoryRef = useRef<LocalStorageGameSaveRepository | null>(null);
  const saveAllowedRef = useRef(false);

  useEffect(() => {
    try {
      const repository = new LocalStorageGameSaveRepository(window.localStorage);
      repositoryRef.current = repository;
      const loaded = repository.load();

      if (loaded.kind === "loaded") {
        gameRef.current = loaded.save.game;
        setGame(loaded.save.game);
        saveAllowedRef.current = true;
        setSaveStatus("active");
        setSaveMessage(null);
      } else if (loaded.kind === "empty") {
        saveAllowedRef.current = true;
        setSaveStatus("active");
      } else {
        saveAllowedRef.current = false;
        setSaveStatus("unavailable");
        setSaveMessage(loaded.reason);
      }
    } catch {
      saveAllowedRef.current = false;
      setSaveStatus("unavailable");
      setSaveMessage("Le stockage local est inaccessible.");
    }

    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    const persist = () => {
      if (!saveAllowedRef.current || !repositoryRef.current) return;
      try {
        repositoryRef.current.save(gameRef.current, Date.now());
      } catch {
        saveAllowedRef.current = false;
        setSaveStatus("unavailable");
        setSaveMessage("La sauvegarde locale a échoué. Les changements ne sont plus persistés.");
      }
    };

    const saveId = window.setInterval(persist, SAVE_INTERVAL_MS);
    window.addEventListener("pagehide", persist);
    return () => {
      window.clearInterval(saveId);
      window.removeEventListener("pagehide", persist);
    };
  }, [ready]);

  const updateGame = useCallback((updater: GameStateUpdater) => {
    const next = updater(gameRef.current);
    gameRef.current = next;
    setGame(next);
    if (saveAllowedRef.current && repositoryRef.current) {
      try {
        repositoryRef.current.save(next, Date.now());
      } catch {
        saveAllowedRef.current = false;
        setSaveStatus("unavailable");
        setSaveMessage("La sauvegarde locale a échoué. Les changements ne sont plus persistés.");
      }
    }
    return next;
  }, []);

  const updateGameTransient = useCallback((updater: GameStateUpdater) => {
    const next = updater(gameRef.current);
    gameRef.current = next;
    setGame(next);
    return next;
  }, []);

  const revive = useCallback(() => updateGame(reviveGame), [updateGame]);
  const equip = useCallback((id: string) => updateGame((current) => equipGameItem(current, id)), [updateGame]);
  const unequip = useCallback((slot: Parameters<typeof unequipGameItem>[1]) => updateGame((current) => unequipGameItem(current, slot)), [updateGame]);
  const dismantle = useCallback((id: string) => updateGame((current) => dismantleGameItem(current, id)), [updateGame]);

  return { game, updateGame, updateGameTransient, revive, equip, unequip, dismantle, saveStatus, saveMessage, ready };
}
