import { useCallback, useEffect, useRef, useState } from "react";
import {
  advanceGame,
  advanceGameForDuration,
  createInitialGameState,
  reviveGame, equipGameItem, unequipGameItem, dismantleGameItem,
  type GameState
} from "../application/game/game";
import type { CombatEvent } from "../domain/combat/combat";
import { LocalStorageGameSaveRepository } from "../infrastructure/persistence/localStorageGameSaveRepository";

const TICK_INTERVAL_MS = 100;
const SAVE_INTERVAL_MS = 5_000;

export type SaveStatus = "loading" | "active" | "unavailable";

export function useGameSession() {
  const [game, setGame] = useState<GameState>(() => createInitialGameState(42));
  const [recentEvents, setRecentEvents] = useState<CombatEvent[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [ready, setReady] = useState(false);
  const gameRef = useRef(game);
  const repositoryRef = useRef<LocalStorageGameSaveRepository | null>(null);
  const saveAllowedRef = useRef(false);
  const lastTickAtRef = useRef(0);

  useEffect(() => {
    try {
      const repository = new LocalStorageGameSaveRepository(window.localStorage);
      repositoryRef.current = repository;
      const loaded = repository.load();

      if (loaded.kind === "loaded") {
        const restored = advanceGameForDuration(
          loaded.save.game,
          Math.max(0, Date.now() - loaded.save.savedAt)
        );
        gameRef.current = restored;
        setGame(restored);
        saveAllowedRef.current = true;
        setSaveStatus("active");
      } else if (loaded.kind === "empty") {
        saveAllowedRef.current = true;
        setSaveStatus("active");
      } else {
        saveAllowedRef.current = false;
        setSaveStatus("unavailable");
      }
    } catch {
      saveAllowedRef.current = false;
      setSaveStatus("unavailable");
    }

    lastTickAtRef.current = Date.now();
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    const tickId = window.setInterval(() => {
      const now = Date.now();
      const elapsedMs = Math.max(0, now - lastTickAtRef.current);
      lastTickAtRef.current = now;

      if (elapsedMs === 0 || gameRef.current.combat.playerDefeated) return;

      const result = advanceGame(gameRef.current, elapsedMs);
      gameRef.current = result.state;
      setGame(result.state);

      if (result.events.length > 0) {
        setRecentEvents((current) => [...result.events].reverse().concat(current).slice(0, 8));
      }
    }, TICK_INTERVAL_MS);

    const persist = () => {
      if (!saveAllowedRef.current || !repositoryRef.current) return;
      try {
        repositoryRef.current.save(gameRef.current, lastTickAtRef.current);
      } catch {
        saveAllowedRef.current = false;
        setSaveStatus("unavailable");
      }
    };

    const saveId = window.setInterval(persist, SAVE_INTERVAL_MS);
    window.addEventListener("pagehide", persist);

    return () => {
      window.clearInterval(tickId);
      window.clearInterval(saveId);
      window.removeEventListener("pagehide", persist);
    };
  }, [ready]);

  const revive = useCallback(() => {
    const next = reviveGame(gameRef.current);
    gameRef.current = next;
    setGame(next);
  }, []);

  const equip=useCallback((id:string)=>{const next=equipGameItem(gameRef.current,id);gameRef.current=next;setGame(next);},[]);
  const unequip=useCallback((slot:Parameters<typeof unequipGameItem>[1])=>{const next=unequipGameItem(gameRef.current,slot);gameRef.current=next;setGame(next);},[]);
  const dismantle=useCallback((id:string)=>{const next=dismantleGameItem(gameRef.current,id);gameRef.current=next;setGame(next);},[]);
  return { game, recentEvents, revive, equip, unequip, dismantle, saveStatus };
}
