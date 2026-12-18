import { useCallback, useEffect, useRef, useState } from "react";
import {
  advanceGame,
  createInitialGameState,
  reviveGame,
  type GameState
} from "../application/game/game";
import type { CombatEvent } from "../domain/combat/combat";

const TICK_INTERVAL_MS = 100;

export function useGameSession() {
  const [game, setGame] = useState<GameState>(() => createInitialGameState(42));
  const [recentEvents, setRecentEvents] = useState<CombatEvent[]>([]);
  const gameRef = useRef(game);

  useEffect(() => {
    let lastTickAt = Date.now();

    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const elapsedMs = Math.max(0, now - lastTickAt);
      lastTickAt = now;

      if (elapsedMs === 0 || gameRef.current.combat.playerDefeated) return;

      const result = advanceGame(gameRef.current, elapsedMs);
      gameRef.current = result.state;
      setGame(result.state);

      if (result.events.length > 0) {
        setRecentEvents((current) => [...result.events].reverse().concat(current).slice(0, 8));
      }
    }, TICK_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);

  const revive = useCallback(() => {
    const next = reviveGame(gameRef.current);
    gameRef.current = next;
    setGame(next);
  }, []);

  return { game, recentEvents, revive };
}
