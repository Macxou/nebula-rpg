import { useEffect, useRef } from "react";

export interface WorldPosition { x: number; y: number }
export type ExplorationAreaId = "brumeterre" | "wild-marches";

export interface ExplorationInteraction {
  id: string;
  title: string;
  detail: string;
}

interface GameViewportProps {
  onReady?: () => void;
  onError?: () => void;
  onInteract?: (interaction: ExplorationInteraction) => void;
  initialPosition?: WorldPosition;
  areaId?: ExplorationAreaId;
  onPositionChange?: (position: WorldPosition) => void;
}

export function GameViewport({ onReady, onError, onInteract, initialPosition, areaId = "brumeterre", onPositionChange }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const initialPositionRef = useRef<WorldPosition>(initialPosition ?? { x: 930, y: 665 });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let game: import("phaser").Game | undefined;

    void Promise.all([
      import("phaser"),
      import("../game/ExplorationScene"),
    ]).then(([phaserModule, { ExplorationScene }]) => {
      if (disposed || !hostRef.current) return;
      const Phaser = phaserModule.default;
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: host,
        backgroundColor: "#182e2b",
        scene: [ExplorationScene],
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: "100%",
          height: "100%",
        },
        render: {
          antialias: false,
          pixelArt: true,
          roundPixels: true,
        },
        input: { activePointers: 3 },
        audio: { noAudio: true },
        callbacks: {
          preBoot: (instance) => {
            instance.registry.set("nebula.startPosition", initialPositionRef.current);
            instance.registry.set("nebula.areaId", areaId);
          },
        },
      });
      game.events.once("nebula-exploration-ready", () => {
        if (!disposed) onReady?.();
      });
      game.events.once("nebula-exploration-error", () => {
        if (!disposed) onError?.();
      });
      game.events.on("nebula-poi-interact", (interaction: ExplorationInteraction) => {
        if (!disposed) onInteract?.(interaction);
      });
      game.events.on("nebula-player-position", (position: WorldPosition) => {
        if (!disposed) onPositionChange?.(position);
      });
    }).catch((error: unknown) => {
      console.error("Unable to initialize the NÉBULA exploration scene.", error);
      if (!disposed) onError?.();
    });

    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, [onReady, onError, onInteract, onPositionChange, areaId]);

  return <div className="game-viewport exploration-viewport" ref={hostRef} aria-label={areaId === "brumeterre" ? "Village de Brumeterre : exploration libre" : "Marches sauvages : exploration libre"} />;
}
